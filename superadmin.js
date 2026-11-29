const SA_TOKEN_KEY = "rf_superadmin_token";
let saToken = localStorage.getItem(SA_TOKEN_KEY) || "";
let allComplexes = [];
let allCodes = [];

const saAuthSection = document.getElementById("saAuthSection");
const saDashboard = document.getElementById("saDashboard");
const saLogoutBtn = document.getElementById("saLogoutBtn");
const saLoginForm = document.getElementById("saLoginForm");
const saLoginError = document.getElementById("saLoginError");
const saRefreshBtn = document.getElementById("saRefreshBtn");

const kpiComplexes = document.getElementById("kpiComplexes");
const kpiPaidSubs = document.getElementById("kpiPaidSubs");
const kpiRevenue = document.getElementById("kpiRevenue");
const kpiExpiring = document.getElementById("kpiExpiring");

const filterSubStatus = document.getElementById("filterSubStatus");
const subsTableBody = document.getElementById("subsTableBody");
const complexesTableBody = document.getElementById("complexesTableBody");
const manualCodeForm = document.getElementById("manualCodeForm");
const manualCodeResult = document.getElementById("manualCodeResult");

function showSaLogin() {
  saToken = "";
  localStorage.removeItem(SA_TOKEN_KEY);
  saAuthSection.classList.remove("hidden");
  saDashboard.classList.add("hidden");
  saLogoutBtn.classList.add("hidden");
}

function showSaDashboard() {
  saAuthSection.classList.add("hidden");
  saDashboard.classList.remove("hidden");
  saLogoutBtn.classList.remove("hidden");
}

async function saFetch(url, options = {}) {
  const headers = {
    ...(options.headers || {}),
    Authorization: `Bearer ${saToken}`
  };
  const res = await fetch(url, { ...options, headers });
  if (res.status === 401) {
    showSaLogin();
    throw new Error("No autorizado");
  }
  return res;
}

function getExpirationInfo(codeRow) {
  const created = new Date(codeRow.created_at);
  const days = codeRow.billing_cycle === "annual" ? 365 : 30;
  const expires = new Date(created);
  expires.setDate(expires.getDate() + days);

  const diffDays = Math.ceil((expires - new Date()) / (1000 * 60 * 60 * 24));
  const dateStr = expires.toLocaleDateString("es-AR");
  return { dateStr, diffDays };
}

async function loadOverview() {
  if (!saToken) {
    showSaLogin();
    return;
  }
  try {
    const res = await saFetch("/api/superadmin/overview");
    const data = await res.json();
    allComplexes = data.complexes || [];
    allCodes = data.codes || [];
    showSaDashboard();
    renderOverview();
  } catch (err) {
    console.error(err);
  }
}

function renderOverview() {
  const paidOrUsed = allCodes.filter((c) => c.status === "paid" || c.status === "used");
  const totalRev = paidOrUsed.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  const expiringSoon = paidOrUsed.filter((c) => {
    const { diffDays } = getExpirationInfo(c);
    return diffDays >= 0 && diffDays <= 7;
  }).length;

  kpiComplexes.textContent = allComplexes.length;
  kpiPaidSubs.textContent = paidOrUsed.length;
  kpiRevenue.textContent = formatARS(totalRev);
  kpiExpiring.textContent = expiringSoon;

  renderSubsTable();
  renderComplexesTable();
}

function renderSubsTable() {
  const filter = filterSubStatus.value;
  const rows = allCodes.filter((c) => filter === "all" || c.status === filter);
  subsTableBody.innerHTML = "";

  if (rows.length === 0) {
    subsTableBody.innerHTML = `
      <tr><td colspan="7" style="text-align:center; padding: 20px; color: var(--ink-soft);">
        Todavía no hay suscripciones en esta categoría.
      </td></tr>`;
    return;
  }

  rows.forEach((c) => {
    const { dateStr, diffDays } = getExpirationInfo(c);
    const planLabel = c.billing_cycle === "annual" ? "Anual (12m)" : "Mensual (1m)";
    let badgeHtml = `<span class="badge badge-manual">Pendiente</span>`;
    if (c.status === "paid") badgeHtml = `<span class="badge badge-paid">Pago sin usar</span>`;
    if (c.status === "used") badgeHtml = `<span class="badge badge-paid">Activo</span>`;

    const daysLabel =
      diffDays < 0 ? `Vencido` : `${dateStr} (${diffDays}d)`;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><code class="share-code">${c.code}</code></td>
      <td></td>
      <td>${planLabel}</td>
      <td><strong>${formatARS(c.amount)}</strong></td>
      <td>${badgeHtml}</td>
      <td>${daysLabel}</td>
      <td>
        ${
          c.status !== "used"
            ? `<button type="button" class="btn-release" data-del-code="${c.id}">Borrar</button>`
            : `<span style="color: var(--ink-faint); font-size: 0.75rem;">En uso</span>`
        }
      </td>
    `;
    tr.children[1].textContent = c.email;
    subsTableBody.appendChild(tr);
  });
}

function renderComplexesTable() {
  complexesTableBody.innerHTML = "";
  if (allComplexes.length === 0) {
    complexesTableBody.innerHTML = `
      <tr><td colspan="6" style="text-align:center; padding: 20px;">No hay complejos registrados.</td></tr>`;
    return;
  }

  allComplexes.forEach((cx) => {
    const mpBadge = cx.mpConnected
      ? `<span class="badge badge-paid">Conectado</span>`
      : `<span class="badge badge-manual">Sin conectar</span>`;
    const dateStr = new Date(cx.created_at).toLocaleDateString("es-AR");

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>
        <div class="client-cell">
          <strong></strong>
          <a href="index.html?slug=${encodeURIComponent(cx.slug)}" target="_blank" class="client-phone">
            /?slug=${cx.slug} ↗
          </a>
        </div>
      </td>
      <td></td>
      <td>${mpBadge}</td>
      <td>${cx.resourcesCount}</td>
      <td>${cx.bookingsCount}</td>
      <td>${dateStr}</td>
    `;
    tr.querySelector(".client-cell strong").textContent = cx.business_name;
    tr.children[1].textContent = cx.owner_email;
    complexesTableBody.appendChild(tr);
  });
}

saLoginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  saLoginError.classList.add("hidden");
  const password = document.getElementById("saPassword").value;

  const res = await fetch("/api/superadmin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password })
  });
  const data = await res.json();
  if (!res.ok) {
    saLoginError.textContent = data.error || "Clave incorrecta";
    saLoginError.classList.remove("hidden");
    return;
  }
  saToken = data.token;
  localStorage.setItem(SA_TOKEN_KEY, saToken);
  saLoginForm.reset();
  await loadOverview();
});

saLogoutBtn.addEventListener("click", showSaLogin);
saRefreshBtn.addEventListener("click", loadOverview);
filterSubStatus.addEventListener("change", renderSubsTable);

manualCodeForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("newCodeEmail").value.trim();
  const billingCycle = document.getElementById("newCodeCycle").value;
  const amount = Number(document.getElementById("newCodeAmount").value);

  const res = await saFetch("/api/superadmin/codes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, billingCycle, amount })
  });
  const data = await res.json();
  if (res.ok) {
    manualCodeForm.reset();
    document.getElementById("newCodeAmount").value = "40000";
    manualCodeResult.textContent = `✓ Código creado: ${data.code}`;
    manualCodeResult.classList.remove("hidden");
    await loadOverview();
  }
});

subsTableBody.addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-del-code]");
  if (!btn) return;
  await saFetch(`/api/superadmin/codes/${encodeURIComponent(btn.dataset.delCode)}`, {
    method: "DELETE"
  });
  await loadOverview();
});

loadOverview();
