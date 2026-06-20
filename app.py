import json
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path

import requests
from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request


load_dotenv()

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
CALL_LOG = DATA_DIR / "calls.json"

ELEVENLABS_OUTBOUND_URL = "https://api.elevenlabs.io/v1/convai/twilio/outbound-call"
ELEVENLABS_CONVERSATION_URL = "https://api.elevenlabs.io/v1/convai/conversations/{conversation_id}"

app = Flask(__name__)
app.config["SECRET_KEY"] = os.getenv("FLASK_SECRET_KEY", "dev-secret-change-me")


DEMO_CASES = [
    {
        "id": "NOM-2418",
        "customer_name": "Mara Keller",
        "market_location_id": "DE00114238944",
        "meter_number": "1ESY1168791046",
        "dso_name": "Stadtwerke Musterstadt Netz",
        "dso_phone": "+491111111111",
        "status": "Stuck: DSO has not confirmed Anmeldung",
        "age_days": 9,
        "priority": "High",
        "next_step": "Ask why GPKE response is missing and get the expected completion date.",
    },
    {
        "id": "NOM-2471",
        "customer_name": "Jonas Reinhardt",
        "market_location_id": "DE00290877531",
        "meter_number": "8EMH5920103771",
        "dso_name": "Netzgesellschaft Demo West",
        "dso_phone": "+492222222222",
        "status": "Stuck: meter data mismatch",
        "age_days": 14,
        "priority": "Medium",
        "next_step": "Confirm the registered meter number and ask what correction is required.",
    },
    {
        "id": "NOM-2520",
        "customer_name": "Aylin Schuster",
        "market_location_id": "DE00439011082",
        "meter_number": "1ISK8840172456",
        "dso_name": "DemoGrid Bayern",
        "dso_phone": "+493333333333",
        "status": "Stuck: move-in date conflict",
        "age_days": 6,
        "priority": "Low",
        "next_step": "Clarify the accepted Lieferbeginn and ask whether a corrected UTILMD is needed.",
    },
]


def utc_now():
    return datetime.now(timezone.utc).isoformat()


def ensure_data_dir():
    DATA_DIR.mkdir(exist_ok=True)
    if not CALL_LOG.exists():
        CALL_LOG.write_text("[]\n", encoding="utf-8")


def read_calls():
    ensure_data_dir()
    return json.loads(CALL_LOG.read_text(encoding="utf-8"))


def write_calls(calls):
    ensure_data_dir()
    CALL_LOG.write_text(json.dumps(calls, indent=2) + "\n", encoding="utf-8")


def find_case(case_id):
    return next((case for case in DEMO_CASES if case["id"] == case_id), None)


def env_bool(name, default=False):
    value = os.getenv(name)
    if value is None:
        return default
    return value.lower() in {"1", "true", "yes", "on"}


def agent_prompt(case, operator_name):
    return f"""You are Nomos' AI operations assistant calling a distribution system operator.

Rules:
- Your first sentence to any person must disclose that you are an AI assistant calling for Nomos.
- Be concise, professional, and calm. Do not pretend to be a human employee.
- Use only the case data provided. If the clerk asks for unavailable personal data, say you do not have it and ask for a case-safe alternative.
- Read long identifiers digit by digit if confirmation is needed.
- Goal: learn why the customer case is stuck, what exact correction or missing item is needed, the accountable DSO team, and the expected completion date.
- End by summarizing the action owner, deadline, and reference number.

Case:
- Case id: {case["id"]}
- Customer: {case["customer_name"]}
- Market location id: {case["market_location_id"]}
- Meter number: {case["meter_number"]}
- DSO: {case["dso_name"]}
- Current status: {case["status"]}
- Nomos next step: {case["next_step"]}
- Operator name, if known: {operator_name or "unknown"}
"""


def build_elevenlabs_payload(case, operator_name):
    first_message = (
        "Guten Tag, ich bin ein KI-Assistent im Auftrag von Nomos. "
        f"Ich rufe zu Fall {case['id']} an und moechte kurz klaeren, warum der Vorgang noch offen ist."
    )
    return {
        "agent_id": os.getenv("ELEVENLABS_AGENT_ID", ""),
        "agent_phone_number_id": os.getenv("ELEVENLABS_AGENT_PHONE_NUMBER_ID", ""),
        "to_number": case["dso_phone"],
        "call_recording_enabled": env_bool("ELEVENLABS_CALL_RECORDING_ENABLED"),
        "conversation_initiation_client_data": {
            "dynamic_variables": {
                "case_id": case["id"],
                "customer_name": case["customer_name"],
                "market_location_id": case["market_location_id"],
                "meter_number": case["meter_number"],
                "dso_name": case["dso_name"],
                "case_status": case["status"],
                "nomos_next_step": case["next_step"],
                "operator_name": operator_name or "",
            },
            "conversation_config_override": {
                "agent": {
                    "first_message": first_message,
                    "prompt": {"prompt": agent_prompt(case, operator_name)},
                }
            },
        },
    }


def validate_call_config():
    required = [
        "ELEVENLABS_API_KEY",
        "ELEVENLABS_AGENT_ID",
        "ELEVENLABS_AGENT_PHONE_NUMBER_ID",
    ]
    return [name for name in required if not os.getenv(name)]


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/api/config")
def config():
    return jsonify(
        {
            "calls_enabled": env_bool("ELEVENLABS_CALLS_ENABLED"),
            "missing": validate_call_config(),
        }
    )


@app.get("/api/cases")
def cases():
    return jsonify(DEMO_CASES)


@app.get("/api/calls")
def calls():
    return jsonify(read_calls())


@app.post("/api/calls")
def create_call():
    payload = request.get_json(force=True)
    case = find_case(payload.get("case_id"))
    if not case:
        return jsonify({"error": "Unknown case id"}), 404

    operator_name = payload.get("operator_name", "").strip()
    call = {
        "id": str(uuid.uuid4()),
        "case_id": case["id"],
        "dso_name": case["dso_name"],
        "to_number": case["dso_phone"],
        "status": "queued",
        "created_at": utc_now(),
        "updated_at": utc_now(),
        "conversation_id": None,
        "call_sid": None,
        "summary": None,
        "transcript": [],
    }

    missing = validate_call_config()
    calls_enabled = env_bool("ELEVENLABS_CALLS_ENABLED")
    if missing or not calls_enabled:
        call.update(
            {
                "status": "dry_run",
                "summary": "Dry run only. Configure ElevenLabs credentials and set ELEVENLABS_CALLS_ENABLED=true to place the call.",
                "request_preview": build_elevenlabs_payload(case, operator_name),
            }
        )
    else:
        try:
            response = requests.post(
                ELEVENLABS_OUTBOUND_URL,
                headers={
                    "Content-Type": "application/json",
                    "xi-api-key": os.environ["ELEVENLABS_API_KEY"],
                },
                json=build_elevenlabs_payload(case, operator_name),
                timeout=20,
            )
            response.raise_for_status()
            data = response.json()
            call.update(
                {
                    "status": "calling" if data.get("success") else "failed",
                    "conversation_id": data.get("conversation_id"),
                    "call_sid": data.get("callSid"),
                    "summary": data.get("message"),
                    "elevenlabs_response": data,
                }
            )
        except requests.RequestException as exc:
            call.update({"status": "failed", "summary": str(exc)})

    calls = read_calls()
    calls.insert(0, call)
    write_calls(calls)
    return jsonify(call), 201


@app.get("/api/calls/<call_id>")
def get_call(call_id):
    call = next((item for item in read_calls() if item["id"] == call_id), None)
    if not call:
        return jsonify({"error": "Unknown call id"}), 404

    if call.get("conversation_id") and os.getenv("ELEVENLABS_API_KEY"):
        try:
            response = requests.get(
                ELEVENLABS_CONVERSATION_URL.format(conversation_id=call["conversation_id"]),
                headers={"xi-api-key": os.environ["ELEVENLABS_API_KEY"]},
                timeout=20,
            )
            response.raise_for_status()
            conversation = response.json()
            call["status"] = conversation.get("status", call["status"])
            call["transcript"] = conversation.get("transcript", [])
            call["analysis"] = conversation.get("analysis")
            call["updated_at"] = utc_now()
            calls = [call if item["id"] == call_id else item for item in read_calls()]
            write_calls(calls)
        except requests.RequestException:
            pass

    return jsonify(call)


@app.post("/api/webhooks/elevenlabs")
def elevenlabs_webhook():
    event = request.get_json(force=True)
    conversation_id = event.get("conversation_id") or event.get("data", {}).get("conversation_id")
    calls = read_calls()
    for call in calls:
        if call.get("conversation_id") == conversation_id:
            call["status"] = event.get("status", "completed")
            call["summary"] = event.get("summary") or event.get("analysis", {}).get("transcript_summary")
            call["analysis"] = event.get("analysis")
            call["updated_at"] = utc_now()
            write_calls(calls)
            return jsonify({"ok": True})
    return jsonify({"ok": True, "matched": False})


if __name__ == "__main__":
    app.run(debug=True)
