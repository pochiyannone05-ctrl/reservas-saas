const TOKEN_KEY = "rf_owner_token";
const urlParams = new URLSearchParams(window.location.search);

let authToken = localStorage.getItem(TOKEN_KEY) || "";
let complex = null;
let resources = [];
let extras = [];
let bookings = [];
let closures = [];
let selectedBlockTimes = [];
let knownPaidBookingIds = null;

const authSection = document.getElementById("authSection");
const adminDashboard = document.getElementById("adminDashboard");
const publicPageLink = document.getElementById("publicPageLink");
const notifWrapper = document.getElementById("notifWrapper");
const notifBellBtn = document.getElementById("notifBellBtn");
const notifBadge = document.getElementById("notifBadge");
const notifDropdown = document.getElementById("notifDropdown");
const notifHistoryList = document.getElementById("notifHistoryList");
const enableNotifBtn = document.getElementById("enableNotifBtn");
const clearNotifBtn = document.getElementById("clearNotifBtn");
const wizEnableNotifBtn = document.getElementById("wizEnableNotifBtn");
const wizNotifStatusText = document.getElementById("wizNotifStatusText");
const toastContainer = document.getElementById("toastContainer");
const logoutBtn = document.getElementById("logoutBtn");
const tabLogin = document.getElementById("tabLogin");
const tabRegister = document.getElementById("tabRegister");
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const loginError = document.getElementById("loginError");
const registerError = document.getElementById("registerError");

const adminBusinessName = document.getElementById("adminBusinessName");
const publicSlugUrl = document.getElementById("publicSlugUrl");
const copyPublicUrlBtn = document.getElementById("copyPublicUrlBtn");
const openWizardBtn = document.getElementById("openWizardBtn");
const wizardModal = document.getElementById("wizardModal");
const closeWizardBtn = document.getElementById("closeWizardBtn");
const wizardStepBadge = document.getElementById("wizardStepBadge");
const wizardProgressBar = document.getElementById("wizardProgressBar");
const wizBusinessName = document.getElementById("wizBusinessName");
const wizAddress = document.getElementById("wizAddress");
const wizSubtitle = document.getElementById("wizSubtitle");
const wizWhatsapp = document.getElementById("wizWhatsapp");
const wizOpenHour = document.getElementById("wizOpenHour");
const wizCloseHour = document.getElementById("wizCloseHour");
const wizSlotDuration = document.getElementById("wizSlotDuration");
const wizNightStartHour = document.getElementById("wizNightStartHour");
const wizDepositPercent = document.getElementById("wizDepositPercent");
const wizCancellationPolicy = document.getElementById("wizCancellationPolicy");
const wizOpenDays = document.getElementById("wizOpenDays");
const wizResourcesList = document.getElementById("wizResourcesList");
const wizAddResBtn = document.getElementById("wizAddResBtn");
const wizResName = document.getElementById("wizResName");
const wizResDesc = document.getElementById("wizResDesc");
const wizResPrice = document.getElementById("wizResPrice");
const wizResNightPrice = document.getElementById("wizResNightPrice");
const wizAddExtraBtn = document.getElementById("wizAddExtraBtn");
const wizExtraResource = document.getElementById("wizExtraResource");
const wizExtraName = document.getElementById("wizExtraName");
const wizExtraPrice = document.getElementById("wizExtraPrice");
const wizMpStatusText = document.getElementById("wizMpStatusText");
const wizConnectMpBtn = document.getElementById("wizConnectMpBtn");
const wizPublicUrl = document.getElementById("wizPublicUrl");
const wizCopyBtn = document.getElementById("wizCopyBtn");
const wizPreviewLink = document.getElementById("wizPreviewLink");
let currentWizardStep = 1;
const connectMpBtn = document.getElementById("connectMpBtn");
const disconnectMpBtn = document.getElementById("disconnectMpBtn");
const mpBtnText = document.getElementById("mpBtnText");
const scheduleGridContainer = document.getElementById("scheduleGridContainer");
const tableBody = document.getElementById("bookingsTableBody");
const filterDate = document.getElementById("filterDate");
const filterResource = document.getElementById("filterResource");
const blockResource = document.getElementById("blockResource");
const blockTimesGrid = document.getElementById("blockTimesGrid");
const blockWeeks = document.getElementById("blockWeeks");
const blockNote = document.getElementById("blockNote");
const blockFeedbackMsg = document.getElementById("blockFeedbackMsg");
const manualBlockForm = document.getElementById("manualBlockForm");

const kpiTotalBookings = document.getElementById("kpiTotalBookings");
const kpiDeposits = document.getElementById("kpiDeposits");
const kpiRemaining = document.getElementById("kpiRemaining");
const kpiManual = document.getElementById("kpiManual");

const settingsForm = document.getElementById("settingsForm");
const cfgBusinessName = document.getElementById("cfgBusinessName");
const cfgAddress = document.getElementById("cfgAddress");
const cfgSubtitle = document.getElementById("cfgSubtitle");
const cfgOpenHour = document.getElementById("cfgOpenHour");
const cfgCloseHour = document.getElementById("cfgCloseHour");
const cfgOpenDays = document.getElementById("cfgOpenDays");
const cfgSlotDuration = document.getElementById("cfgSlotDuration");
const cfgNightStartHour = document.getElementById("cfgNightStartHour");
const cfgDepositPercent = document.getElementById("cfgDepositPercent");
const cfgWhatsapp = document.getElementById("cfgWhatsapp");
const cfgCancellationPolicy = document.getElementById("cfgCancellationPolicy");
const settingsSavedMsg = document.getElementById("settingsSavedMsg");

const resourcesManager = document.getElementById("resourcesManager");
const addResourceForm = document.getElementById("addResourceForm");

const extrasManager = document.getElementById("extrasManager");
const addExtraForm = document.getElementById("addExtraForm");
const newExtraResource = document.getElementById("newExtraResource");

const closureForm = document.getElementById("closureForm");
const closureResource = document.getElementById("closureResource");
const closureReason = document.getElementById("closureReason");
const closuresList = document.getElementById("closuresList");

const exportDayBtn = document.getElementById("exportDayBtn");
const exportMonthBtn = document.getElementById("exportMonthBtn");

filterDate.value = getTodayKey();

function showAuthScreen() {
  authToken = "";
  knownPaidBookingIds = null;
  localStorage.removeItem(TOKEN_KEY);
  authSection.classList.remove("hidden");
  adminDashboard.classList.add("hidden");
  logoutBtn.classList.add("hidden");
  if (notifWrapper) notifWrapper.classList.add("hidden");
  if (notifDropdown) notifDropdown.classList.add("hidden");
}

function showDashboard() {
  authSection.classList.add("hidden");
  adminDashboard.classList.remove("hidden");
  logoutBtn.classList.remove("hidden");
  if (notifWrapper) notifWrapper.classList.remove("hidden");
  const adminDemoBanner = document.getElementById("adminDemoBanner");
  if (adminDemoBanner) {
    adminDemoBanner.classList.toggle("hidden", complex?.slug !== "demo-club");
  }
  const subscriptionSection = document.getElementById("subscriptionSection");
  if (subscriptionSection) {
    subscriptionSection.classList.toggle(
      "hidden",
      !complex || complex.slug === "demo-club" || !complex.hasActiveSubscription
    );
  }
  updateNotifButtonState();
}

function updateNotifButtonState() {
  const supported = "Notification" in window;
  const perm = supported ? Notification.permission : "unsupported";

  if (enableNotifBtn) {
    if (!supported || perm === "denied" || perm === "granted") {
      enableNotifBtn.classList.add("hidden");
    } else {
      enableNotifBtn.textContent = "Activar alertas";
      enableNotifBtn.classList.remove("hidden");
    }
  }

  if (wizEnableNotifBtn && wizNotifStatusText) {
    if (!supported) {
      wizNotifStatusText.textContent = "Este navegador no soporta alertas del sistema, pero igual vas a verlas en la campana del panel.";
      wizEnableNotifBtn.classList.add("hidden");
    } else if (perm === "granted") {
      wizNotifStatusText.textContent = "✅ Alertas activadas. Vas a recibir un aviso cada vez que señen un turno.";
      wizEnableNotifBtn.textContent = "Alertas activadas ✓";
      wizEnableNotifBtn.disabled = true;
      wizEnableNotifBtn.classList.remove("hidden");
    } else if (perm === "denied") {
      wizNotifStatusText.textContent = "⚠️ Las alertas están bloqueadas en tu navegador (podés habilitarlas desde el candado de la barra de dirección).";
      wizEnableNotifBtn.classList.add("hidden");
    } else {
      wizNotifStatusText.textContent = "🔔 Activá las alertas para enterarte al instante cuando señen un turno.";
      wizEnableNotifBtn.textContent = "🔔 Activar alertas de señas";
      wizEnableNotifBtn.disabled = false;
      wizEnableNotifBtn.classList.remove("hidden");
    }
  }
}

async function requestBrowserNotifications() {
  if (!("Notification" in window)) return;
  const perm = await Notification.requestPermission();
  updateNotifButtonState();
  if (perm === "granted") {
    showBookingToast("🔔 Alertas activadas", "Vas a recibir un aviso cada vez que señen un turno.");
    playBookingChime();
  }
}

function getSeenNotifStorageKey() {
  return complex?.id ? `rf_seen_notifs_${complex.id}` : "rf_seen_notifs";
}

function getSeenNotifKeys() {
  try {
    const raw = localStorage.getItem(getSeenNotifStorageKey());
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function saveSeenNotifKeys(keysSet) {
  try {
    const arr = Array.from(keysSet).slice(-100);
    localStorage.setItem(getSeenNotifStorageKey(), JSON.stringify(arr));
  } catch {
    // Ignorar error de almacenamiento
  }
}

function getDismissedNotifStorageKey() {
  return complex?.id ? `rf_dismissed_notifs_${complex.id}` : "rf_dismissed_notifs";
}

function getDismissedNotifKeys() {
  try {
    const raw = localStorage.getItem(getDismissedNotifStorageKey());
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function saveDismissedNotifKeys(keysSet) {
  try {
    const arr = Array.from(keysSet).slice(-200);
    localStorage.setItem(getDismissedNotifStorageKey(), JSON.stringify(arr));
  } catch {
    // Ignorar error de almacenamiento
  }
}

function getGroupedPaidHistory(latestBookings) {
  const paidRows = (latestBookings || []).filter((b) => b.status === "paid");
  const dismissedKeys = getDismissedNotifKeys();
  const groups = new Map();
  paidRows.forEach((b) => {
    const key = String(b.mp_preference_id || b.id);
    if (dismissedKeys.has(key)) return;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(b);
  });

  return Array.from(groups.entries())
    .map(([key, rows]) => {
      const first = rows[0];
      const resObj = getResourceObj(first.resource_id);
      const resName = resObj ? resObj.name : "Espacio";
      const times = rows.map((r) => r.time_slot).sort().join(", ");
      const deposit = rows.reduce((acc, r) => acc + Number(r.deposit_amount || 0), 0);
      const createdAt = first.created_at || "";
      return {
        key,
        clientName: first.client_name || "Cliente",
        resName,
        dateKey: first.date_key || "",
        times,
        deposit,
        createdAt,
        sortTs: createdAt ? new Date(createdAt).getTime() : 0
      };
    })
    .sort((a, b) => b.sortTs - a.sortTs)
    .slice(0, 25);
}

function formatNotifTimestamp(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function renderNotificationHistory(markAllSeen = false) {
  if (!notifHistoryList || !notifBadge) return;
  const items = getGroupedPaidHistory(bookings);
  const seenKeys = getSeenNotifKeys();

  if (markAllSeen) {
    items.forEach((item) => seenKeys.add(item.key));
    saveSeenNotifKeys(seenKeys);
  }

  const unreadCount = items.filter((item) => !seenKeys.has(item.key)).length;
  if (unreadCount > 0) {
    notifBadge.textContent = unreadCount > 9 ? "9+" : String(unreadCount);
    notifBadge.classList.remove("hidden");
  } else {
    notifBadge.classList.add("hidden");
  }

  notifHistoryList.innerHTML = "";
  if (clearNotifBtn) {
    clearNotifBtn.classList.toggle("hidden", items.length === 0);
  }
  if (items.length === 0) {
    const empty = document.createElement("p");
    empty.className = "notif-empty";
    empty.textContent = "Todavía no hay señas en el historial.";
    notifHistoryList.appendChild(empty);
    return;
  }

  items.forEach((item) => {
    const row = document.createElement("div");
    row.className = `notif-item${seenKeys.has(item.key) ? "" : " unread"}`;

    const top = document.createElement("div");
    top.className = "notif-item-top";
    const strong = document.createElement("strong");
    strong.textContent = `💰 ${item.clientName}`;

    const meta = document.createElement("div");
    meta.className = "notif-item-meta";
    const timeEl = document.createElement("span");
    timeEl.className = "notif-item-time";
    timeEl.textContent = formatNotifTimestamp(item.createdAt);
    const dismissBtn = document.createElement("button");
    dismissBtn.type = "button";
    dismissBtn.className = "notif-item-dismiss";
    dismissBtn.setAttribute("aria-label", "Quitar del historial");
    dismissBtn.textContent = "✕";
    dismissBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const dismissed = getDismissedNotifKeys();
      dismissed.add(item.key);
      saveDismissedNotifKeys(dismissed);
      renderNotificationHistory();
    });
    meta.appendChild(timeEl);
    meta.appendChild(dismissBtn);

    top.appendChild(strong);
    top.appendChild(meta);

    const p = document.createElement("p");
    p.textContent = `${item.resName} · ${item.dateKey} (${item.times})${
      item.deposit > 0 ? ` · Seña $${item.deposit.toLocaleString("es-AR")}` : ""
    }`;

    row.appendChild(top);
    row.appendChild(p);
    notifHistoryList.appendChild(row);
  });
}

if (clearNotifBtn) {
  clearNotifBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const items = getGroupedPaidHistory(bookings);
    const dismissed = getDismissedNotifKeys();
    const seen = getSeenNotifKeys();
    items.forEach((item) => {
      dismissed.add(item.key);
      seen.add(item.key);
    });
    saveDismissedNotifKeys(dismissed);
    saveSeenNotifKeys(seen);
    renderNotificationHistory();
  });
}

if (notifBellBtn && notifDropdown) {
  notifBellBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpening = notifDropdown.classList.contains("hidden");
    notifDropdown.classList.toggle("hidden");
    if (isOpening) {
      renderNotificationHistory(true);
    }
  });

  document.addEventListener("click", (e) => {
    if (notifWrapper && !notifWrapper.contains(e.target)) {
      notifDropdown.classList.add("hidden");
    }
  });
}

function playBookingChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.12);
      gain.gain.setValueAtTime(0.12, now + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 0.26);
    });
  } catch {
    // Ignorar si el navegador bloquea audio antes de interacción
  }
}

function showBookingToast(title, detail) {
  if (!toastContainer) return;
  const card = document.createElement("div");
  card.className = "toast-card";

  const body = document.createElement("div");
  body.className = "toast-body";
  const strong = document.createElement("strong");
  strong.textContent = title;
  const p = document.createElement("p");
  p.textContent = detail;
  body.appendChild(strong);
  body.appendChild(p);

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "toast-close";
  closeBtn.setAttribute("aria-label", "Cerrar");
  closeBtn.textContent = "✕";

  const remove = () => card.remove();
  closeBtn.addEventListener("click", remove);

  card.appendChild(body);
  card.appendChild(closeBtn);
  toastContainer.appendChild(card);
  setTimeout(remove, 12000);
}

function getNotifiedStorageKey() {
  return complex?.id ? `rf_notified_bookings_${complex.id}` : "rf_notified_bookings";
}

function getPersistedNotifiedKeys() {
  try {
    const raw = localStorage.getItem(getNotifiedStorageKey());
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function savePersistedNotifiedKeys(keysSet) {
  try {
    localStorage.setItem(getNotifiedStorageKey(), JSON.stringify(Array.from(keysSet).slice(-200)));
  } catch {
    // Ignorar error de almacenamiento
  }
}

function getBookingNotifKey(b) {
  return String(b.mp_preference_id || `${b.date_key}_${b.time_slot}_${b.client_name || ""}`);
}

function notifyNewPaidBookings(latestBookings) {
  const paidRows = (latestBookings || []).filter((b) => b.status === "paid");
  const persistedKeys = getPersistedNotifiedKeys();

  if (knownPaidBookingIds === null) {
    knownPaidBookingIds = new Set(paidRows.map((b) => b.id));
    paidRows.forEach((b) => persistedKeys.add(getBookingNotifKey(b)));
    savePersistedNotifiedKeys(persistedKeys);
    return;
  }

  const newlyPaid = paidRows.filter((b) => {
    if (complex?.slug === "demo-club" && b.mp_payment_id !== "demo_simulado") {
      return false;
    }
    return !knownPaidBookingIds.has(b.id) && !persistedKeys.has(getBookingNotifKey(b));
  });

  // Siempre registrar todos los IDs actuales para no volver a evaluarlos en el próximo poll
  paidRows.forEach((b) => {
    knownPaidBookingIds.add(b.id);
    persistedKeys.add(getBookingNotifKey(b));
  });
  savePersistedNotifiedKeys(persistedKeys);

  if (newlyPaid.length === 0) return;

  // Agrupar por reserva (si reservó varios horarios juntos comparten mp_preference_id)
  const groups = new Map();
  newlyPaid.forEach((b) => {
    const key = getBookingNotifKey(b);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(b);
  });

  let playedSound = false;
  groups.forEach((rows) => {
    const first = rows[0];
    const resObj = getResourceObj(first.resource_id);
    const resName = resObj ? resObj.name : "Espacio";
    const times = rows.map((r) => r.time_slot).sort().join(", ");
    const deposit = rows.reduce((acc, r) => acc + Number(r.deposit_amount || 0), 0);
    const title = "💰 Nueva seña recibida";
    const detail = `${first.client_name || "Cliente"} · ${resName} · ${first.date_key} (${times})${deposit > 0 ? ` · Seña $${deposit.toLocaleString("es-AR")}` : ""}`;

    showBookingToast(title, detail);
    if (!playedSound) {
      playBookingChime();
      playedSound = true;
    }

    if ("Notification" in window && Notification.permission === "granted") {
      try {
        new Notification(title, { body: detail, icon: "logo.svg" });
      } catch {
        // Ignorar si no está disponible
      }
    }
  });
}

if (enableNotifBtn) {
  enableNotifBtn.addEventListener("click", requestBrowserNotifications);
}

if (wizEnableNotifBtn) {
  wizEnableNotifBtn.addEventListener("click", requestBrowserNotifications);
}

async function apiFetch(url, options = {}) {
  const headers = {
    ...(options.headers || {}),
    Authorization: `Bearer ${authToken}`
  };
  const res = await fetch(url, { ...options, headers });
  if (res.status === 401 || res.status === 403) {
    const errData = await res.json().catch(() => ({}));
    showAuthScreen();
    if (res.status === 403 && loginError) {
      loginError.textContent = errData.error || "Tu suscripción está pausada.";
      loginError.classList.remove("hidden");
    }
    throw new Error(errData.error || "No autorizado");
  }
  return res;
}

function getSettingsAdapter() {
  return {
    openHour: complex?.open_hour ?? 9,
    closeHour: complex?.close_hour ?? 23,
    slotDuration: complex?.slot_duration ?? 60,
    nightStartHour: complex?.night_start_hour ?? "",
    depositPercent: complex?.deposit_percent ?? 30
  };
}

function getResourceObj(id) {
  const res = resources.find((r) => r.id === id);
  if (!res) return null;
  return { ...res, nightPrice: res.night_price };
}

async function fetchAdminData(isBackground = false) {
  if (!authToken) {
    showAuthScreen();
    return;
  }
  try {
    const res = await apiFetch("/api/admin/me");
    if (!res.ok) throw new Error("Error cargando panel");
    const data = await res.json();

    complex = data.complex;
    resources = data.resources;
    extras = data.extras;
    bookings = data.bookings;
    closures = data.closures;

    if (isBackground) {
      notifyNewPaidBookings(bookings);
    } else {
      knownPaidBookingIds = new Set(
        (bookings || []).filter((b) => b.status === "paid").map((b) => b.id)
      );
    }

    showDashboard();
    renderNotificationHistory(notifDropdown && !notifDropdown.classList.contains("hidden"));
    if (isBackground) {
      renderMpButton();
      renderScheduleGrid();
      renderClosuresList();
      renderKPIs();
      renderTable();
    } else {
      renderAll();
      maybeAutoOpenWizard();
    }
  } catch (err) {
    console.error(err);
  }
}

function populateHourSelects() {
  cfgOpenHour.innerHTML = "";
  cfgCloseHour.innerHTML = "";
  wizOpenHour.innerHTML = "";
  wizCloseHour.innerHTML = "";
  cfgNightStartHour.innerHTML = `<option value="">Sin tarifa nocturna</option>`;
  wizNightStartHour.innerHTML = `<option value="">Sin tarifa nocturna</option>`;

  for (let h = 0; h <= 23; h++) {
    const opt = document.createElement("option");
    opt.value = h;
    opt.textContent = formatHour(h);
    cfgOpenHour.appendChild(opt);
    wizOpenHour.appendChild(opt.cloneNode(true));
  }

  for (let h = 1; h <= 24; h++) {
    const opt = document.createElement("option");
    opt.value = h;
    opt.textContent = h === 24 ? "24:00 (Medianoche)" : formatHour(h);
    cfgCloseHour.appendChild(opt);
    wizCloseHour.appendChild(opt.cloneNode(true));
  }

  for (let h = 16; h <= 22; h++) {
    const opt = document.createElement("option");
    opt.value = h;
    opt.textContent = `Desde ${formatHour(h)}`;
    cfgNightStartHour.appendChild(opt);
    wizNightStartHour.appendChild(opt.cloneNode(true));
  }
}

function renderMpButton() {
  if (complex?.mpConnected) {
    mpBtnText.textContent = "Mercado Pago conectado ✓";
    connectMpBtn.classList.add("connected");
    disconnectMpBtn.classList.remove("hidden");
  } else {
    mpBtnText.textContent = "Conectar mi Mercado Pago";
    connectMpBtn.classList.remove("connected");
    disconnectMpBtn.classList.add("hidden");
  }
}

function renderSettingsForm() {
  if (!complex) return;
  adminBusinessName.textContent = complex.business_name;
  const publicUrl = `${window.location.origin}/${encodeURIComponent(complex.slug)}`;
  publicSlugUrl.textContent = publicUrl;
  publicPageLink.href = `/${encodeURIComponent(complex.slug)}`;

  cfgBusinessName.value = complex.business_name;
  cfgAddress.value = complex.address;
  cfgSubtitle.value = complex.subtitle || "";
  cfgOpenHour.value = String(complex.open_hour);
  cfgCloseHour.value = String(complex.close_hour);
  const openDays = Array.isArray(complex.open_days) ? complex.open_days.map(Number) : [0, 1, 2, 3, 4, 5, 6];
  cfgOpenDays.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
    cb.checked = openDays.includes(Number(cb.value));
  });
  cfgSlotDuration.value = String(complex.slot_duration || 60);
  cfgNightStartHour.value =
    complex.night_start_hour !== null && complex.night_start_hour !== undefined
      ? String(complex.night_start_hour)
      : "";
  cfgDepositPercent.value = complex.deposit_percent;
  cfgWhatsapp.value = complex.whatsapp || "";
  cfgCancellationPolicy.value = complex.cancellation_policy || "";
}

function renderResourceSelects() {
  const prevFilter = filterResource.value;
  const prevBlock = blockResource.value;
  const prevClosure = closureResource.value;
  const prevNewExtra = newExtraResource.value;
  const prevWizExtra = wizExtraResource.value;

  filterResource.innerHTML = `<option value="all">Todas las canchas</option>`;
  blockResource.innerHTML = "";
  closureResource.innerHTML = `<option value="all">Todo el complejo (día cerrado)</option>`;
  newExtraResource.innerHTML = "";
  wizExtraResource.innerHTML = "";

  resources.forEach((res) => {
    const opt1 = document.createElement("option");
    opt1.value = res.id;
    opt1.textContent = res.name;
    filterResource.appendChild(opt1);

    const opt2 = opt1.cloneNode(true);
    blockResource.appendChild(opt2);

    const opt3 = opt1.cloneNode(true);
    closureResource.appendChild(opt3);

    const opt4 = opt1.cloneNode(true);
    newExtraResource.appendChild(opt4);

    const opt5 = opt1.cloneNode(true);
    wizExtraResource.appendChild(opt5);
  });

  if (prevFilter && (prevFilter === "all" || getResourceObj(prevFilter))) {
    filterResource.value = prevFilter;
  }
  if (prevBlock && getResourceObj(prevBlock)) {
    blockResource.value = prevBlock;
  }
  if (prevClosure && (prevClosure === "all" || getResourceObj(prevClosure))) {
    closureResource.value = prevClosure;
  }
  if (prevNewExtra && getResourceObj(prevNewExtra)) {
    newExtraResource.value = prevNewExtra;
  }
  if (prevWizExtra && getResourceObj(prevWizExtra)) {
    wizExtraResource.value = prevWizExtra;
  }

  const settings = getSettingsAdapter();
  const slots = generateSlots(settings.openHour, settings.closeHour, settings.slotDuration);
  selectedBlockTimes = selectedBlockTimes.filter((t) => slots.includes(t));
  renderBlockTimesGrid();
}

function renderBlockTimesGrid() {
  const settings = getSettingsAdapter();
  const slots = generateSlots(settings.openHour, settings.closeHour, settings.slotDuration);
  blockTimesGrid.innerHTML = "";
  slots.forEach((slot) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "block-time-pill" + (selectedBlockTimes.includes(slot) ? " active" : "");
    btn.textContent = slot;
    btn.dataset.time = slot;
    blockTimesGrid.appendChild(btn);
  });
}

function renderResourcesManager() {
  resourcesManager.innerHTML = "";

  resources.forEach((res) => {
    const row = document.createElement("div");
    row.className = "resource-edit-row";
    row.dataset.id = res.id;
    row.innerHTML = `
      <div class="resource-edit-grid">
        <div class="form-group">
          <label>Nombre</label>
          <input type="text" class="edit-res-name" placeholder="Nombre" />
        </div>
        <div class="form-group">
          <label>Descripción</label>
          <input type="text" class="edit-res-desc" placeholder="Descripción" />
        </div>
        <div class="form-group">
          <label>Precio día ($)</label>
          <input type="number" class="edit-res-price" min="0" step="500" />
        </div>
        <div class="form-group">
          <label>Precio noche ($)</label>
          <input type="number" class="edit-res-night-price" min="0" step="500" placeholder="Opcional" />
        </div>
      </div>
      <div class="resource-edit-actions">
        <button type="button" class="btn-save-res">Guardar</button>
        <button type="button" class="btn-release btn-delete-res">Eliminar</button>
      </div>
    `;
    row.querySelector(".edit-res-name").value = res.name;
    row.querySelector(".edit-res-desc").value = res.description || "";
    row.querySelector(".edit-res-price").value = res.price;
    row.querySelector(".edit-res-night-price").value = res.night_price ?? res.price;
    resourcesManager.appendChild(row);
  });
}

function renderExtrasManager() {
  extrasManager.innerHTML = "";
  if (extras.length === 0) {
    extrasManager.innerHTML = `<p class="sidebar-desc">No hay adicionales cargados.</p>`;
    return;
  }

  extras.forEach((ext) => {
    const resName = ext.resource_id
      ? getResourceObj(ext.resource_id)?.name || "Cancha"
      : "Todas las canchas";
    const item = document.createElement("div");
    item.className = "extra-admin-row";
    item.innerHTML = `
      <div>
        <strong></strong>
        <span>+${formatARS(ext.price)} · ${resName}</span>
      </div>
      <button type="button" class="btn-release" data-extra-id="${ext.id}">Eliminar</button>
    `;
    item.querySelector("strong").textContent = ext.name;
    extrasManager.appendChild(item);
  });
}

function getBookingsForSelectedDate() {
  const selectedDate = filterDate.value || getTodayKey();
  return bookings.filter((b) => b.date_key === selectedDate);
}

function getDayOfWeek(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
}

let selectedGridResourceId = null;

function renderScheduleResourceTabs(isMobile) {
  const tabsEl = document.getElementById("scheduleResourceTabs");
  if (!tabsEl) return;

  if (!isMobile || resources.length <= 1) {
    tabsEl.classList.add("hidden");
    tabsEl.innerHTML = "";
    return;
  }

  if (
    !selectedGridResourceId ||
    (selectedGridResourceId !== "all" && !resources.some((r) => r.id === selectedGridResourceId))
  ) {
    selectedGridResourceId = resources[0].id;
  }

  tabsEl.classList.remove("hidden");
  tabsEl.innerHTML = "";

  resources.forEach((res) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `schedule-tab-btn${selectedGridResourceId === res.id ? " active" : ""}`;
    btn.textContent = res.name;
    btn.addEventListener("click", () => {
      selectedGridResourceId = res.id;
      renderScheduleGrid();
    });
    tabsEl.appendChild(btn);
  });

  const allBtn = document.createElement("button");
  allBtn.type = "button";
  allBtn.className = `schedule-tab-btn${selectedGridResourceId === "all" ? " active" : ""}`;
  allBtn.textContent = "Todas";
  allBtn.addEventListener("click", () => {
    selectedGridResourceId = "all";
    renderScheduleGrid();
  });
  tabsEl.appendChild(allBtn);
}

function renderScheduleGrid() {
  const selectedDate = filterDate.value || getTodayKey();
  const openDays = Array.isArray(complex?.open_days) ? complex.open_days.map(Number) : [0, 1, 2, 3, 4, 5, 6];
  const isWeeklyClosed = !openDays.includes(getDayOfWeek(selectedDate));
  const settings = getSettingsAdapter();
  const slots = generateSlots(settings.openHour, settings.closeHour, settings.slotDuration);
  const dayBookings = getBookingsForSelectedDate();
  const nightStartMin = Number(settings.nightStartHour) * 60;

  const isMobile = window.matchMedia("(max-width: 640px)").matches;
  renderScheduleResourceTabs(isMobile);
  const visibleResources =
    isMobile && resources.length > 1 && selectedGridResourceId && selectedGridResourceId !== "all"
      ? resources.filter((r) => r.id === selectedGridResourceId)
      : resources;

  const tableClass = visibleResources.length === 1 ? "schedule-matrix single-col" : "schedule-matrix";
  let html = `<table class="${tableClass}"><thead><tr><th>Hora</th>`;
  visibleResources.forEach((res) => {
    html += `<th>${res.name}</th>`;
  });
  html += `</tr></thead><tbody>`;

  slots.forEach((slot) => {
    const isNight =
      settings.nightStartHour !== "" &&
      settings.nightStartHour !== null &&
      timeToMinutes(slot) >= nightStartMin;
    html += `<tr><td class="matrix-time">${slot}${isNight ? " 🌙" : ""}</td>`;

    visibleResources.forEach((res) => {
      const booking = dayBookings.find((b) => b.resource_id === res.id && b.time_slot === slot);
      const closure =
        closures.find((c) => c.date_key === selectedDate && !c.resource_id) ||
        closures.find((c) => c.date_key === selectedDate && c.resource_id === res.id);

      if (booking) {
        const cls = booking.status === "paid" ? "cell-paid" : "cell-manual";
        const tag = booking.status === "paid" ? "Seña" : "Fijo/Manual";
        html += `
          <td>
            <div class="matrix-cell ${cls}" title="${booking.client_name}">
              <span class="matrix-client">${booking.client_name}</span>
              <span class="matrix-tag">${tag}</span>
            </div>
          </td>
        `;
      } else if (closure || isWeeklyClosed) {
        const reason = closure ? closure.reason : "Día cerrado (semanal)";
        html += `
          <td>
            <div class="matrix-cell cell-closed" title="${reason}">
              <span class="matrix-client">Cerrado</span>
              <span class="matrix-tag">${reason}</span>
            </div>
          </td>
        `;
      } else {
        const resAdapter = { ...res, nightPrice: res.night_price };
        html += `
          <td>
            <button
              type="button"
              class="matrix-cell cell-free"
              data-res="${res.id}"
              data-time="${slot}"
              title="Clic para bloquear este horario"
            >
              Libre · ${formatARS(getSlotPrice(settings, resAdapter, slot))}
            </button>
          </td>
        `;
      }
    });

    html += `</tr>`;
  });

  html += `</tbody></table>`;
  scheduleGridContainer.innerHTML = html;
}

function renderClosuresList() {
  const selectedDate = filterDate.value || getTodayKey();
  const dayClosures = closures.filter((c) => c.date_key === selectedDate);
  closuresList.innerHTML = "";

  dayClosures.forEach((c) => {
    const resName = !c.resource_id
      ? "Todo el complejo"
      : getResourceObj(c.resource_id)?.name || "Cancha";

    const item = document.createElement("div");
    item.className = "closure-item";
    item.innerHTML = `
      <div>
        <strong></strong>
        <span></span>
      </div>
      <button type="button" class="btn-release" data-closure-id="${c.id}">Reabrir</button>
    `;
    item.querySelector("strong").textContent = resName;
    item.querySelector("span").textContent = c.reason;
    closuresList.appendChild(item);
  });
}

function renderKPIs() {
  const dayBookings = getBookingsForSelectedDate();
  const totalCount = dayBookings.length;
  const totalDeposits = dayBookings.reduce((sum, b) => sum + (b.deposit_amount || 0), 0);
  const totalRemaining = dayBookings.reduce(
    (sum, b) => sum + Math.max(0, (b.total_amount || 0) - (b.deposit_amount || 0)),
    0
  );
  const manualCount = dayBookings.filter((b) => b.status === "manual").length;

  kpiTotalBookings.textContent = totalCount;
  kpiDeposits.textContent = formatARS(totalDeposits);
  kpiRemaining.textContent = formatARS(totalRemaining);
  kpiManual.textContent = manualCount;
}

function renderTable() {
  const filter = filterResource.value;
  const filtered = getBookingsForSelectedDate()
    .filter((b) => filter === "all" || b.resource_id === filter)
    .sort((a, b) => a.time_slot.localeCompare(b.time_slot));

  tableBody.innerHTML = "";

  if (filtered.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align:center; color: var(--text-muted); padding: 24px;">
          No hay reservas cargadas para esta fecha y cancha.
        </td>
      </tr>
    `;
    return;
  }

  filtered.forEach((booking) => {
    const resource = getResourceObj(booking.resource_id);
    const resourceName = resource ? resource.name : "Espacio eliminado";
    const badge =
      booking.status === "paid"
        ? `<span class="badge badge-paid">Seña paga</span>`
        : `<span class="badge badge-manual">Bloqueo manual</span>`;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${booking.time_slot} hs</strong></td>
      <td>${resourceName}</td>
      <td>
        <div class="client-cell">
          <strong></strong>
          <span class="client-phone"></span>
        </div>
      </td>
      <td>${badge}</td>
      <td>${booking.deposit_amount > 0 ? formatARS(booking.deposit_amount) : "—"}</td>
      <td>
        <button type="button" class="btn-release" data-id="${booking.id}">
          Liberar
        </button>
      </td>
    `;
    tr.querySelector(".client-cell strong").textContent = booking.client_name;
    const extrasList = Array.isArray(booking.extras_json) ? booking.extras_json : [];
    const extrasSuffix = extrasList.length > 0 ? ` · Extras: ${extrasList.join(", ")}` : "";
    tr.querySelector(".client-phone").textContent =
      (booking.balance_method
        ? `${booking.client_phone} · Resto: ${booking.balance_method}`
        : booking.client_phone) + extrasSuffix;
    tableBody.appendChild(tr);
  });
}

function setWizardStep(step) {
  currentWizardStep = step;
  wizardStepBadge.textContent = `Paso ${step} de 4`;
  wizardProgressBar.style.width = `${step * 25}%`;

  for (let i = 1; i <= 4; i++) {
    document.getElementById(`wizardPane${i}`).classList.toggle("hidden", i !== step);
  }
}

function populateWizardFields() {
  if (!complex) return;
  wizBusinessName.value = complex.business_name || "";
  wizAddress.value = complex.address || "";
  wizSubtitle.value = complex.subtitle || "";
  wizWhatsapp.value = complex.whatsapp || "";
  wizOpenHour.value = String(complex.open_hour);
  wizCloseHour.value = String(complex.close_hour);
  wizSlotDuration.value = String(complex.slot_duration || 60);
  wizNightStartHour.value =
    complex.night_start_hour !== null && complex.night_start_hour !== undefined
      ? String(complex.night_start_hour)
      : "";
  wizDepositPercent.value = complex.deposit_percent;
  wizCancellationPolicy.value = complex.cancellation_policy || "";

  const openDays = Array.isArray(complex.open_days)
    ? complex.open_days.map(Number)
    : [0, 1, 2, 3, 4, 5, 6];
  wizOpenDays.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
    cb.checked = openDays.includes(Number(cb.value));
  });

  wizResourcesList.innerHTML = "";
  resources.forEach((res) => {
    const resExtras = extras.filter((ex) => ex.resource_id === res.id);
    const item = document.createElement("div");
    item.className = "extra-admin-row";
    item.style.flexDirection = "column";
    item.style.alignItems = "stretch";
    item.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
        <div>
          <strong></strong>
          <span>${formatARS(res.price)} día · ${formatARS(res.night_price ?? res.price)} noche</span>
        </div>
        <button type="button" class="btn-release" data-wiz-del-res="${res.id}">Quitar</button>
      </div>
      ${
        resExtras.length > 0
          ? `<div class="wiz-res-extras">
              ${resExtras
                .map(
                  (ex) =>
                    `<span class="wiz-extra-chip">${ex.name} (+${formatARS(ex.price)}) <button type="button" data-wiz-del-ext="${ex.id}" title="Quitar adicional">×</button></span>`
                )
                .join("")}
            </div>`
          : ""
      }
    `;
    item.querySelector("strong").textContent = res.name;
    wizResourcesList.appendChild(item);
  });

  if (complex.mpConnected) {
    wizMpStatusText.textContent = "✓ Tu cuenta de Mercado Pago ya está conectada.";
    wizConnectMpBtn.classList.add("connected");
    wizConnectMpBtn.querySelector("span:last-child").textContent = "Conectado ✓";
  } else {
    wizMpStatusText.textContent = "Todavía no conectaste tu cuenta.";
    wizConnectMpBtn.classList.remove("connected");
    wizConnectMpBtn.querySelector("span:last-child").textContent = "Conectar mi Mercado Pago";
  }

  const publicUrl = `${window.location.origin}/${encodeURIComponent(complex.slug)}`;
  wizPublicUrl.textContent = publicUrl;
  wizPreviewLink.href = `/${encodeURIComponent(complex.slug)}`;
}

function openWizard(step = 1) {
  populateWizardFields();
  setWizardStep(step);
  wizardModal.classList.remove("hidden");
}

function maybeAutoOpenWizard() {
  if (!complex || complex.slug === "demo-club") return;
  const doneKey = `rf_wizard_done_${complex.id}`;
  if (urlParams.get("mp") === "conectado" && localStorage.getItem(doneKey) !== "1") {
    openWizard(4);
    return;
  }
  if (localStorage.getItem(doneKey) !== "1") {
    openWizard(1);
  }
}

function renderAll() {
  renderMpButton();
  renderSettingsForm();
  renderResourceSelects();
  renderResourcesManager();
  renderExtrasManager();
  renderScheduleGrid();
  renderClosuresList();
  renderKPIs();
  renderTable();
  populateWizardFields();
}

// ==========================================
// Eventos de Login / Registro
// ==========================================
tabLogin.addEventListener("click", () => {
  tabLogin.classList.add("active");
  tabRegister.classList.remove("active");
  loginForm.classList.remove("hidden");
  registerForm.classList.add("hidden");
});

tabRegister.addEventListener("click", () => {
  tabRegister.classList.add("active");
  tabLogin.classList.remove("active");
  registerForm.classList.remove("hidden");
  loginForm.classList.add("hidden");
});

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.classList.add("hidden");
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;

  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  const data = await res.json();
  if (!res.ok) {
    loginError.textContent = data.error || "Error al iniciar sesión";
    loginError.classList.remove("hidden");
    return;
  }

  authToken = data.token;
  localStorage.setItem(TOKEN_KEY, authToken);
  loginForm.reset();
  await fetchAdminData();
});

registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  registerError.classList.add("hidden");
  const businessName = document.getElementById("regBusinessName").value.trim();
  const address = document.getElementById("regAddress").value.trim();
  const slug = document.getElementById("regSlug").value.trim();
  const email = document.getElementById("regEmail").value.trim();
  const password = document.getElementById("regPassword").value;
  const activationCode = document.getElementById("regActivationCode").value.trim();

  const res = await fetch("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ businessName, address, slug, email, password, activationCode })
  });
  const data = await res.json();
  if (!res.ok) {
    registerError.textContent = data.error || "No se pudo registrar el complejo";
    registerError.classList.remove("hidden");
    return;
  }

  authToken = data.token;
  localStorage.setItem(TOKEN_KEY, authToken);
  registerForm.reset();
  await fetchAdminData();
  if (complex) {
    localStorage.removeItem(`rf_wizard_done_${complex.id}`);
    openWizard(1);
  }
});

openWizardBtn.addEventListener("click", () => openWizard(1));

closeWizardBtn.addEventListener("click", () => {
  if (complex) localStorage.setItem(`rf_wizard_done_${complex.id}`, "1");
  wizardModal.classList.add("hidden");
});

document.getElementById("wizNext1Btn").addEventListener("click", async () => {
  if (!complex) return;
  const openHour = Number(wizOpenHour.value);
  const closeHour = Number(wizCloseHour.value);
  if (closeHour <= openHour) {
    alert("La hora de cierre debe ser posterior a la apertura.");
    return;
  }
  const openDays = Array.from(
    wizOpenDays.querySelectorAll('input[type="checkbox"]:checked')
  ).map((cb) => Number(cb.value));

  await apiFetch("/api/admin/complex", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      business_name: wizBusinessName.value.trim() || complex.business_name,
      address: wizAddress.value.trim() || complex.address,
      subtitle: wizSubtitle.value.trim(),
      open_hour: openHour,
      close_hour: closeHour,
      open_days: openDays,
      slot_duration: Number(wizSlotDuration.value) || 60,
      night_start_hour: wizNightStartHour.value === "" ? null : Number(wizNightStartHour.value),
      deposit_percent: Math.max(0, Math.min(100, Number(wizDepositPercent.value))),
      whatsapp: wizWhatsapp.value.trim(),
      cancellation_policy: wizCancellationPolicy.value.trim()
    })
  });
  await fetchAdminData();
  setWizardStep(2);
});

document.getElementById("wizBack2Btn").addEventListener("click", () => setWizardStep(1));

wizAddResBtn.addEventListener("click", async () => {
  const name = wizResName.value.trim();
  const description = wizResDesc.value.trim();
  const price = Number(wizResPrice.value);
  const night_price = wizResNightPrice.value === "" ? price : Number(wizResNightPrice.value);

  if (!name || Number.isNaN(price) || price < 0) {
    alert("Ingresá un nombre y un precio válido para la cancha.");
    return;
  }

  wizAddResBtn.disabled = true;
  await apiFetch("/api/admin/resources", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, description, price, night_price })
  });
  wizResName.value = "";
  wizResDesc.value = "";
  wizResPrice.value = "";
  wizResNightPrice.value = "";
  wizAddResBtn.disabled = false;
  await fetchAdminData();
});

wizResourcesList.addEventListener("click", async (e) => {
  const delExtBtn = e.target.closest("[data-wiz-del-ext]");
  if (delExtBtn) {
    await apiFetch(`/api/admin/extras/${encodeURIComponent(delExtBtn.dataset.wizDelExt)}`, {
      method: "DELETE"
    });
    await fetchAdminData();
    return;
  }

  const btn = e.target.closest("[data-wiz-del-res]");
  if (!btn) return;
  if (resources.length <= 1) {
    alert("Tenés que dejar al menos una cancha o espacio.");
    return;
  }
  await apiFetch(`/api/admin/resources/${encodeURIComponent(btn.dataset.wizDelRes)}`, {
    method: "DELETE"
  });
  await fetchAdminData();
});

wizAddExtraBtn.addEventListener("click", async () => {
  const resource_id = wizExtraResource.value;
  const name = wizExtraName.value.trim();
  const price = Number(wizExtraPrice.value);
  if (!resource_id || !name || Number.isNaN(price) || price < 0) {
    alert("Elegí una cancha y completá nombre y precio del adicional.");
    return;
  }
  wizAddExtraBtn.disabled = true;
  await apiFetch("/api/admin/extras", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ resource_id, name, price })
  });
  wizExtraName.value = "";
  wizExtraPrice.value = "";
  wizAddExtraBtn.disabled = false;
  await fetchAdminData();
});

document.getElementById("wizNext2Btn").addEventListener("click", async () => {
  if (resources.length === 0) {
    alert("Agregá al menos una cancha antes de continuar.");
    return;
  }
  setWizardStep(3);
});

document.getElementById("wizBack3Btn").addEventListener("click", () => setWizardStep(2));
document.getElementById("wizNext3Btn").addEventListener("click", () => setWizardStep(4));

wizConnectMpBtn.addEventListener("click", () => {
  if (!authToken) return;
  window.location.href = `/api/mp/connect?token=${encodeURIComponent(authToken)}`;
});

wizCopyBtn.addEventListener("click", () => {
  const url = wizPublicUrl.textContent;
  if (!url) return;
  navigator.clipboard?.writeText(url);
  wizCopyBtn.textContent = "✓ Copiado";
  setTimeout(() => (wizCopyBtn.textContent = "Copiar"), 1800);
});

document.getElementById("wizFinishBtn").addEventListener("click", () => {
  if (complex) localStorage.setItem(`rf_wizard_done_${complex.id}`, "1");
  wizardModal.classList.add("hidden");
});

async function enterDemoMode() {
  try {
    const res = await fetch("/api/auth/demo", { method: "POST" });
    const data = await res.json();
    if (!res.ok || !data.token) {
      alert(data.error || "No se pudo abrir la demo.");
      return;
    }
    authToken = data.token;
    localStorage.setItem(TOKEN_KEY, authToken);
    await fetchAdminData();
  } catch {
    alert("Error conectando con la demo.");
  }
}

document.getElementById("demoLoginBtn").addEventListener("click", enterDemoMode);

const demoSimulateIncomingBtn = document.getElementById("demoSimulateIncomingBtn");
if (demoSimulateIncomingBtn) {
  demoSimulateIncomingBtn.addEventListener("click", async () => {
    if (!complex || complex.slug !== "demo-club" || !resources.length) return;
    const dateKey = filterDate.value || getTodayKey();
    const settings = getSettingsAdapter();
    const slots = generateSlots(settings.openHour, settings.closeHour, settings.slotDuration);
    const dayBookings = bookings.filter((b) => b.date_key === dateKey);

    let chosenRes = null;
    let chosenSlot = null;
    for (const r of resources) {
      const free = slots.find(
        (s) => !dayBookings.some((b) => b.resource_id === r.id && b.time_slot === s)
      );
      if (free) {
        chosenRes = r;
        chosenSlot = free;
        break;
      }
    }

    if (!chosenRes || !chosenSlot) {
      showBookingToast("ℹ️ Sin huecos libres", "Todos los horarios de hoy ya están ocupados en la demo.");
      return;
    }

    const demoNames = ["Martín López", "Valentina Ruiz", "Nicolás Sosa", "Camila Díaz", "Federico Paz"];
    const clientName = demoNames[Math.floor(Math.random() * demoNames.length)];
    const nightStartMin = Number(settings.nightStartHour) * 60;
    const isNight =
      settings.nightStartHour !== "" &&
      settings.nightStartHour !== null &&
      timeToMinutes(chosenSlot) >= nightStartMin;
    const totalAmount = Number(isNight && chosenRes.night_price ? chosenRes.night_price : chosenRes.price) || 20000;
    const depositAmount = Math.round(totalAmount * (Number(complex.deposit_percent || 30) / 100));

    demoSimulateIncomingBtn.disabled = true;
    demoSimulateIncomingBtn.textContent = "⏳ Simulando...";
    try {
      const res = await fetch("/api/bookings/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          complexId: complex.id,
          resourceId: chosenRes.id,
          dateKey,
          times: [chosenSlot],
          clientName,
          clientPhone: "11 5555-8899",
          balanceMethod: "Efectivo",
          extrasNames: [],
          depositAmount,
          totalAmount,
          simulatePayment: true
        })
      });
      if (!res.ok) throw new Error("Error simulando seña");
      await fetchAdminData(true);
    } catch {
      showBookingToast("⚠️ Error", "No se pudo simular la seña en este momento.");
    } finally {
      demoSimulateIncomingBtn.disabled = false;
      demoSimulateIncomingBtn.textContent = "⚡ Simular seña entrante";
    }
  });
}

let isSwitchingDemoView = false;
const demoPlayerLink = document.querySelector('#adminDemoBanner a[href="/demo-club"]');
if (demoPlayerLink) {
  demoPlayerLink.addEventListener("click", () => {
    isSwitchingDemoView = true;
  });
}

const cancelSubscriptionBtn = document.getElementById("cancelSubscriptionBtn");
if (cancelSubscriptionBtn) {
  cancelSubscriptionBtn.addEventListener("click", async () => {
    const ok = confirm(
      "¿Seguro que querés cancelar tu suscripción? No se te va a volver a cobrar y tu complejo quedará pausado."
    );
    if (!ok) return;

    cancelSubscriptionBtn.disabled = true;
    cancelSubscriptionBtn.textContent = "Cancelando...";
    try {
      const res = await apiFetch("/api/subscription/cancel", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "No se pudo cancelar la suscripción.");
        cancelSubscriptionBtn.disabled = false;
        cancelSubscriptionBtn.textContent = "Cancelar suscripción";
        return;
      }
      alert("Suscripción cancelada correctamente. Ya no se realizarán más débitos.");
      showAuthScreen();
    } catch {
      cancelSubscriptionBtn.disabled = false;
      cancelSubscriptionBtn.textContent = "Cancelar suscripción";
    }
  });
}

window.addEventListener("pagehide", () => {
  if (complex?.slug === "demo-club" && !isSwitchingDemoView && navigator.sendBeacon) {
    navigator.sendBeacon("/api/demo/reset");
  }
});

const adminMobileMenuBtn = document.getElementById("adminMobileMenuBtn");
const adminMobileMenuNav = document.getElementById("adminMobileMenuNav");
if (adminMobileMenuBtn && adminMobileMenuNav) {
  adminMobileMenuBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = adminMobileMenuNav.classList.toggle("open");
    adminMobileMenuBtn.setAttribute("aria-expanded", String(isOpen));
    adminMobileMenuBtn.textContent = isOpen ? "✕" : "☰";
  });
  adminMobileMenuNav.querySelectorAll("a, button").forEach((el) => {
    el.addEventListener("click", () => {
      adminMobileMenuNav.classList.remove("open");
      adminMobileMenuBtn.setAttribute("aria-expanded", "false");
      adminMobileMenuBtn.textContent = "☰";
    });
  });
  document.addEventListener("click", (e) => {
    if (!adminMobileMenuNav.contains(e.target) && e.target !== adminMobileMenuBtn) {
      adminMobileMenuNav.classList.remove("open");
      adminMobileMenuBtn.setAttribute("aria-expanded", "false");
      adminMobileMenuBtn.textContent = "☰";
    }
  });
}

logoutBtn.addEventListener("click", () => {
  showAuthScreen();
});

copyPublicUrlBtn.addEventListener("click", () => {
  const url = publicSlugUrl.textContent;
  if (!url) return;
  navigator.clipboard?.writeText(url);
  copyPublicUrlBtn.textContent = "✓ Copiado";
  setTimeout(() => (copyPublicUrlBtn.textContent = "Copiar"), 1800);
});

// ==========================================
// Eventos del Panel
// ==========================================
filterDate.addEventListener("change", () => {
  renderScheduleGrid();
  renderClosuresList();
  renderKPIs();
  renderTable();
});

filterResource.addEventListener("change", renderTable);

blockTimesGrid.addEventListener("click", (e) => {
  const btn = e.target.closest(".block-time-pill");
  if (!btn) return;
  const slot = btn.dataset.time;
  if (selectedBlockTimes.includes(slot)) {
    selectedBlockTimes = selectedBlockTimes.filter((t) => t !== slot);
    btn.classList.remove("active");
  } else {
    selectedBlockTimes.push(slot);
    selectedBlockTimes.sort();
    btn.classList.add("active");
  }
});

scheduleGridContainer.addEventListener("click", (e) => {
  const freeBtn = e.target.closest(".cell-free");
  if (!freeBtn) return;

  blockResource.value = freeBtn.dataset.res;
  const slot = freeBtn.dataset.time;
  if (!selectedBlockTimes.includes(slot)) {
    selectedBlockTimes.push(slot);
    selectedBlockTimes.sort();
  }
  renderBlockTimesGrid();
  blockNote.focus();
  blockNote.scrollIntoView({ behavior: "smooth", block: "center" });
});

tableBody.addEventListener("click", async (e) => {
  const btn = e.target.closest(".btn-release");
  if (!btn) return;

  const id = btn.dataset.id;
  await apiFetch(`/api/admin/bookings/${encodeURIComponent(id)}`, { method: "DELETE" });
  await fetchAdminData();
});

manualBlockForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!complex) return;

  const dateKey = filterDate.value || getTodayKey();
  const resourceId = blockResource.value;
  const weeks = Math.max(1, Number(blockWeeks.value) || 1);
  const note = blockNote.value.trim();

  if (!resourceId) return;
  if (selectedBlockTimes.length === 0) {
    alert("Elegí al menos un horario para bloquear.");
    return;
  }

  const resource = getResourceObj(resourceId);
  const settings = getSettingsAdapter();
  const rows = [];
  let skipped = 0;

  selectedBlockTimes.forEach((time) => {
    const slotPrice = getSlotPrice(settings, resource, time);
    for (let w = 0; w < weeks; w++) {
      const targetDate = addDaysToDateKey(dateKey, w * 7);
      const taken = bookings.some(
        (b) => b.resource_id === resourceId && b.date_key === targetDate && b.time_slot === time
      );
      if (taken) {
        skipped++;
        continue;
      }
      rows.push({
        resource_id: resourceId,
        date_key: targetDate,
        time_slot: time,
        client_name: weeks > 1 ? `${note} (Fijo)` : note,
        client_phone: weeks > 1 ? "Turno fijo semanal" : "Carga manual del dueño",
        status: "manual",
        deposit_amount: 0,
        total_amount: slotPrice
      });
    }
  });

  if (rows.length === 0) {
    alert("Todos los horarios seleccionados ya estaban ocupados.");
    return;
  }

  await apiFetch("/api/admin/bookings/manual", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rows })
  });

  blockFeedbackMsg.textContent =
    skipped > 0
      ? `✓ Se bloquearon ${rows.length} turnos (${skipped} ya estaban ocupados).`
      : `✓ Se bloquearon ${rows.length} turno${rows.length > 1 ? "s" : ""}.`;

  manualBlockForm.reset();
  blockWeeks.value = "1";
  selectedBlockTimes = [];
  await fetchAdminData();

  blockFeedbackMsg.classList.remove("hidden");
  setTimeout(() => blockFeedbackMsg.classList.add("hidden"), 3500);
});

settingsForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!complex) return;

  const openHour = Number(cfgOpenHour.value);
  const closeHour = Number(cfgCloseHour.value);
  if (closeHour <= openHour) {
    alert("La hora de cierre debe ser posterior a la hora de apertura.");
    return;
  }

  const depositPercent = Math.max(0, Math.min(100, Number(cfgDepositPercent.value)));

  const openDays = Array.from(
    cfgOpenDays.querySelectorAll('input[type="checkbox"]:checked')
  ).map((cb) => Number(cb.value));

  await apiFetch("/api/admin/complex", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      business_name: cfgBusinessName.value.trim(),
      address: cfgAddress.value.trim(),
      subtitle: cfgSubtitle.value.trim(),
      open_hour: openHour,
      close_hour: closeHour,
      open_days: openDays,
      slot_duration: Number(cfgSlotDuration.value) || 60,
      night_start_hour: cfgNightStartHour.value === "" ? null : Number(cfgNightStartHour.value),
      deposit_percent: depositPercent,
      whatsapp: cfgWhatsapp.value.trim(),
      cancellation_policy: cfgCancellationPolicy.value.trim()
    })
  });

  await fetchAdminData();
  settingsSavedMsg.classList.remove("hidden");
  setTimeout(() => settingsSavedMsg.classList.add("hidden"), 2500);
});

resourcesManager.addEventListener("click", async (e) => {
  const row = e.target.closest(".resource-edit-row");
  if (!row) return;
  const id = row.dataset.id;

  if (e.target.closest(".btn-save-res")) {
    const name = row.querySelector(".edit-res-name").value.trim();
    const description = row.querySelector(".edit-res-desc").value.trim();
    const price = Number(row.querySelector(".edit-res-price").value);
    const nightInput = row.querySelector(".edit-res-night-price").value;
    const night_price = nightInput === "" ? price : Number(nightInput);

    if (!name || Number.isNaN(price) || price < 0 || Number.isNaN(night_price) || night_price < 0) {
      alert("Ingresá un nombre y precios válidos.");
      return;
    }

    await apiFetch(`/api/admin/resources/${encodeURIComponent(id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description, price, night_price })
    });

    await fetchAdminData();
  }

  if (e.target.closest(".btn-delete-res")) {
    if (resources.length <= 1) {
      alert("Tenés que dejar al menos una cancha o espacio activo.");
      return;
    }
    await apiFetch(`/api/admin/resources/${encodeURIComponent(id)}`, { method: "DELETE" });
    await fetchAdminData();
  }
});

addResourceForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!complex) return;

  const name = document.getElementById("newResName").value.trim();
  const description = document.getElementById("newResDesc").value.trim();
  const price = Number(document.getElementById("newResPrice").value);
  const nightRaw = document.getElementById("newResNightPrice").value;
  const night_price = nightRaw === "" ? price : Number(nightRaw);

  if (!name || Number.isNaN(price) || price < 0) return;

  await apiFetch("/api/admin/resources", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, description, price, night_price })
  });

  addResourceForm.reset();
  await fetchAdminData();
});

addExtraForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!complex) return;

  const resource_id = newExtraResource.value;
  const name = document.getElementById("newExtraName").value.trim();
  const price = Number(document.getElementById("newExtraPrice").value);
  if (!resource_id || !name || Number.isNaN(price) || price < 0) return;

  await apiFetch("/api/admin/extras", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ resource_id, name, price })
  });

  addExtraForm.reset();
  await fetchAdminData();
});

extrasManager.addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-extra-id]");
  if (!btn) return;
  await apiFetch(`/api/admin/extras/${encodeURIComponent(btn.dataset.extraId)}`, {
    method: "DELETE"
  });
  await fetchAdminData();
});

closureForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!complex) return;

  const date_key = filterDate.value || getTodayKey();
  const resource_id = closureResource.value === "all" ? null : closureResource.value;
  const reason = closureReason.value.trim();
  if (!reason) return;

  await apiFetch("/api/admin/closures", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ date_key, resource_id, reason })
  });

  closureForm.reset();
  await fetchAdminData();
});

closuresList.addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-closure-id]");
  if (!btn) return;
  await apiFetch(`/api/admin/closures/${encodeURIComponent(btn.dataset.closureId)}`, {
    method: "DELETE"
  });
  await fetchAdminData();
});

function escapeCsvCell(val) {
  const str = String(val ?? "");
  return `"${str.replace(/"/g, '""')}"`;
}

function downloadBookingsCSV(rows, filename) {
  if (rows.length === 0) {
    alert("No hay reservas para exportar en el período seleccionado.");
    return;
  }

  const headers = [
    "Fecha",
    "Hora",
    "Cancha",
    "Cliente / Nota",
    "Teléfono",
    "Estado",
    "Medio resto",
    "Seña ($)",
    "Total ($)",
    "Saldo restante ($)"
  ];

  const lines = [headers.map(escapeCsvCell).join(";")];

  rows
    .slice()
    .sort((a, b) => a.date_key.localeCompare(b.date_key) || a.time_slot.localeCompare(b.time_slot))
    .forEach((b) => {
      const resName = getResourceObj(b.resource_id)?.name || "Espacio eliminado";
      const statusLabel = b.status === "paid" ? "Seña paga" : "Bloqueo manual";
      const remaining = Math.max(0, (b.total_amount || 0) - (b.deposit_amount || 0));
      lines.push(
        [
          b.date_key,
          b.time_slot,
          resName,
          b.client_name,
          b.client_phone,
          statusLabel,
          b.balance_method || "-",
          b.deposit_amount || 0,
          b.total_amount || 0,
          remaining
        ]
          .map(escapeCsvCell)
          .join(";")
      );
    });

  const csvContent = "\uFEFF" + lines.join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

exportDayBtn.addEventListener("click", () => {
  const selectedDate = filterDate.value || getTodayKey();
  const rows = bookings.filter((b) => b.date_key === selectedDate);
  downloadBookingsCSV(rows, `reservas-${selectedDate}.csv`);
});

exportMonthBtn.addEventListener("click", () => {
  const selectedDate = filterDate.value || getTodayKey();
  const monthPrefix = selectedDate.slice(0, 7);
  const rows = bookings.filter((b) => b.date_key.startsWith(monthPrefix));
  downloadBookingsCSV(rows, `reservas-${monthPrefix}.csv`);
});

connectMpBtn.addEventListener("click", () => {
  if (!authToken) return;
  window.location.href = `/api/mp/connect?token=${encodeURIComponent(authToken)}`;
});

disconnectMpBtn.addEventListener("click", async () => {
  if (!confirm("¿Seguro que querés desvincular tu cuenta de Mercado Pago?")) return;
  await apiFetch("/api/mp/disconnect", { method: "POST" });
  if (window.location.search.includes("mp=")) {
    window.history.replaceState({}, "", window.location.pathname);
  }
  await fetchAdminData();
});

if (urlParams.get("mp") === "error") {
  alert("No se pudo conectar Mercado Pago. Intentá de nuevo.");
}

async function handlePlanPurchaseReturn() {
  const planStatus = urlParams.get("plan");
  const ref = urlParams.get("ref");
  const paymentId = urlParams.get("payment_id") || urlParams.get("collection_id");

  if (planStatus === "ok" && ref) {
    try {
      const res = await fetch("/api/plans/verify-return", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ref, paymentId })
      });
      const data = await res.json();
      if (res.ok && data.code) {
        tabRegister.click();
        document.getElementById("regEmail").value = data.email || "";
        document.getElementById("regActivationCode").value = data.code;
        alert(`¡Pago acreditado! Tu código de activación es ${data.code}. Completá los datos de tu complejo para entrar.`);
      } else {
        alert(data.error || "No se pudo verificar el pago todavía.");
      }
    } catch {
      alert("Error verificando la compra del plan.");
    }
  } else if (planStatus === "pendiente") {
    alert("Tu pago está pendiente de acreditación. Apenas se apruebe te habilitamos el código.");
  }
}

populateHourSelects();
if (urlParams.get("demo") === "1") {
  enterDemoMode();
} else {
  handlePlanPurchaseReturn().then(() => fetchAdminData());
}

function isUserTypingOrInWizard() {
  const activeTag = document.activeElement?.tagName;
  const wizardOpen = !wizardModal.classList.contains("hidden");
  return wizardOpen || activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT";
}

window.addEventListener("focus", () => {
  if (authToken && !isUserTypingOrInWizard()) fetchAdminData(true);
});
window.matchMedia("(max-width: 640px)").addEventListener("change", () => {
  if (complex) renderScheduleGrid();
});
setInterval(() => {
  if (authToken && !isUserTypingOrInWizard()) fetchAdminData(true);
}, 10000);
