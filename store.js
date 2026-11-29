const STORAGE_KEY = "reservafacil_bookings_v1";
const SETTINGS_STORAGE_KEY = "reservafacil_settings_v1";
const CLOSURES_STORAGE_KEY = "reservafacil_closures_v1";

const DEFAULT_SETTINGS = {
  businessName: "Complejo Deportivo Los Amigos",
  subtitle: "Fútbol 5 y Pádel · Confirmación inmediata con seña",
  address: "Av. San Martín 1450",
  openHour: 9,
  closeHour: 23,
  slotDuration: 60,
  nightStartHour: 18,
  depositPercent: 30,
  whatsapp: "5491155551234",
  cancellationPolicy: "La seña no se reintegra cancelando con menos de 6 hs de anticipación.",
  extras: [
    { id: "ext-paletas", name: "Alquiler de paletas", price: 3000 },
    { id: "ext-pelota", name: "Pelota y pecheras", price: 2000 },
    { id: "ext-parrilla", name: "Uso de parrilla / quincho", price: 10000 }
  ],
  resources: [
    {
      id: "f5-techada",
      name: "Cancha 1 · Fútbol 5 Techada",
      desc: "Césped sintético profesional · Iluminación LED",
      price: 24000,
      nightPrice: 28000
    },
    {
      id: "f5-abierta",
      name: "Cancha 2 · Fútbol 5 Descubierta",
      desc: "Césped sintético · Ideal tarde/noche",
      price: 20000,
      nightPrice: 24000
    },
    {
      id: "padel-1",
      name: "Cancha 3 · Pádel Blindex",
      desc: "Paredes de vidrio · Alquiler de paletas disponible",
      price: 18000,
      nightPrice: 21000
    }
  ]
};

const DAYS_ES = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MONTHS_ES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function cloneDefaultSettings() {
  return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
}

function loadSettings() {
  const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
  if (!raw) {
    const def = cloneDefaultSettings();
    saveSettings(def);
    return def;
  }
  try {
    const parsed = JSON.parse(raw);
    const merged = {
      ...cloneDefaultSettings(),
      ...parsed
    };
    merged.resources =
      Array.isArray(parsed.resources) && parsed.resources.length > 0
        ? parsed.resources.map((r) => ({
            ...r,
            nightPrice: r.nightPrice !== undefined ? Number(r.nightPrice) : Number(r.price)
          }))
        : cloneDefaultSettings().resources;
    merged.extras = Array.isArray(parsed.extras)
      ? parsed.extras
      : cloneDefaultSettings().extras;
    return merged;
  } catch {
    const def = cloneDefaultSettings();
    saveSettings(def);
    return def;
  }
}

function saveSettings(settings) {
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

function formatHour(hour) {
  return String(hour).padStart(2, "0") + ":00";
}

function formatMinutes(totalMinutes) {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function timeToMinutes(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + (m || 0);
}

function generateSlots(openHour, closeHour, slotDuration = 60) {
  const slots = [];
  const startMin = Math.max(0, Math.min(23, Number(openHour))) * 60;
  const endMin = Math.max(startMin + 60, Math.min(24 * 60, Number(closeHour) * 60));
  const step = Math.max(30, Number(slotDuration) || 60);

  for (let m = startMin; m + step <= endMin; m += step) {
    slots.push(formatMinutes(m));
  }
  return slots;
}

function getSlotPrice(settings, resource, timeStr) {
  if (!resource) return 0;
  const dayPrice = Number(resource.price) || 0;
  const nightPrice = Number(resource.nightPrice);
  const nightStartMin = Number(settings.nightStartHour) * 60;

  if (timeStr && settings.nightStartHour !== "" && timeToMinutes(timeStr) >= nightStartMin && nightPrice > 0) {
    return nightPrice;
  }
  return dayPrice;
}

function getResourceById(settings, resourceId) {
  return settings.resources.find((r) => r.id === resourceId) || null;
}

function getDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysToDateKey(dateKey, daysToAdd) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + daysToAdd);
  return getDateKey(date);
}

function getTodayKey() {
  return getDateKey(new Date());
}

function formatDateLabel(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return `${DAYS_ES[date.getDay()]} ${d} ${MONTHS_ES[m - 1]}`;
}

function formatARS(value) {
  return "$" + Number(value).toLocaleString("es-AR");
}

function getSeedBookings() {
  const today = getTodayKey();
  return [
    {
      id: 1,
      dateKey: today,
      time: "17:00",
      resourceId: "padel-1",
      client: "Sofía Gómez",
      phone: "11 4421-9088",
      status: "paid",
      deposit: 5400,
      total: 18000
    },
    {
      id: 2,
      dateKey: today,
      time: "18:00",
      resourceId: "f5-techada",
      client: "Lucas Fernández",
      phone: "11 6201-3345",
      status: "paid",
      deposit: 8400,
      total: 28000
    },
    {
      id: 3,
      dateKey: today,
      time: "19:00",
      resourceId: "f5-techada",
      client: "Turno fijo Los Pibes (WhatsApp)",
      phone: "Efectivo en cancha",
      status: "manual",
      deposit: 0,
      total: 28000
    },
    {
      id: 4,
      dateKey: today,
      time: "19:00",
      resourceId: "f5-abierta",
      client: "Mateo Rojas",
      phone: "11 3982-1120",
      status: "paid",
      deposit: 7200,
      total: 24000
    },
    {
      id: 5,
      dateKey: today,
      time: "20:00",
      resourceId: "padel-1",
      client: "Camila & Julián",
      phone: "11 5109-7732",
      status: "paid",
      deposit: 6300,
      total: 21000
    },
    {
      id: 6,
      dateKey: today,
      time: "21:00",
      resourceId: "f5-techada",
      client: "Equipo FC Norte",
      phone: "11 2844-6610",
      status: "paid",
      deposit: 8400,
      total: 28000
    }
  ];
}

function loadBookings() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const seed = getSeedBookings();
    saveBookings(seed);
    return seed;
  }
  try {
    return JSON.parse(raw);
  } catch {
    const seed = getSeedBookings();
    saveBookings(seed);
    return seed;
  }
}

function saveBookings(bookings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
}

function isSlotTaken(resourceId, dateKey, time) {
  return loadBookings().some(
    (b) => b.resourceId === resourceId && b.dateKey === dateKey && b.time === time
  );
}

function addBooking(booking) {
  const bookings = loadBookings();
  bookings.push({ id: Date.now() + Math.floor(Math.random() * 1000), ...booking });
  saveBookings(bookings);
  return bookings;
}

function addRecurringBookings({ dateKey, time, resourceId, client, phone, total, weeks }) {
  const bookings = loadBookings();
  let added = 0;
  let skipped = 0;

  for (let w = 0; w < weeks; w++) {
    const targetDate = addDaysToDateKey(dateKey, w * 7);
    const taken = bookings.some(
      (b) => b.resourceId === resourceId && b.dateKey === targetDate && b.time === time
    );
    if (taken) {
      skipped++;
      continue;
    }
    bookings.push({
      id: Date.now() + w * 100 + Math.floor(Math.random() * 99),
      dateKey: targetDate,
      time,
      resourceId,
      client,
      phone,
      status: "manual",
      deposit: 0,
      total
    });
    added++;
  }

  saveBookings(bookings);
  return { added, skipped };
}

function removeBooking(id) {
  const bookings = loadBookings().filter((b) => b.id !== id);
  saveBookings(bookings);
  return bookings;
}

function resetDemoAll() {
  const seed = getSeedBookings();
  const def = cloneDefaultSettings();
  saveBookings(seed);
  saveSettings(def);
  return { bookings: seed, settings: def };
}

function loadClosures() {
  const raw = localStorage.getItem(CLOSURES_STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveClosures(closures) {
  localStorage.setItem(CLOSURES_STORAGE_KEY, JSON.stringify(closures));
}

function addClosure(closure) {
  const closures = loadClosures();
  closures.push({ id: Date.now() + Math.floor(Math.random() * 1000), ...closure });
  saveClosures(closures);
  return closures;
}

function removeClosure(id) {
  const closures = loadClosures().filter((c) => c.id !== id);
  saveClosures(closures);
  return closures;
}

function getClosureFor(dateKey, resourceId) {
  const closures = loadClosures();
  return (
    closures.find((c) => c.dateKey === dateKey && c.resourceId === "all") ||
    closures.find((c) => c.dateKey === dateKey && c.resourceId === resourceId) ||
    null
  );
}
