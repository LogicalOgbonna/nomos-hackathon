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
AGENT_LIBRARY = DATA_DIR / "agents.json"

ELEVENLABS_OUTBOUND_URL = "https://api.elevenlabs.io/v1/convai/twilio/outbound-call"
ELEVENLABS_CONVERSATION_URL = "https://api.elevenlabs.io/v1/convai/conversations/{conversation_id}"
ELEVENLABS_CREATE_AGENT_URL = "https://api.elevenlabs.io/v1/convai/agents/create"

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

DEFAULT_AGENTS = [
    {
        "id": "dso-clearing",
        "name": "DSO Clearing Agent",
        "role": "Nomos AI operations assistant",
        "language": "German",
        "task_type": "DSO case clearing",
        "tone": "Professional, concise, calm",
        "voice": "Professional German energy operations",
        "elevenlabs_agent_id": "",
        "first_message": "Guten Tag, ich bin ein KI-Assistent im Auftrag von Nomos. Ich rufe zu Fall {case_id} an und moechte kurz klaeren, warum der Vorgang noch offen ist.",
        "goal": "Learn why the customer case is stuck, what exact correction or missing item is needed, the accountable DSO team, and the expected completion date.",
        "guardrails": "Disclose AI status as the first sentence. Do not pretend to be human. Use only provided case data. Read long identifiers digit by digit when confirming. If the clerk asks for unavailable personal data, say you do not have it and ask for a case-safe alternative.",
        "escalation_policy": "If the clerk cannot resolve the case, ask for a named owner, department, reference number, and next callback window.",
        "success_criteria": "The agent obtains the blocker reason, next action owner, deadline, and reference number.",
        "deployment_status": "draft",
        "last_tested_at": None,
        "created_at": "2026-06-20T00:00:00+00:00",
        "updated_at": "2026-06-20T00:00:00+00:00",
    },
    {
        "id": "meter-data-check",
        "name": "Meter Data Check",
        "role": "Nomos AI metering specialist",
        "language": "German",
        "task_type": "Meter data verification",
        "tone": "Calm, precise, technical",
        "voice": "Calm, precise, technical German",
        "elevenlabs_agent_id": "",
        "first_message": "Guten Tag, ich bin ein KI-Assistent im Auftrag von Nomos. Ich rufe wegen Fall {case_id} an und moechte die Zaehlerdaten abgleichen.",
        "goal": "Confirm the registered meter number, market location id, correction owner, and whether Nomos must resend a corrected market message.",
        "guardrails": "Disclose AI status first. Never invent customer details. Repeat meter numbers slowly and digit by digit. Keep the call focused on operational clearing.",
        "escalation_policy": "If the meter mismatch cannot be resolved, ask what data field Nomos must correct and whether a corrected UTILMD is required.",
        "success_criteria": "The agent confirms the expected meter number, correction owner, and whether Nomos must resend a corrected message.",
        "deployment_status": "draft",
        "last_tested_at": None,
        "created_at": "2026-06-20T00:00:00+00:00",
        "updated_at": "2026-06-20T00:00:00+00:00",
    },
]


def utc_now():
    return datetime.now(timezone.utc).isoformat()


def ensure_data_dir():
    DATA_DIR.mkdir(exist_ok=True)
    if not CALL_LOG.exists():
        CALL_LOG.write_text("[]\n", encoding="utf-8")
    if not AGENT_LIBRARY.exists():
        AGENT_LIBRARY.write_text(json.dumps(DEFAULT_AGENTS, indent=2) + "\n", encoding="utf-8")


def read_calls():
    ensure_data_dir()
    return json.loads(CALL_LOG.read_text(encoding="utf-8"))


def write_calls(calls):
    ensure_data_dir()
    CALL_LOG.write_text(json.dumps(calls, indent=2) + "\n", encoding="utf-8")


def read_agents():
    ensure_data_dir()
    return json.loads(AGENT_LIBRARY.read_text(encoding="utf-8"))


def write_agents(agents):
    ensure_data_dir()
    AGENT_LIBRARY.write_text(json.dumps(agents, indent=2) + "\n", encoding="utf-8")


def find_case(case_id):
    return next((case for case in DEMO_CASES if case["id"] == case_id), None)


def find_agent(agent_id):
    agents = read_agents()
    return next((agent for agent in agents if agent["id"] == agent_id), agents[0])


def normalize_agent(agent):
    defaults = DEFAULT_AGENTS[0]
    for key, value in defaults.items():
        agent.setdefault(key, value)
    agent.setdefault("deployment_status", "deployed" if agent.get("elevenlabs_agent_id") else "draft")
    agent.setdefault("last_tested_at", None)
    return agent


def env_bool(name, default=False):
    value = os.getenv(name)
    if value is None:
        return default
    return value.lower() in {"1", "true", "yes", "on"}


def render_template_text(text, case, operator_name):
    values = {
        "case_id": case["id"],
        "customer_name": case["customer_name"],
        "market_location_id": case["market_location_id"],
        "meter_number": case["meter_number"],
        "dso_name": case["dso_name"],
        "case_status": case["status"],
        "nomos_next_step": case["next_step"],
        "operator_name": operator_name or "",
    }
    rendered = text or ""
    for key, value in values.items():
        rendered = rendered.replace("{" + key + "}", str(value))
    return rendered


def agent_prompt(case, operator_name, agent):
    agent = normalize_agent(agent)
    return f"""You are {agent["role"]} calling a distribution system operator.

Voice and behavior:
- Language: {agent["language"]}
- Tone: {agent["tone"]}
- Voice style: {agent["voice"]}
- Task type: {agent["task_type"]}

Rules:
- {agent["guardrails"]}
- Goal: {agent["goal"]}
- Escalation policy: {agent["escalation_policy"]}
- Success criteria: {agent["success_criteria"]}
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


def build_deploy_prompt(agent):
    agent = normalize_agent(agent)
    return f"""You are {agent["role"]}.

This is a Nomos voice agent for {agent["task_type"]}.

Language: {agent["language"]}
Tone: {agent["tone"]}
Voice style: {agent["voice"]}

Goal:
{agent["goal"]}

Guardrails:
{agent["guardrails"]}

Escalation policy:
{agent["escalation_policy"]}

Success criteria:
{agent["success_criteria"]}

Always disclose that you are an AI assistant calling for Nomos as your first sentence. Use the dynamic variables provided for each call. Do not invent customer or case data.
"""


def build_elevenlabs_agent_config(agent):
    agent = normalize_agent(agent)
    return {
        "name": agent["name"],
        "tags": ["nomos", "voice-ops", agent["task_type"].lower().replace(" ", "-")],
        "conversation_config": {
            "agent": {
                "first_message": agent["first_message"],
                "language": agent["language"],
                "prompt": {
                    "prompt": build_deploy_prompt(agent),
                },
            }
        },
        "platform_settings": {
            "evaluation": {
                "criteria": [
                    {
                        "id": "success",
                        "name": "Case clearing success",
                        "type": "prompt",
                        "conversation_goal_prompt": agent["success_criteria"],
                    }
                ]
            }
        },
    }


def build_elevenlabs_payload(case, operator_name, agent):
    agent = normalize_agent(agent)
    first_message = render_template_text(agent["first_message"], case, operator_name)
    agent_id = agent.get("elevenlabs_agent_id") or os.getenv("ELEVENLABS_AGENT_ID", "")
    return {
        "agent_id": agent_id,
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
                "agent_name": agent["name"],
            },
            "conversation_config_override": {
                "agent": {
                    "first_message": first_message,
                    "prompt": {"prompt": agent_prompt(case, operator_name, agent)},
                }
            },
        },
    }


def validate_call_config():
    required = [
        "ELEVENLABS_API_KEY",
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


@app.get("/api/agents")
def agents():
    return jsonify([normalize_agent(agent) for agent in read_agents()])


def agent_from_payload(payload, existing=None):
    existing = existing or {}
    agent = {
        "id": existing.get("id") or payload.get("id") or str(uuid.uuid4()),
        "name": payload.get("name", existing.get("name", "")).strip(),
        "role": payload.get("role", existing.get("role", "Nomos AI operations assistant")).strip(),
        "language": payload.get("language", existing.get("language", "German")).strip(),
        "task_type": payload.get("task_type", existing.get("task_type", "DSO case clearing")).strip(),
        "tone": payload.get("tone", existing.get("tone", "Professional, concise, calm")).strip(),
        "voice": payload.get("voice", existing.get("voice", "Professional German energy operations")).strip(),
        "elevenlabs_agent_id": payload.get("elevenlabs_agent_id", existing.get("elevenlabs_agent_id", "")).strip(),
        "first_message": payload.get("first_message", existing.get("first_message", "")).strip(),
        "goal": payload.get("goal", existing.get("goal", "")).strip(),
        "guardrails": payload.get("guardrails", existing.get("guardrails", "")).strip(),
        "escalation_policy": payload.get("escalation_policy", existing.get("escalation_policy", "")).strip(),
        "success_criteria": payload.get("success_criteria", existing.get("success_criteria", "")).strip(),
        "deployment_status": existing.get("deployment_status", "draft"),
        "last_tested_at": existing.get("last_tested_at"),
        "created_at": existing.get("created_at", utc_now()),
        "updated_at": utc_now(),
    }
    if not agent["first_message"]:
        agent["first_message"] = DEFAULT_AGENTS[0]["first_message"]
    if not agent["goal"]:
        agent["goal"] = DEFAULT_AGENTS[0]["goal"]
    if not agent["guardrails"]:
        agent["guardrails"] = DEFAULT_AGENTS[0]["guardrails"]
    if not agent["escalation_policy"]:
        agent["escalation_policy"] = DEFAULT_AGENTS[0]["escalation_policy"]
    if not agent["success_criteria"]:
        agent["success_criteria"] = DEFAULT_AGENTS[0]["success_criteria"]
    return normalize_agent(agent)


@app.post("/api/agents")
def create_agent():
    payload = request.get_json(force=True)
    name = payload.get("name", "").strip()
    if not name:
        return jsonify({"error": "Agent name is required"}), 400

    agent = agent_from_payload(payload)

    agents = read_agents()
    agents.insert(0, agent)
    write_agents(agents)
    return jsonify(agent), 201


@app.patch("/api/agents/<agent_id>")
def update_agent(agent_id):
    payload = request.get_json(force=True)
    agents = read_agents()
    for agent in agents:
        if agent["id"] == agent_id:
            agent.update(agent_from_payload(payload, agent))
            write_agents(agents)
            return jsonify(agent)
    return jsonify({"error": "Unknown agent id"}), 404


@app.post("/api/agents/<agent_id>/test")
def test_agent(agent_id):
    payload = request.get_json(silent=True) or {}
    case = find_case(payload.get("case_id")) or DEMO_CASES[0]
    operator_name = payload.get("operator_name", "Frau Schneider")
    agents = read_agents()
    for agent in agents:
        if agent["id"] == agent_id:
            normalize_agent(agent)
            prompt = agent_prompt(case, operator_name, agent)
            first_message = render_template_text(agent["first_message"], case, operator_name)
            agent["last_tested_at"] = utc_now()
            agent["deployment_status"] = "tested" if not agent.get("elevenlabs_agent_id") else "deployed"
            agent["updated_at"] = utc_now()
            write_agents(agents)
            return jsonify(
                {
                    "agent": agent,
                    "case_id": case["id"],
                    "first_message": first_message,
                    "prompt_preview": prompt,
                    "mock_transcript": [
                        {"speaker": agent["name"], "text": first_message},
                        {
                            "speaker": "DSO clerk",
                            "text": "Guten Tag, nennen Sie mir bitte die Marktlokations-ID.",
                        },
                        {
                            "speaker": agent["name"],
                            "text": f"Die Marktlokations-ID lautet {case['market_location_id']}. Koennen Sie mir den aktuellen Blocker und den naechsten Bearbeitungstermin nennen?",
                        },
                    ],
                }
            )
    return jsonify({"error": "Unknown agent id"}), 404


@app.post("/api/agents/<agent_id>/deploy")
def deploy_agent(agent_id):
    agents = read_agents()
    for agent in agents:
        if agent["id"] == agent_id:
            normalize_agent(agent)
            deployment_payload = build_elevenlabs_agent_config(agent)
            if not os.getenv("ELEVENLABS_API_KEY"):
                agent["deployment_status"] = "deploy_ready"
                agent["updated_at"] = utc_now()
                write_agents(agents)
                return jsonify(
                    {
                        "agent": agent,
                        "status": "dry_run",
                        "message": "Add ELEVENLABS_API_KEY to deploy this agent to ElevenLabs.",
                        "deployment_preview": deployment_payload,
                    }
                )

            try:
                response = requests.post(
                    ELEVENLABS_CREATE_AGENT_URL,
                    headers={
                        "Content-Type": "application/json",
                        "xi-api-key": os.environ["ELEVENLABS_API_KEY"],
                    },
                    json=deployment_payload,
                    timeout=20,
                )
                response.raise_for_status()
                data = response.json()
                agent["elevenlabs_agent_id"] = data.get("agent_id", agent.get("elevenlabs_agent_id", ""))
                agent["deployment_status"] = "deployed"
                agent["deployed_at"] = utc_now()
                agent["updated_at"] = utc_now()
                write_agents(agents)
                return jsonify({"agent": agent, "status": "deployed", "elevenlabs_response": data})
            except requests.RequestException as exc:
                agent["deployment_status"] = "deploy_failed"
                agent["updated_at"] = utc_now()
                write_agents(agents)
                return jsonify({"agent": agent, "status": "failed", "error": str(exc)}), 502
    return jsonify({"error": "Unknown agent id"}), 404


@app.delete("/api/agents/<agent_id>")
def delete_agent(agent_id):
    agents = read_agents()
    if len(agents) == 1:
        return jsonify({"error": "At least one agent must remain in the library"}), 400

    next_agents = [agent for agent in agents if agent["id"] != agent_id]
    if len(next_agents) == len(agents):
        return jsonify({"error": "Unknown agent id"}), 404

    write_agents(next_agents)
    return jsonify({"ok": True})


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
    agent = find_agent(payload.get("agent_id"))
    call = {
        "id": str(uuid.uuid4()),
        "case_id": case["id"],
        "agent_id": agent["id"],
        "agent_name": agent["name"],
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
    if not (agent.get("elevenlabs_agent_id") or os.getenv("ELEVENLABS_AGENT_ID")):
        missing.append("ELEVENLABS_AGENT_ID or agent.elevenlabs_agent_id")
    calls_enabled = env_bool("ELEVENLABS_CALLS_ENABLED")
    if missing or not calls_enabled:
        call.update(
            {
                "status": "dry_run",
                "summary": "Dry run only. Configure ElevenLabs credentials and set ELEVENLABS_CALLS_ENABLED=true to place the call.",
                "request_preview": build_elevenlabs_payload(case, operator_name, agent),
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
                json=build_elevenlabs_payload(case, operator_name, agent),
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
