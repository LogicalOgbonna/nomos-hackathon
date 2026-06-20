const state = {
  cases: [],
  calls: [],
  agents: [],
  selectedCaseId: null,
  selectedAgentId: null,
  config: null,
};

const els = {
  cases: document.querySelector("#cases"),
  calls: document.querySelector("#calls"),
  agents: document.querySelector("#agents"),
  selectedCase: document.querySelector("#selectedCase"),
  configStatus: document.querySelector("#configStatus"),
  refreshCalls: document.querySelector("#refreshCalls"),
  topRefreshCalls: document.querySelector("#topRefreshCalls"),
  sidebarToggle: document.querySelector("#sidebarToggle"),
  screenLinks: document.querySelectorAll("[data-screen-link]"),
  screens: document.querySelectorAll("[data-screen]"),
  newAgent: document.querySelector("#newAgent"),
  agentForm: document.querySelector("#agentForm"),
  cancelAgent: document.querySelector("#cancelAgent"),
  testAgent: document.querySelector("#testAgent"),
  deployAgent: document.querySelector("#deployAgent"),
  builderOutput: document.querySelector("#builderOutput"),
};

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || response.statusText);
  }
  return response.json();
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function selectedAgent() {
  return state.agents.find((agent) => agent.id === state.selectedAgentId) || state.agents[0];
}

function setFieldValue(name, value) {
  const field = els.agentForm.elements[name];
  if (!field) return;
  field.value = value ?? "";
}

function populateAgentForm(agent = null) {
  els.agentForm.reset();
  els.builderOutput.hidden = true;
  els.builderOutput.innerHTML = "";
  if (!agent) {
    setFieldValue("id", "");
    setFieldValue("role", "Nomos AI operations assistant");
    setFieldValue("language", "German");
    setFieldValue("task_type", "DSO case clearing");
    setFieldValue("tone", "Professional, concise, calm");
    setFieldValue("voice", "Professional German energy operations");
    setFieldValue("first_message", "Guten Tag, ich bin ein KI-Assistent im Auftrag von Nomos. Ich rufe zu Fall {case_id} an und moechte kurz klaeren, warum der Vorgang noch offen ist.");
    setFieldValue("goal", "Learn why the customer case is stuck, what exact correction or missing item is needed, the accountable DSO team, and the expected completion date.");
    setFieldValue("guardrails", "Disclose AI status as the first sentence. Do not pretend to be human. Use only provided case data. Read long identifiers digit by digit when confirming.");
    setFieldValue("escalation_policy", "If the clerk cannot resolve the case, ask for a named owner, department, reference number, and next callback window.");
    setFieldValue("success_criteria", "The agent obtains the blocker reason, next action owner, deadline, and reference number.");
    return;
  }

  for (const [key, value] of Object.entries(agent)) {
    setFieldValue(key, value);
  }
}

function renderConfig() {
  if (!state.config) return;
  if (state.config.calls_enabled && state.config.missing.length === 0) {
    els.configStatus.textContent = "Live";
    els.configStatus.className = "pill live";
  } else {
    els.configStatus.textContent = "Dry run";
    els.configStatus.className = "pill dry";
  }
}

function switchScreen(screenName) {
  els.screens.forEach((screen) => {
    screen.classList.toggle("active", screen.dataset.screen === screenName);
  });
  els.screenLinks.forEach((link) => {
    link.classList.toggle("active", link.dataset.screenLink === screenName);
  });
  localStorage.setItem("nomos-active-screen", screenName);
  lucide.createIcons();
}

function setSidebar(open) {
  document.body.classList.toggle("sidebar-open", open);
  els.sidebarToggle.setAttribute("aria-expanded", String(open));
  localStorage.setItem("nomos-sidebar-open", open ? "true" : "false");
}

function renderCases() {
  els.cases.innerHTML = state.cases
    .map(
      (item) => `
        <button class="case-row" type="button" data-case-id="${escapeHtml(item.id)}" aria-selected="${item.id === state.selectedCaseId}">
          <span class="case-row-top">
            <span class="case-id">${escapeHtml(item.id)}</span>
            <span class="priority">${escapeHtml(item.priority)}</span>
          </span>
          <strong>${escapeHtml(item.customer_name)}</strong>
          <p>${escapeHtml(item.status)}</p>
          <span>${escapeHtml(item.dso_name)} · ${item.age_days}d open</span>
        </button>
      `
    )
    .join("");
}

function renderAgents() {
  if (!state.agents.length) {
    els.agents.innerHTML = '<p class="empty-state">No agents yet.</p>';
    return;
  }

  els.agents.innerHTML = state.agents
    .map(
      (agent) => `
        <button class="agent-row" type="button" data-agent-id="${escapeHtml(agent.id)}" aria-selected="${agent.id === state.selectedAgentId}">
          <span class="case-row-top">
            <strong>${escapeHtml(agent.name)}</strong>
            ${agent.elevenlabs_agent_id ? '<span class="pill live">Live</span>' : `<span class="pill">${escapeHtml(agent.deployment_status || "draft")}</span>`}
          </span>
          <p>${escapeHtml(agent.goal)}</p>
          <span>${escapeHtml(agent.task_type || "Agent")} · ${escapeHtml(agent.voice)}</span>
        </button>
      `
    )
    .join("");
}

function agentOptions() {
  return state.agents
    .map((agent) => `<option value="${escapeHtml(agent.id)}" ${agent.id === state.selectedAgentId ? "selected" : ""}>${escapeHtml(agent.name)}</option>`)
    .join("");
}

function renderSelectedCase() {
  const item = state.cases.find((entry) => entry.id === state.selectedCaseId);
  const agent = selectedAgent();
  if (!item) {
    els.selectedCase.innerHTML = `
      <div class="selected-empty">
        <i data-lucide="radio-tower"></i>
        <p>Select a case to prepare a DSO clearing call.</p>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  els.selectedCase.innerHTML = `
    <div class="detail-body">
      <div class="case-title">
        <div>
          <p class="eyebrow">${escapeHtml(item.id)}</p>
          <h3>${escapeHtml(item.customer_name)}</h3>
        </div>
        <span class="pill">${escapeHtml(item.priority)}</span>
      </div>

      <div class="grid-facts">
        <div class="fact"><span>DSO</span><strong>${escapeHtml(item.dso_name)}</strong></div>
        <div class="fact"><span>Phone</span><strong>${escapeHtml(item.dso_phone)}</strong></div>
        <div class="fact"><span>MaLo-ID</span><strong>${escapeHtml(item.market_location_id)}</strong></div>
        <div class="fact"><span>Meter</span><strong>${escapeHtml(item.meter_number)}</strong></div>
        <div class="fact"><span>Age</span><strong>${item.age_days} days</strong></div>
        <div class="fact"><span>Status</span><strong>${escapeHtml(item.status)}</strong></div>
      </div>

      <form class="call-form" id="callForm">
        <div class="field">
          <label for="agentSelect">Agent</label>
          <select id="agentSelect" name="agent_id">${agentOptions()}</select>
        </div>
        <div class="field">
          <label for="operatorName">DSO contact</label>
          <input id="operatorName" name="operator_name" placeholder="Optional clerk name" autocomplete="off" />
        </div>
        <div class="agent-preview">
          <span>${escapeHtml(agent?.role || "Agent")}</span>
          <p>${escapeHtml(agent?.goal || "")}</p>
        </div>
        <div class="field">
          <label for="callGoal">Case instruction</label>
          <textarea id="callGoal" readonly>${escapeHtml(item.next_step)}</textarea>
        </div>
        <div class="form-actions">
          <button class="secondary-button" type="button" id="copyPrompt">
            <i data-lucide="clipboard"></i>
            Prompt
          </button>
          <button class="primary-button" type="submit">
            <i data-lucide="phone-call"></i>
            Start call
          </button>
        </div>
      </form>
    </div>
  `;
  lucide.createIcons();
}

function renderCalls() {
  if (!state.calls.length) {
    els.calls.innerHTML = '<p class="empty-state">No calls yet.</p>';
    return;
  }

  els.calls.innerHTML = state.calls
    .map(
      (call) => `
        <article class="call-card">
          <div class="call-top">
            <strong>${escapeHtml(call.case_id)}</strong>
            <span class="call-status ${escapeHtml(call.status)}">${escapeHtml(call.status)}</span>
          </div>
          <p>${escapeHtml(call.agent_name || "Agent")} · ${escapeHtml(call.dso_name)} · ${escapeHtml(call.to_number)}</p>
          <p>${escapeHtml(call.summary || "Waiting for result.")}</p>
          ${call.conversation_id ? `<p>Conversation ${escapeHtml(call.conversation_id)}</p>` : ""}
        </article>
      `
    )
    .join("");
}

function renderAll() {
  renderConfig();
  renderCases();
  renderAgents();
  renderSelectedCase();
  renderCalls();
  populateAgentForm(selectedAgent());
}

async function loadInitialData() {
  const [config, cases, calls, agents] = await Promise.all([
    api("/api/config"),
    api("/api/cases"),
    api("/api/calls"),
    api("/api/agents"),
  ]);
  state.config = config;
  state.cases = cases;
  state.calls = calls;
  state.agents = agents;
  state.selectedCaseId = cases[0]?.id || null;
  state.selectedAgentId = agents[0]?.id || null;
  renderAll();
  lucide.createIcons();
}

async function refreshCalls() {
  state.calls = await api("/api/calls");
  renderCalls();
}

function showAgentForm(show) {
  if (show) {
    els.agentForm.querySelector("input[name='name']").focus();
  }
}

function agentFormData() {
  return Object.fromEntries(new FormData(els.agentForm).entries());
}

function upsertAgent(agent) {
  const index = state.agents.findIndex((item) => item.id === agent.id);
  if (index === -1) {
    state.agents = [agent, ...state.agents];
  } else {
    state.agents[index] = agent;
  }
  state.selectedAgentId = agent.id;
  renderAgents();
  renderSelectedCase();
}

async function saveAgentDraft() {
  const data = agentFormData();
  const id = data.id;
  const agent = await api(id ? `/api/agents/${encodeURIComponent(id)}` : "/api/agents", {
    method: id ? "PATCH" : "POST",
    body: JSON.stringify(data),
  });
  setFieldValue("id", agent.id);
  upsertAgent(agent);
  showAgentForm(true);
  return agent;
}

function showBuilderOutput(title, html) {
  els.builderOutput.hidden = false;
  els.builderOutput.innerHTML = `<span>${escapeHtml(title)}</span>${html}`;
}

els.cases.addEventListener("click", (event) => {
  const row = event.target.closest("[data-case-id]");
  if (!row) return;
  state.selectedCaseId = row.dataset.caseId;
  renderCases();
  renderSelectedCase();
});

els.agents.addEventListener("click", (event) => {
  const row = event.target.closest("[data-agent-id]");
  if (!row) return;
  state.selectedAgentId = row.dataset.agentId;
  populateAgentForm(selectedAgent());
  renderAgents();
  renderSelectedCase();
});

els.selectedCase.addEventListener("change", (event) => {
  if (event.target.name !== "agent_id") return;
  state.selectedAgentId = event.target.value;
  renderAgents();
  renderSelectedCase();
});

els.selectedCase.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  const button = form.querySelector("button[type='submit']");
  button.disabled = true;
  button.innerHTML = '<i data-lucide="loader-2"></i> Queueing';
  lucide.createIcons();

  try {
    const formData = new FormData(form);
    const call = await api("/api/calls", {
      method: "POST",
      body: JSON.stringify({
        case_id: state.selectedCaseId,
        agent_id: formData.get("agent_id"),
        operator_name: formData.get("operator_name"),
      }),
    });
    state.calls = [call, ...state.calls];
    renderCalls();
  } catch (error) {
    alert(error.message);
  } finally {
    renderSelectedCase();
  }
});

els.selectedCase.addEventListener("click", async (event) => {
  if (!event.target.closest("#copyPrompt")) return;
  const item = state.cases.find((entry) => entry.id === state.selectedCaseId);
  const agent = selectedAgent();
  if (!item || !agent) return;
  await navigator.clipboard.writeText(
    `${agent.name} for ${item.id}: ${agent.goal} Case step: ${item.next_step} MaLo-ID ${item.market_location_id}, meter ${item.meter_number}.`
  );
});

els.newAgent.addEventListener("click", () => {
  state.selectedAgentId = null;
  populateAgentForm(null);
  switchScreen("agents");
  showAgentForm(true);
  renderAgents();
  renderSelectedCase();
});
els.cancelAgent.addEventListener("click", () => populateAgentForm(selectedAgent()));
els.refreshCalls.addEventListener("click", refreshCalls);
els.topRefreshCalls.addEventListener("click", refreshCalls);
els.sidebarToggle.addEventListener("click", () => {
  setSidebar(!document.body.classList.contains("sidebar-open"));
});

els.screenLinks.forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    switchScreen(link.dataset.screenLink);
    if (window.matchMedia("(max-width: 760px)").matches) {
      setSidebar(false);
    }
  });
});

els.agentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const agent = await saveAgentDraft();
    showBuilderOutput("Draft saved", `<p>${escapeHtml(agent.name)} is ready to test or deploy.</p>`);
  } catch (error) {
    alert(error.message);
  }
});

els.testAgent.addEventListener("click", async () => {
  try {
    const agent = await saveAgentDraft();
    const result = await api(`/api/agents/${encodeURIComponent(agent.id)}/test`, {
      method: "POST",
      body: JSON.stringify({ case_id: state.selectedCaseId }),
    });
    upsertAgent(result.agent);
    const transcript = result.mock_transcript
      .map((line) => `<p><strong>${escapeHtml(line.speaker)}:</strong> ${escapeHtml(line.text)}</p>`)
      .join("");
    showBuilderOutput(
      "Test conversation",
      `<p><strong>First message:</strong> ${escapeHtml(result.first_message)}</p><div class="mock-transcript">${transcript}</div>`
    );
  } catch (error) {
    alert(error.message);
  }
});

els.deployAgent.addEventListener("click", async () => {
  try {
    const agent = await saveAgentDraft();
    const result = await api(`/api/agents/${encodeURIComponent(agent.id)}/deploy`, {
      method: "POST",
      body: JSON.stringify({}),
    });
    upsertAgent(result.agent);
    if (result.status === "deployed") {
      showBuilderOutput("Deployed", `<p>ElevenLabs agent id: <strong>${escapeHtml(result.agent.elevenlabs_agent_id)}</strong></p>`);
    } else {
      showBuilderOutput("Deploy preview", `<p>${escapeHtml(result.message || "Deployment was prepared but not sent.")}</p>`);
    }
  } catch (error) {
    alert(error.message);
  }
});

loadInitialData().catch((error) => {
  document.body.innerHTML = `<main class="shell"><p>${escapeHtml(error.message)}</p></main>`;
});

const savedSidebarState = localStorage.getItem("nomos-sidebar-open");
if (savedSidebarState === "false" || (!savedSidebarState && window.matchMedia("(max-width: 760px)").matches)) {
  setSidebar(false);
}

switchScreen(localStorage.getItem("nomos-active-screen") || "cases");
