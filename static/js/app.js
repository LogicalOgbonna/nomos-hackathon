const state = {
  cases: [],
  calls: [],
  selectedCaseId: null,
  config: null,
};

const els = {
  cases: document.querySelector("#cases"),
  calls: document.querySelector("#calls"),
  selectedCase: document.querySelector("#selectedCase"),
  configStatus: document.querySelector("#configStatus"),
  refreshCalls: document.querySelector("#refreshCalls"),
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

function renderSelectedCase() {
  const item = state.cases.find((entry) => entry.id === state.selectedCaseId);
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
          <label for="operatorName">DSO contact</label>
          <input id="operatorName" name="operator_name" placeholder="Optional clerk name" autocomplete="off" />
        </div>
        <div class="field">
          <label for="callGoal">Agent instruction</label>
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
          <p>${escapeHtml(call.dso_name)} · ${escapeHtml(call.to_number)}</p>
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
  renderSelectedCase();
  renderCalls();
}

async function loadInitialData() {
  const [config, cases, calls] = await Promise.all([
    api("/api/config"),
    api("/api/cases"),
    api("/api/calls"),
  ]);
  state.config = config;
  state.cases = cases;
  state.calls = calls;
  state.selectedCaseId = cases[0]?.id || null;
  renderAll();
  lucide.createIcons();
}

async function refreshCalls() {
  state.calls = await api("/api/calls");
  renderCalls();
}

els.cases.addEventListener("click", (event) => {
  const row = event.target.closest("[data-case-id]");
  if (!row) return;
  state.selectedCaseId = row.dataset.caseId;
  renderCases();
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
    const operatorName = new FormData(form).get("operator_name");
    const call = await api("/api/calls", {
      method: "POST",
      body: JSON.stringify({
        case_id: state.selectedCaseId,
        operator_name: operatorName,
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
  if (!item) return;
  await navigator.clipboard.writeText(
    `Nomos AI call for ${item.id}: ${item.next_step} MaLo-ID ${item.market_location_id}, meter ${item.meter_number}.`
  );
});

els.refreshCalls.addEventListener("click", refreshCalls);

loadInitialData().catch((error) => {
  document.body.innerHTML = `<main class="shell"><p>${escapeHtml(error.message)}</p></main>`;
});
