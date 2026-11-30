const urlParams = new URLSearchParams(window.location.search);
const pathParts = window.location.pathname.replace(/^\/+|\/+$/g, "").split("/");
const pathSlug =
  pathParts.length === 1 && pathParts[0] && !pathParts[0].includes(".")
    ? decodeURIComponent(pathParts[0])
    : "";
const COMPLEX_SLUG = urlParams.get("slug") || pathSlug || "los-amigos";

let complex = null;
let resources = [];
let extras = [];
let closures = [];
let occupied = [];

const state = {
  resourceId: "",
  dateKey: getTodayKey(),
  dateLabel: "",
  times: [],
  extraIds: []
};

const businessHoursPill = document.getElementById("businessHoursPill");
const businessNameTitle = document.getElementById("businessNameTitle");
const businessMetaText = document.getElementById("businessMetaText");
const depositPercentNote = document.getElementById("depositPercentNote");
const resourceList = document.getElementById("resourceList");
const dateStrip = document.getElementById("dateStrip");
const slotsGrid = document.getElementById("slotsGrid");
const summaryResource = document.getElementById("summaryResource");
const summaryDate = document.getElementById("summaryDate");
const summaryTime = document.getElementById("summaryTime");
const summaryExtrasRow = document.getElementById("summaryExtrasRow");
const summaryExtras = document.getElementById("summaryExtras");
const summaryTotal = document.getElementById("summaryTotal");
const summaryDepositLabel = document.getElementById("summaryDepositLabel");
const summaryDeposit = document.getElementById("summaryDeposit");
const extrasSection = document.getElementById("extrasSection");
const extrasList = document.getElementById("extrasList");
const policyNoteText = document.getElementById("policyNoteText");
const submitBtn = document.getElementById("submitBtn");
const simulateBtn = document.getElementById("simulateBtn");
const bookingForm = document.getElementById("bookingForm");
const confirmationBox = document.getElementById("confirmationBox");
const confirmationText = document.getElementById("confirmationText");
const whatsappConfirmBtn = document.getElementById("whatsappConfirmBtn");
const newBookingBtn = document.getElementById("newBookingBtn");

function getSettingsAdapter() {
  return {
    openHour: complex?.open_hour ?? 9,
    closeHour: complex?.close_hour ?? 23,
    slotDuration: complex?.slot_duration ?? 60,
    nightStartHour: complex?.night_start_hour ?? "",
    depositPercent: complex?.deposit_percent ?? 30
  };
}

function getActiveResource() {
  return resources.find((r) => r.id === state.resourceId) || null;
}

async function fetchComplexData() {
  try {
    const res = await fetch(
      `/api/complex/${encodeURIComponent(COMPLEX_SLUG)}?dateKey=${encodeURIComponent(state.dateKey)}`
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "No se pudo cargar el complejo");

    complex = data.complex;
    resources = data.resources.map((r) => ({
      ...r,
      desc: r.description,
      nightPrice: r.night_price
    }));
    extras = data.extras;
    closures = data.closures;
    occupied = data.occupied;

    if (!getActiveResource() && resources.length > 0) {
      state.resourceId = resources[0].id;
    }

    renderBusinessHeader();
    renderResources();
    renderExtras();
    renderDates();
    renderSlots();
    updateSummary();
  } catch (err) {
    console.error(err);
    businessNameTitle.textContent = err?.message || "No se pudo cargar el complejo";
  }
}

function renderBusinessHeader() {
  if (!complex) return;
  const isDemo = complex.slug === "demo-club";
  simulateBtn.classList.toggle("hidden", !isDemo);
  const demoBanner = document.getElementById("demoBanner");
  if (demoBanner) demoBanner.classList.toggle("hidden", !isDemo);
  document.title = `Reservas Online — ${complex.business_name}`;
  businessNameTitle.textContent = complex.business_name;

  const todayKey = getTodayKey();
  const todayClosure = closures.find((c) => c.date_key === todayKey && !c.resource_id);
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const openMinutes = Number(complex.open_hour) * 60;
  const closeMinutes = Number(complex.close_hour) * 60;

  if (!isComplexOpenOn(todayKey)) {
    businessHoursPill.className = "pill pill-closed";
    businessHoursPill.textContent = `Cerrado hoy · No abre los ${DAYS_ES[getDayOfWeek(todayKey)]}`;
  } else if (todayClosure) {
    businessHoursPill.className = "pill pill-closed";
    businessHoursPill.textContent = `Cerrado hoy · ${todayClosure.reason}`;
  } else if (nowMinutes < openMinutes) {
    businessHoursPill.className = "pill pill-closed";
    businessHoursPill.textContent = `Cerrado ahora · Abre a las ${formatHour(complex.open_hour)}`;
  } else if (nowMinutes >= closeMinutes) {
    businessHoursPill.className = "pill pill-closed";
    businessHoursPill.textContent = `Cerrado ahora · Cerró a las ${formatHour(complex.close_hour)}`;
  } else {
    businessHoursPill.className = "pill pill-open";
    businessHoursPill.textContent = `Abierto ahora · ${formatHour(complex.open_hour)} a ${formatHour(complex.close_hour)} · Turnos de ${complex.slot_duration} min`;
  }

  businessMetaText.textContent = complex.subtitle
    ? `${complex.address} · ${complex.subtitle}`
    : complex.address;
  depositPercentNote.textContent = `${complex.deposit_percent}% del valor del turno`;

  if (complex.cancellation_policy && complex.cancellation_policy.trim()) {
    policyNoteText.textContent = `ℹ️ ${complex.cancellation_policy.trim()}`;
    policyNoteText.style.display = "block";
  } else {
    policyNoteText.style.display = "none";
  }
}

function renderResources() {
  resourceList.innerHTML = "";
  resources.forEach((res) => {
    const hasNight = Number(res.nightPrice) > 0 && Number(res.nightPrice) !== Number(res.price);
    const priceText = hasNight
      ? `${formatARS(res.price)} día · ${formatARS(res.nightPrice)} noche`
      : `${formatARS(res.price)} / turno`;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "resource-card" + (res.id === state.resourceId ? " active" : "");
    btn.dataset.id = res.id;
    btn.innerHTML = `
      <div class="resource-top">
        <span class="resource-title"></span>
        <span class="resource-price"></span>
      </div>
      <p class="resource-desc"></p>
    `;
    btn.querySelector(".resource-title").textContent = res.name;
    btn.querySelector(".resource-price").textContent = priceText;
    btn.querySelector(".resource-desc").textContent = res.desc || "";
    resourceList.appendChild(btn);
  });
}

function getExtrasForActiveResource() {
  return extras.filter((e) => !e.resource_id || e.resource_id === state.resourceId);
}

function renderExtras() {
  const activeExtras = getExtrasForActiveResource();
  state.extraIds = state.extraIds.filter((id) => activeExtras.some((e) => e.id === id));

  if (activeExtras.length === 0) {
    extrasSection.style.display = "none";
    extrasList.innerHTML = "";
    return;
  }

  extrasSection.style.display = "flex";
  extrasList.innerHTML = "";

  activeExtras.forEach((ext) => {
    const label = document.createElement("label");
    label.className = "extra-item";
    const checked = state.extraIds.includes(ext.id) ? "checked" : "";
    label.innerHTML = `
      <span class="extra-left">
        <input type="checkbox" value="${ext.id}" ${checked} />
        <span class="extra-name"></span>
      </span>
      <span class="extra-price">+${formatARS(ext.price)}</span>
    `;
    label.querySelector(".extra-name").textContent = ext.name;
    extrasList.appendChild(label);
  });
}

function getDayOfWeek(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
}

function isComplexOpenOn(dateKey) {
  if (!complex || !Array.isArray(complex.open_days)) return true;
  return complex.open_days.map(Number).includes(getDayOfWeek(dateKey));
}

function renderDates() {
  dateStrip.innerHTML = "";
  const today = new Date();

  for (let i = 0; i < 7; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);

    const dateKey = getDateKey(d);
    const dayName = i === 0 ? "Hoy" : DAYS_ES[d.getDay()];
    const dayNum = d.getDate();
    const label = formatDateLabel(dateKey);
    const closed = !isComplexOpenOn(dateKey);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className =
      "date-btn" +
      (dateKey === state.dateKey ? " active" : "") +
      (closed ? " date-closed" : "");
    btn.innerHTML = `<span class="date-day">${dayName}</span><span class="date-num">${dayNum}</span>`;
    if (closed) btn.title = "Cerrado este día";

    if (dateKey === state.dateKey) {
      state.dateLabel = label;
    }

    btn.addEventListener("click", async () => {
      document.querySelectorAll(".date-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.dateKey = dateKey;
      state.dateLabel = label;
      state.times = [];
      await fetchComplexData();
    });

    dateStrip.appendChild(btn);
  }
}

function renderSlots() {
  slotsGrid.innerHTML = "";
  if (!complex) return;

  if (!isComplexOpenOn(state.dateKey)) {
    state.times = [];
    slotsGrid.innerHTML = `
      <div class="closure-banner">
        <strong>Cerrado este día</strong>
        <span>El complejo no abre los días ${DAYS_ES[getDayOfWeek(state.dateKey)]}. Elegí otra fecha.</span>
      </div>
    `;
    return;
  }

  const closure =
    closures.find((c) => c.date_key === state.dateKey && !c.resource_id) ||
    closures.find((c) => c.date_key === state.dateKey && c.resource_id === state.resourceId);

  if (closure) {
    state.times = [];
    slotsGrid.innerHTML = `
      <div class="closure-banner">
        <strong>Sin turnos disponibles</strong>
        <span>${closure.reason}</span>
      </div>
    `;
    return;
  }

  const settings = getSettingsAdapter();
  const slots = generateSlots(settings.openHour, settings.closeHour, settings.slotDuration);
  state.times = state.times.filter((t) => slots.includes(t));

  const resource = getActiveResource();
  const occupiedTimes = occupied
    .filter((b) => b.resource_id === state.resourceId)
    .map((b) => b.time_slot);

  const nightStartMin = Number(settings.nightStartHour) * 60;
  const now = new Date();
  const isToday = state.dateKey === getTodayKey();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  slots.forEach((slot) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "slot-btn";

    const isNight =
      resource &&
      settings.nightStartHour !== "" &&
      settings.nightStartHour !== null &&
      Number(resource.nightPrice) > 0 &&
      Number(resource.nightPrice) !== Number(resource.price) &&
      timeToMinutes(slot) >= nightStartMin;

    btn.textContent = isNight ? `${slot} 🌙` : slot;

    const isPastSlot = isToday && timeToMinutes(slot) <= nowMinutes;

    if (occupiedTimes.includes(slot) || isPastSlot) {
      btn.disabled = true;
      btn.title = isPastSlot ? "Horario pasado" : "Horario ocupado";
      state.times = state.times.filter((t) => t !== slot);
    } else if (state.times.includes(slot)) {
      btn.classList.add("active");
    }

    btn.addEventListener("click", () => {
      if (state.times.includes(slot)) {
        state.times = state.times.filter((t) => t !== slot);
        btn.classList.remove("active");
      } else {
        state.times.push(slot);
        state.times.sort();
        btn.classList.add("active");
      }
      updateSummary();
    });

    slotsGrid.appendChild(btn);
  });
}

function getSelectedExtras() {
  return getExtrasForActiveResource().filter((e) => state.extraIds.includes(e.id));
}

function updateSummary() {
  const resource = getActiveResource();
  const settings = getSettingsAdapter();

  if (!resource) {
    summaryResource.textContent = "Sin canchas disponibles";
    summaryTotal.textContent = "$0";
    summaryDeposit.textContent = "$0";
    submitBtn.disabled = true;
    return;
  }

  const count = state.times.length;
  const slotsPrice =
    count > 0
      ? state.times.reduce((sum, t) => sum + getSlotPrice(settings, resource, t), 0)
      : Number(resource.price);

  const selectedExtras = getSelectedExtras();
  const extrasTotal = selectedExtras.reduce((sum, e) => sum + Number(e.price), 0);

  if (extrasTotal > 0) {
    summaryExtrasRow.style.display = "flex";
    summaryExtras.textContent = formatARS(extrasTotal);
  } else {
    summaryExtrasRow.style.display = "none";
  }

  const totalPrice = slotsPrice + extrasTotal;
  const deposit = Math.round(totalPrice * (settings.depositPercent / 100));

  summaryResource.textContent = resource.name;
  summaryDate.textContent = state.dateLabel;

  if (count === 0) {
    summaryTime.textContent = "Elegí uno o más horarios";
  } else if (count === 1) {
    summaryTime.textContent = `${state.times[0]} hs (${settings.slotDuration} min)`;
  } else {
    summaryTime.textContent = `${state.times.join(", ")} hs (${count} turnos · ${count * settings.slotDuration} min)`;
  }

  summaryTotal.textContent = formatARS(totalPrice);
  summaryDepositLabel.textContent = `Seña a pagar ahora (${settings.depositPercent}%)`;
  summaryDeposit.textContent = formatARS(deposit);

  if (count > 0) {
    submitBtn.disabled = false;
    simulateBtn.disabled = false;
    const labelTurnos = count === 1 ? "Reservar" : `Reservar ${count} turnos`;
    submitBtn.textContent =
      deposit > 0
        ? `${labelTurnos} y pagar seña (${formatARS(deposit)})`
        : `${labelTurnos} (sin seña)`;
  } else {
    submitBtn.disabled = true;
    simulateBtn.disabled = true;
    submitBtn.textContent = "Elegí uno o más horarios";
  }
}

resourceList.addEventListener("click", (e) => {
  const card = e.target.closest(".resource-card");
  if (!card) return;

  document.querySelectorAll(".resource-card").forEach((c) => c.classList.remove("active"));
  card.classList.add("active");

  state.resourceId = card.dataset.id;
  state.times = [];
  state.extraIds = [];

  renderExtras();
  renderSlots();
  updateSummary();
});

extrasList.addEventListener("change", (e) => {
  const cb = e.target.closest('input[type="checkbox"]');
  if (!cb) return;
  if (cb.checked) {
    if (!state.extraIds.includes(cb.value)) state.extraIds.push(cb.value);
  } else {
    state.extraIds = state.extraIds.filter((id) => id !== cb.value);
  }
  updateSummary();
});

async function submitBooking(simulatePayment = false) {
  if (state.times.length === 0 || !complex) return;

  const clientName = document.getElementById("clientName").value.trim();
  const clientPhone = document.getElementById("clientPhone").value.trim();
  const balanceMethodInput = bookingForm.querySelector('input[name="balanceMethod"]:checked');
  const balanceMethod = balanceMethodInput ? balanceMethodInput.value : "";
  const resource = getActiveResource();
  const settings = getSettingsAdapter();

  const selectedExtras = getSelectedExtras();
  const extrasTotal = selectedExtras.reduce((sum, ex) => sum + Number(ex.price), 0);
  const extrasNames = selectedExtras.map((ex) => ex.name);

  const slotsPrice = state.times.reduce((sum, t) => sum + getSlotPrice(settings, resource, t), 0);
  const totalAmount = slotsPrice + extrasTotal;
  const depositAmount = Math.round(totalAmount * (settings.depositPercent / 100));

  submitBtn.disabled = true;
  simulateBtn.disabled = true;
  submitBtn.textContent = "Procesando reserva...";

  try {
    const res = await fetch("/api/bookings/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        complexId: complex.id,
        resourceId: resource.id,
        dateKey: state.dateKey,
        times: state.times,
        clientName,
        clientPhone,
        balanceMethod,
        extrasNames,
        depositAmount,
        totalAmount,
        simulatePayment
      })
    });

    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "No se pudo completar la reserva.");
      await fetchComplexData();
      return;
    }

    if (data.initPoint) {
      window.location.href = data.initPoint;
      return;
    }

    const timesText = state.times.map((t) => `${t} hs`).join(", ");
    const remaining = Math.max(0, totalAmount - depositAmount);
    confirmationText.textContent =
      depositAmount > 0
        ? `${clientName}, tus turnos en ${resource.name} para el ${state.dateLabel} (${timesText}) quedaron confirmados con una seña de ${formatARS(depositAmount)}. Saldo restante de ${formatARS(remaining)} por ${balanceMethod}.`
        : `${clientName}, tus turnos en ${resource.name} para el ${state.dateLabel} (${timesText}) quedaron confirmados.`;

    const cleanWa = (complex.whatsapp || "").replace(/\D/g, "");
    if (cleanWa) {
      const waMsg = `Hola ${complex.business_name}! Soy ${clientName}. Acabo de reservar ${resource.name} para el ${state.dateLabel} (${timesText}). Seña: ${formatARS(depositAmount)}. Resto (${formatARS(remaining)}) en ${balanceMethod}.`;
      whatsappConfirmBtn.href = `https://wa.me/${cleanWa}?text=${encodeURIComponent(waMsg)}`;
      whatsappConfirmBtn.classList.remove("hidden");
    } else {
      whatsappConfirmBtn.classList.add("hidden");
    }

    bookingForm.classList.add("hidden");
    confirmationBox.classList.remove("hidden");
    state.times = [];
    state.extraIds = [];
    await fetchComplexData();
  } catch (err) {
    console.error(err);
    alert("Error de conexión con el servidor.");
    updateSummary();
  }
}

bookingForm.addEventListener("submit", (e) => {
  e.preventDefault();
  submitBooking(false);
});

simulateBtn.addEventListener("click", () => {
  if (!bookingForm.reportValidity()) return;
  submitBooking(true);
});

newBookingBtn.addEventListener("click", async () => {
  state.times = [];
  state.extraIds = [];
  bookingForm.reset();
  confirmationBox.classList.add("hidden");
  bookingForm.classList.remove("hidden");
  if (window.location.search.includes("pago=")) {
    window.history.replaceState({}, "", window.location.pathname + (urlParams.get("slug") ? `?slug=${urlParams.get("slug")}` : ""));
  }
  await fetchComplexData();
});

// Mostrar aviso y confirmar al volver desde Mercado Pago
async function handleMpReturn() {
  const pagoStatus = urlParams.get("pago");
  const paymentId = urlParams.get("payment_id") || urlParams.get("collection_id");
  const externalReference = urlParams.get("external_reference");

  if (pagoStatus === "ok") {
    bookingForm.classList.add("hidden");
    confirmationBox.classList.remove("hidden");
    confirmationText.textContent =
      "¡Pago acreditado en Mercado Pago! Tu turno quedó confirmado automáticamente.";

    if (externalReference) {
      try {
        const res = await fetch("/api/mp/verify-return", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ paymentId, externalReference })
        });
        if (res.ok) {
          const info = await res.json();
          const timesText = info.times.map((t) => `${t} hs`).join(", ");
          const remaining = Math.max(0, (info.totalAmount || 0) - (info.depositAmount || 0));
          confirmationText.textContent = `${info.clientName}, tu turno en ${info.resourceName} para el ${formatDateLabel(info.dateKey)} (${timesText}) quedó confirmado con una seña de ${formatARS(info.depositAmount)}.`;

          const cleanWa = (info.whatsapp || "").replace(/\D/g, "");
          if (cleanWa) {
            const waMsg = `Hola ${info.businessName}! Soy ${info.clientName}. Acabo de pagar la seña (${formatARS(info.depositAmount)}) por Mercado Pago para ${info.resourceName} el ${formatDateLabel(info.dateKey)} (${timesText}). Resto (${formatARS(remaining)}) en ${info.balanceMethod}.`;
            whatsappConfirmBtn.href = `https://wa.me/${cleanWa}?text=${encodeURIComponent(waMsg)}`;
            whatsappConfirmBtn.classList.remove("hidden");
          }
        }
      } catch (err) {
        console.error(err);
      }
    }
  } else if (pagoStatus === "pendiente") {
    bookingForm.classList.add("hidden");
    confirmationBox.classList.remove("hidden");
    confirmationText.textContent =
      "Tu pago está pendiente de acreditación. Apenas se apruebe, el turno queda confirmado.";
  } else if (pagoStatus === "error") {
    if (externalReference) {
      await fetch("/api/mp/cancel-return", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ externalReference })
      }).catch(() => {});
    }
    alert("El pago no se completó. El horario quedó libre nuevamente.");
  }
}

// Inicializar
let isSwitchingDemoView = false;
const demoPanelLink = document.querySelector('#demoBanner a[href="/panel?demo=1"]');
if (demoPanelLink) {
  demoPanelLink.addEventListener("click", () => {
    isSwitchingDemoView = true;
  });
}

window.addEventListener("pagehide", () => {
  if (complex?.slug === "demo-club" && !isSwitchingDemoView && navigator.sendBeacon) {
    navigator.sendBeacon("/api/demo/reset");
  }
});

renderDates();
handleMpReturn().then(() => fetchComplexData());
