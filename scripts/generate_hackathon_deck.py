from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_AUTO_SHAPE_TYPE, MSO_CONNECTOR
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.util import Inches, Pt


OUT = Path("docs/nomos-hackathon-demo.pptx")

W = Inches(13.333)
H = Inches(7.5)

INK = RGBColor(22, 28, 36)
MUTED = RGBColor(88, 99, 112)
LINE = RGBColor(206, 214, 224)
PANEL = RGBColor(247, 249, 252)
GREEN = RGBColor(27, 148, 105)
BLUE = RGBColor(37, 99, 235)
CYAN = RGBColor(8, 145, 178)
AMBER = RGBColor(217, 119, 6)
RED = RGBColor(220, 38, 38)
VIOLET = RGBColor(109, 40, 217)
WHITE = RGBColor(255, 255, 255)


def set_text(frame, text, size=24, color=INK, bold=False, align=None):
    frame.clear()
    p = frame.paragraphs[0]
    p.text = text
    p.font.name = "Aptos"
    p.font.size = Pt(size)
    p.font.color.rgb = color
    p.font.bold = bold
    if align:
        p.alignment = align
    return p


def add_title(slide, title, subtitle=None):
    box = slide.shapes.add_textbox(Inches(0.65), Inches(0.45), Inches(9.2), Inches(0.6))
    set_text(box.text_frame, title, 26, INK, True)
    if subtitle:
        sub = slide.shapes.add_textbox(Inches(0.68), Inches(1.02), Inches(10.8), Inches(0.35))
        set_text(sub.text_frame, subtitle, 11.5, MUTED)


def add_footer(slide, idx):
    line = slide.shapes.add_shape(
        MSO_AUTO_SHAPE_TYPE.RECTANGLE, Inches(0.65), Inches(7.02), Inches(12.05), Inches(0.01)
    )
    line.fill.solid()
    line.fill.fore_color.rgb = LINE
    line.line.fill.background()
    foot = slide.shapes.add_textbox(Inches(0.65), Inches(7.08), Inches(11.7), Inches(0.18))
    set_text(foot.text_frame, f"Nomos Voice Agent | Hackathon Demo | {idx}", 7.5, MUTED)


def add_chip(slide, x, y, text, color=BLUE, width=None):
    w = width or max(1.05, 0.11 * len(text) + 0.35)
    shp = slide.shapes.add_shape(MSO_AUTO_SHAPE_TYPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(0.32))
    shp.fill.solid()
    shp.fill.fore_color.rgb = RGBColor(238, 244, 255)
    shp.line.color.rgb = color
    shp.line.width = Pt(0.75)
    set_text(shp.text_frame, text, 8.5, color, True, PP_ALIGN.CENTER)
    shp.text_frame.vertical_anchor = MSO_ANCHOR.MIDDLE
    return shp


def add_card(slide, x, y, w, h, title, body, accent=BLUE):
    shp = slide.shapes.add_shape(MSO_AUTO_SHAPE_TYPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    shp.fill.solid()
    shp.fill.fore_color.rgb = WHITE
    shp.line.color.rgb = LINE
    shp.line.width = Pt(0.8)
    bar = slide.shapes.add_shape(MSO_AUTO_SHAPE_TYPE.RECTANGLE, Inches(x), Inches(y), Inches(0.07), Inches(h))
    bar.fill.solid()
    bar.fill.fore_color.rgb = accent
    bar.line.fill.background()
    t = slide.shapes.add_textbox(Inches(x + 0.22), Inches(y + 0.18), Inches(w - 0.38), Inches(0.26))
    set_text(t.text_frame, title, 12, INK, True)
    b = slide.shapes.add_textbox(Inches(x + 0.22), Inches(y + 0.58), Inches(w - 0.42), Inches(h - 0.72))
    tf = b.text_frame
    tf.clear()
    for i, line in enumerate(body):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.text = line
        p.font.name = "Aptos"
        p.font.size = Pt(9.5)
        p.font.color.rgb = MUTED
        p.space_after = Pt(3)
    return shp


def add_box(slide, x, y, w, h, text, fill=PANEL, line=LINE, color=INK, size=10.5, bold=True):
    shp = slide.shapes.add_shape(MSO_AUTO_SHAPE_TYPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    shp.fill.solid()
    shp.fill.fore_color.rgb = fill
    shp.line.color.rgb = line
    shp.line.width = Pt(0.9)
    set_text(shp.text_frame, text, size, color, bold, PP_ALIGN.CENTER)
    shp.text_frame.vertical_anchor = MSO_ANCHOR.MIDDLE
    return shp


def add_arrow(slide, x1, y1, x2, y2, color=MUTED, width=1.2):
    conn = slide.shapes.add_connector(
        MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2)
    )
    conn.line.color.rgb = color
    conn.line.width = Pt(width)
    conn.line.end_arrowhead = True
    return conn


def add_bullets(slide, x, y, items, size=15, color=INK, gap=0.46):
    for i, item in enumerate(items):
        dot = slide.shapes.add_shape(MSO_AUTO_SHAPE_TYPE.OVAL, Inches(x), Inches(y + i * gap + 0.08), Inches(0.08), Inches(0.08))
        dot.fill.solid()
        dot.fill.fore_color.rgb = BLUE
        dot.line.fill.background()
        tb = slide.shapes.add_textbox(Inches(x + 0.18), Inches(y + i * gap), Inches(5.8), Inches(0.33))
        set_text(tb.text_frame, item, size, color)


def slide_1(prs):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    bg = s.shapes.add_shape(MSO_AUTO_SHAPE_TYPE.RECTANGLE, 0, 0, W, H)
    bg.fill.solid()
    bg.fill.fore_color.rgb = RGBColor(245, 248, 252)
    bg.line.fill.background()
    set_text(s.shapes.add_textbox(Inches(0.78), Inches(0.62), Inches(2.2), Inches(0.28)).text_frame, "NOMOS", 11, BLUE, True)
    set_text(s.shapes.add_textbox(Inches(0.78), Inches(1.65), Inches(7.3), Inches(1.2)).text_frame, "Autonomous Case Clearing for German Energy Operations", 34, INK, True)
    set_text(s.shapes.add_textbox(Inches(0.82), Inches(3.05), Inches(6.35), Inches(0.62)).text_frame, "An AI voice agent that calls market counterparties, extracts the outcome, takes the next action, and closes or escalates the case.", 15, MUTED)
    add_chip(s, 0.84, 4.02, "Next.js", BLUE)
    add_chip(s, 2.0, 4.02, "ElevenLabs", CYAN)
    add_chip(s, 3.45, 4.02, "OpenAI", GREEN)
    add_chip(s, 4.55, 4.02, "Neon Postgres", VIOLET, 1.45)
    add_box(s, 8.05, 1.25, 4.3, 4.6, "Case open\n\n-> AI phone call\n-> Transcript + extraction\n-> Decision brain\n-> Action log + report\n\nCase closed or escalated", WHITE, LINE, INK, 20)
    add_footer(s, 1)


def slide_2(prs):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    add_title(
        s,
        "Problem",
        "German energy operations are blocked by phone-only workflows across DSOs, suppliers, and meter operators.",
    )
    add_card(s, 0.8, 1.45, 3.7, 3.9, "Cases get stuck outside the company", [
        "Internal data is not enough to resolve many cases",
        "The missing answer sits with a market counterparty",
        "Often it is one small detail: MaLo, registration status, missing field, or next step",
    ], RED)
    add_card(s, 4.8, 1.45, 3.7, 3.9, "Phone work does not scale", [
        "Operators wait on calls, repeat context, and take notes",
        "Callbacks like \"call again in 7 days\" are easy to miss",
        "Every call creates follow-up admin after the conversation",
    ], AMBER)
    add_card(s, 8.8, 1.45, 3.7, 3.9, "Accuracy risk is high", [
        "Energy workflows depend on exact identifiers like the 11-digit MaLo",
        "A single digit mismatch can send the case in the wrong direction",
        "Context must survive handoffs across counterparties and time",
    ], VIOLET)
    add_box(
        s,
        1.18,
        5.83,
        10.95,
        0.55,
        "The bottleneck is not knowing what to do. It is doing repetitive external follow-up reliably.",
        PANEL,
        LINE,
        INK,
        13.5,
    )
    add_footer(s, 2)


def slide_3(prs):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    add_title(
        s,
        "Solution",
        "Nomos turns stuck case-clearing calls into a measurable autonomous workflow.",
    )
    set_text(
        s.shapes.add_textbox(Inches(0.92), Inches(1.33), Inches(11.4), Inches(0.46)).text_frame,
        "Instead of only summarizing or routing work, the agent performs the external follow-up and updates the case.",
        15,
        INK,
        True,
        PP_ALIGN.CENTER,
    )
    add_box(s, 0.9, 2.18, 1.85, 0.78, "Open stuck case", WHITE, BLUE, BLUE)
    add_arrow(s, 2.75, 2.57, 3.35, 2.57)
    add_box(s, 3.35, 2.18, 1.85, 0.78, "Call market desk", WHITE, CYAN, CYAN)
    add_arrow(s, 5.2, 2.57, 5.8, 2.57)
    add_box(s, 5.8, 2.18, 1.85, 0.78, "Extract answer", WHITE, GREEN, GREEN)
    add_arrow(s, 7.65, 2.57, 8.25, 2.57)
    add_box(s, 8.25, 2.18, 1.85, 0.78, "Decide action", WHITE, VIOLET, VIOLET)
    add_arrow(s, 10.1, 2.57, 10.7, 2.57)
    add_box(s, 10.7, 2.18, 1.85, 0.78, "Close or escalate", WHITE, AMBER, AMBER)

    add_card(s, 0.92, 4.0, 3.55, 1.55, "Autonomous voice loop", [
        "Places the outbound call",
        "Discloses it is an AI",
        "Reads MaLo digit-by-digit",
    ], CYAN)
    add_card(s, 4.88, 4.0, 3.55, 1.55, "Decision brain", [
        "Maps call outcome to next action",
        "Handles callbacks and follow-up desks",
        "Escalates risky cases",
    ], VIOLET)
    add_card(s, 8.84, 4.0, 3.55, 1.55, "Operator-grade audit", [
        "Transcript and scorecard",
        "Action timeline",
        "Final report from history",
    ], GREEN)

    add_box(
        s,
        1.18,
        6.12,
        10.95,
        0.5,
        "Demo promise: press Start, watch the call loop finish, then show the transcript, decision, and updated case.",
        PANEL,
        LINE,
        INK,
        13,
    )
    add_footer(s, 3)


def slide_4(prs):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    add_title(s, "Demo Flow", "What to show live during the hackathon.")
    steps = [
        ("1", "Pick a stuck case", "Open the case board and choose a pending energy-market case."),
        ("2", "Start the case", "Nomos creates a call row, sets state to CALLING, and dials the counterparty."),
        ("3", "Watch the call complete", "ElevenLabs posts the call-end webhook with transcript/correlation data."),
        ("4", "Review the result", "The call review shows DE/EN transcript, scorecard, extraction, and recording."),
        ("5", "Show the action timeline", "The brain's decision appears as an auditable action and final state."),
    ]
    y = 1.35
    for num, title, body in steps:
        c = s.shapes.add_shape(MSO_AUTO_SHAPE_TYPE.OVAL, Inches(0.95), Inches(y + 0.03), Inches(0.42), Inches(0.42))
        c.fill.solid()
        c.fill.fore_color.rgb = BLUE
        c.line.fill.background()
        set_text(c.text_frame, num, 12, WHITE, True, PP_ALIGN.CENTER)
        set_text(s.shapes.add_textbox(Inches(1.6), Inches(y), Inches(3.6), Inches(0.28)).text_frame, title, 15, INK, True)
        set_text(s.shapes.add_textbox(Inches(5.0), Inches(y), Inches(6.9), Inches(0.42)).text_frame, body, 11.5, MUTED)
        y += 0.9
    add_footer(s, 4)


def slide_5(prs):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    add_title(s, "Layer-Wise Architecture", "The app separates UI, API orchestration, deterministic domain logic, external AI/voice services, and durable state.")
    layers = [
        ("Presentation Layer", "Next.js pages + React components\nCase board, call review, dashboard", BLUE),
        ("API Layer", "Next.js route handlers\nUI actions, webhooks, cron", CYAN),
        ("Domain Brain Layer", "State machine + decision table\nSummary + final report", VIOLET),
        ("Voice + AI Layer", "ElevenLabs + Twilio + OpenAI\nCalls, transcripts, extraction, scoring", GREEN),
        ("Data Layer", "Neon Postgres + Drizzle ORM\ncases, calls, actions, reminders", AMBER),
    ]
    x = 0.9
    for title, body, color in layers:
        add_box(s, x, 1.45, 2.15, 1.15, title, WHITE, color, color, 11)
        body_box = s.shapes.add_textbox(Inches(x + 0.08), Inches(2.78), Inches(2.0), Inches(0.78))
        set_text(body_box.text_frame, body, 8.5, MUTED, False, PP_ALIGN.CENTER)
        x += 2.45
    for x1 in [3.0, 5.45, 7.9, 10.35]:
        add_arrow(s, x1, 2.02, x1 + 0.65, 2.02, MUTED)
    add_box(s, 1.0, 4.55, 10.95, 0.9, "Key principle: AI services produce signals; the TypeScript brain owns the business decision and state transition.", PANEL, LINE, INK, 15)
    add_footer(s, 5)


def slide_6(prs):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    add_title(s, "Autonomous Call Loop", "The core runtime path from button click to case outcome.")
    add_box(s, 0.85, 1.45, 2.0, 0.65, "Start case API", WHITE, BLUE, BLUE)
    add_arrow(s, 2.85, 1.78, 3.55, 1.78)
    add_box(s, 3.55, 1.45, 2.1, 0.65, "Create call row", WHITE, AMBER, AMBER)
    add_arrow(s, 5.65, 1.78, 6.35, 1.78)
    add_box(s, 6.35, 1.45, 2.1, 0.65, "ElevenLabs dials", WHITE, CYAN, CYAN)
    add_arrow(s, 8.45, 1.78, 9.15, 1.78)
    add_box(s, 9.15, 1.45, 2.3, 0.65, "Clerk persona answers", WHITE, GREEN, GREEN)
    add_box(s, 3.0, 3.05, 2.3, 0.65, "Webhook: call ended", WHITE, CYAN, CYAN)
    add_arrow(s, 5.3, 3.38, 6.0, 3.38)
    add_box(s, 6.0, 3.05, 2.3, 0.65, "Translate + extract", WHITE, GREEN, GREEN)
    add_arrow(s, 8.3, 3.38, 9.0, 3.38)
    add_box(s, 9.0, 3.05, 2.3, 0.65, "Score + judge", WHITE, VIOLET, VIOLET)
    add_box(s, 4.15, 4.75, 2.3, 0.65, "Brain decides", WHITE, VIOLET, VIOLET)
    add_arrow(s, 6.45, 5.08, 7.15, 5.08)
    add_box(s, 7.15, 4.75, 2.3, 0.65, "Apply decision", WHITE, BLUE, BLUE)
    add_arrow(s, 9.45, 5.08, 10.15, 5.08)
    add_box(s, 10.15, 4.75, 2.1, 0.65, "Update DB/UI", WHITE, AMBER, AMBER)
    add_arrow(s, 10.3, 2.1, 10.3, 3.05, MUTED)
    add_arrow(s, 10.1, 3.7, 5.3, 4.75, MUTED)
    add_footer(s, 6)


def slide_7(prs):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    add_title(s, "Decision Brain", "A deterministic decision table turns extracted facts into the next action.")
    rows = [
        ("Clerk says call back in N days", "Create reminder", "WAITING"),
        ("Other desk owns the answer", "Place follow-up call", "CALLING"),
        ("MaLo read-back mismatch", "Escalate to human", "NEEDS_HUMAN"),
        ("Missing field revealed", "Update record", "CLOSED"),
        ("Registration fix revealed", "Retrigger registration", "CLOSED"),
        ("No actionable result", "Escalate to human", "NEEDS_HUMAN"),
    ]
    x0, y0 = 0.85, 1.45
    widths = [4.8, 3.05, 2.3]
    headers = ["Extracted outcome", "Brain action", "Next state"]
    x = x0
    for i, htxt in enumerate(headers):
        add_box(s, x, y0, widths[i], 0.42, htxt, RGBColor(235, 241, 255), BLUE, BLUE, 10)
        x += widths[i]
    y = y0 + 0.5
    for outcome, action, state in rows:
        x = x0
        for i, txt in enumerate([outcome, action, state]):
            add_box(s, x, y, widths[i], 0.42, txt, WHITE, LINE, INK, 8.7, False)
            x += widths[i]
        y += 0.5
    add_box(s, 1.05, 5.55, 10.85, 0.68, "Why this matters: the LLM extracts evidence, but state changes stay predictable, testable, and auditable.", PANEL, LINE, INK, 14)
    add_footer(s, 7)


def slide_8(prs):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    add_title(s, "Implementation Stack", "What is used to implement each major capability.")
    add_card(s, 0.75, 1.28, 2.8, 2.0, "Web app", ["Next.js 15 App Router", "React 19", "Tailwind CSS"], BLUE)
    add_card(s, 3.75, 1.28, 2.8, 2.0, "Data", ["Neon serverless Postgres", "Drizzle ORM", "Seed fixtures"], AMBER)
    add_card(s, 6.75, 1.28, 2.8, 2.0, "Voice", ["ElevenLabs Conversational AI", "Twilio outbound calling", "Dynamic prompts"], CYAN)
    add_card(s, 9.75, 1.28, 2.8, 2.0, "LLM processing", ["OpenAI gpt-4o-mini", "Extraction", "Translation + judge"], GREEN)
    add_card(s, 2.25, 4.0, 3.0, 1.55, "Contracts", ["TypeScript", "Zod schemas", "Shared lib/types.ts"], VIOLET)
    add_card(s, 5.45, 4.0, 3.0, 1.55, "Quality", ["Vitest pure-logic tests", "Scorecards", "Action log audit"], GREEN)
    add_card(s, 8.65, 4.0, 3.0, 1.55, "Deployment", ["Vercel", "Vercel Cron", "Webhook routes"], BLUE)
    add_footer(s, 8)


def slide_9(prs):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    add_title(s, "Why It Wins", "The demo proves the whole operational loop, not just a chatbot.")
    add_card(s, 0.85, 1.35, 3.6, 3.0, "Autonomous", [
        "Places the call",
        "Runs the German conversation",
        "Extracts the answer",
        "Acts on the result",
    ], GREEN)
    add_card(s, 4.85, 1.35, 3.6, 3.0, "Repeatable", [
        "Owns both caller and clerk agents",
        "Persona switches by case",
        "Seeded answer keys make demos reliable",
    ], BLUE)
    add_card(s, 8.85, 1.35, 3.6, 3.0, "Auditable", [
        "Action timeline",
        "Scorecard and transcript",
        "Final report from durable history",
    ], VIOLET)
    add_box(s, 1.25, 5.35, 10.75, 0.7, "Hackathon punchline: Nomos turns stuck operational phone work into a measurable autonomous workflow.", PANEL, LINE, INK, 15)
    add_footer(s, 9)


def slide_10(prs):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    add_title(s, "Demo Close", "Suggested closing message for judges.")
    set_text(s.shapes.add_textbox(Inches(1.0), Inches(1.6), Inches(11.3), Inches(1.4)).text_frame, "Nomos does not just summarize cases. It clears them.", 32, INK, True, PP_ALIGN.CENTER)
    add_bullets(s, 2.2, 3.45, [
        "Real phone workflow: outbound calls, transcripts, recordings, and webhooks.",
        "Safe autonomy: deterministic brain, legal state transitions, human escalation.",
        "Operator-grade audit trail: action log, scorecard, summary, and final report.",
    ], 15)
    add_box(s, 3.1, 5.95, 7.15, 0.62, "Next: connect live market desks and expand the decision table.", WHITE, GREEN, GREEN, 15)
    add_footer(s, 10)


def build():
    prs = Presentation()
    prs.slide_width = W
    prs.slide_height = H
    for fn in [slide_1, slide_2, slide_3, slide_4, slide_5, slide_6, slide_7, slide_8, slide_9, slide_10]:
        fn(prs)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    prs.save(OUT)
    print(f"Wrote {OUT}")


if __name__ == "__main__":
    build()
