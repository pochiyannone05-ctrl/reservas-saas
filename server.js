require("dotenv").config();
const path = require("path");
const crypto = require("crypto");
const express = require("express");
const { createClient } = require("@supabase/supabase-js");
const { MercadoPagoConfig, Preference, Payment } = require("mercadopago");

const app = express();
app.use(express.json());

app.get("/health", (req, res) => {
  res.json({ ok: true });
});

app.get("/", (req, res) => {
  if (req.query.slug) {
    return res.sendFile(path.join(__dirname, "index.html"));
  }
  res.sendFile(path.join(__dirname, "precios.html"));
});

app.get(["/panel", "/admin"], (req, res) => {
  res.sendFile(path.join(__dirname, "admin.html"));
});

app.get("/admin.html", (req, res) => {
  const qs = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
  res.redirect(301, `/panel${qs}`);
});

app.get("/precios", (req, res) => {
  res.sendFile(path.join(__dirname, "precios.html"));
});

app.get("/precios.html", (req, res) => {
  const qs = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
  res.redirect(301, `/precios${qs}`);
});

app.get("/terminos", (req, res) => {
  res.sendFile(path.join(__dirname, "terminos.html"));
});

app.get("/terminos.html", (req, res) => {
  res.redirect(301, "/terminos");
});

app.get("/superadmin", (req, res) => {
  res.sendFile(path.join(__dirname, "superadmin.html"));
});

app.get("/superadmin.html", (req, res) => {
  res.redirect(301, "/superadmin");
});

app.get("/index.html", (req, res) => {
  const params = new URLSearchParams(req.query);
  const slug = params.get("slug");
  if (slug) {
    params.delete("slug");
    const qs = params.toString();
    return res.redirect(301, `/${encodeURIComponent(slug)}${qs ? `?${qs}` : ""}`);
  }
  res.redirect(301, "/");
});

app.use(express.static(path.join(__dirname)));

const supabaseUrl = new URL(process.env.SUPABASE_URL).origin;
const supabase = createClient(
  supabaseUrl,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const SESSION_SECRET =
  process.env.SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  const keyBuf = Buffer.from(keyHex, "hex");
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

function createSessionToken(payload) {
  const data = Buffer.from(
    JSON.stringify({ ...payload, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  const expectedSig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(data)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function requireOwnerAuth(req, res, next) {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  const session = verifySessionToken(token);
  if (!session || !session.complexId) {
    return res.status(401).json({ error: "Sesión expirada o no autorizada" });
  }
  try {
    const { data: cx } = await supabase
      .from("complexes")
      .select("subscription_status")
      .eq("id", session.complexId)
      .maybeSingle();
    if (cx?.subscription_status === "suspended") {
      return res.status(403).json({
        error: "Tu suscripción está pausada o vencida. Contactanos para reactivarla.",
        suspended: true
      });
    }
  } catch {
    // Si falla la lectura puntual, dejar pasar para no bloquear por error transitorio
  }
  req.owner = session;
  next();
}

function requireSuperAdminAuth(req, res, next) {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  const session = verifySessionToken(token);
  if (!session || session.role !== "superadmin") {
    return res.status(401).json({ error: "No autorizado" });
  }
  next();
}

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const DEMO_CLUB_DEFAULTS = {
  business_name: "Complejo Demo · Club Central",
  subtitle: "Fútbol 5 y Pádel · Turnos online de ejemplo",
  address: "Av. del Libertador 1200",
  open_hour: 9,
  close_hour: 23,
  open_days: [0, 1, 2, 3, 4, 5, 6],
  slot_duration: 60,
  night_start_hour: 18,
  deposit_percent: 30,
  whatsapp: "5491155551234",
  cancellation_policy: "La seña no se reintegra cancelando con menos de 6 hs de anticipación."
};

async function seedDemoBookingsForToday(complexId, resRows) {
  if (!resRows || resRows.length === 0) return;
  const today = new Date().toISOString().slice(0, 10);
  const r1 = resRows[0];
  const r2 = resRows[1] || resRows[0];
  const r3 = resRows[2] || resRows[0];
  await supabase.from("bookings").insert([
    {
      complex_id: complexId,
      resource_id: r2.id,
      date_key: today,
      time_slot: "18:00",
      client_name: "Mateo Gómez",
      client_phone: "11 5432-8810",
      balance_method: "Transferencia",
      status: "paid",
      deposit_amount: Math.round(Number(r2.night_price || r2.price) * 0.3),
      total_amount: Number(r2.night_price || r2.price)
    },
    {
      complex_id: complexId,
      resource_id: r1.id,
      date_key: today,
      time_slot: "19:00",
      client_name: "Lucas Fernández",
      client_phone: "11 6201-3345",
      balance_method: "Efectivo",
      extras_json: ["Pelota y pecheras"],
      status: "paid",
      deposit_amount: Math.round((Number(r1.night_price || r1.price) + 2000) * 0.3),
      total_amount: Number(r1.night_price || r1.price) + 2000
    },
    {
      complex_id: complexId,
      resource_id: r3.id,
      date_key: today,
      time_slot: "20:00",
      client_name: "Turno fijo Los Pibes",
      client_phone: "Turno fijo semanal",
      status: "manual",
      deposit_amount: 0,
      total_amount: Number(r3.night_price || r3.price)
    },
    {
      complex_id: complexId,
      resource_id: r3.id,
      date_key: today,
      time_slot: "21:00",
      client_name: "Sofía Martínez",
      client_phone: "11 3981-2244",
      balance_method: "Efectivo",
      extras_json: ["Alquiler de paletas"],
      status: "paid",
      deposit_amount: Math.round((Number(r3.night_price || r3.price) + 3000) * 0.3),
      total_amount: Number(r3.night_price || r3.price) + 3000
    }
  ]);
}

async function seedDemoResourcesAndExtras(complexId) {
  const { data: resRows } = await supabase
    .from("resources")
    .insert([
      {
        complex_id: complexId,
        name: "Cancha 1 · Fútbol 5 Techada",
        description: "Césped sintético profesional · Iluminación LED",
        price: 24000,
        night_price: 28000
      },
      {
        complex_id: complexId,
        name: "Cancha 2 · Fútbol 5 Descubierta",
        description: "Césped sintético · Ideal tarde/noche",
        price: 20000,
        night_price: 24000
      },
      {
        complex_id: complexId,
        name: "Cancha 3 · Pádel Blindex",
        description: "Paredes de vidrio · Alquiler de paletas disponible",
        price: 18000,
        night_price: 21000
      }
    ])
    .select("*");

  if (resRows && resRows.length >= 3) {
    await supabase.from("extras").insert([
      { complex_id: complexId, resource_id: resRows[0].id, name: "Pelota y pecheras", price: 2000 },
      { complex_id: complexId, resource_id: resRows[2].id, name: "Alquiler de paletas", price: 3000 }
    ]);
    await seedDemoBookingsForToday(complexId, resRows);
  }
}

async function ensurePublicDemoClub() {
  const { data: existing } = await supabase
    .from("complexes")
    .select("*")
    .eq("slug", "demo-club")
    .maybeSingle();

  if (existing) {
    const today = new Date().toISOString().slice(0, 10);
    const { data: todayRows } = await supabase
      .from("bookings")
      .select("id")
      .eq("complex_id", existing.id)
      .eq("date_key", today)
      .limit(1);

    if (!todayRows || todayRows.length === 0) {
      const { data: resRows } = await supabase
        .from("resources")
        .select("id, name, price, night_price")
        .eq("complex_id", existing.id)
        .order("created_at", { ascending: true });
      await seedDemoBookingsForToday(existing.id, resRows);
    }
    return existing;
  }

  const { data: created, error } = await supabase
    .from("complexes")
    .insert({
      slug: "demo-club",
      owner_email: "demo@reservafacil.app",
      owner_password_hash: hashPassword("demo123"),
      ...DEMO_CLUB_DEFAULTS
    })
    .select("*")
    .single();

  if (error) throw error;
  await seedDemoResourcesAndExtras(created.id);
  return created;
}

async function resetPublicDemoClub() {
  const demo = await ensurePublicDemoClub();
  await supabase.from("complexes").update(DEMO_CLUB_DEFAULTS).eq("id", demo.id);
  await Promise.all([
    supabase.from("bookings").delete().eq("complex_id", demo.id),
    supabase.from("closures").delete().eq("complex_id", demo.id),
    supabase.from("extras").delete().eq("complex_id", demo.id),
    supabase.from("resources").delete().eq("complex_id", demo.id)
  ]);
  await seedDemoResourcesAndExtras(demo.id);
  return demo;
}

app.post("/api/demo/reset", async (req, res) => {
  try {
    await resetPublicDemoClub();
    res.json({ ok: true });
  } catch (err) {
    console.error("Demo reset error:", err);
    res.status(500).json({ error: "No se pudo reiniciar la demo" });
  }
});

// ==========================================
// 0. Autenticación de dueños y Multi-complejo
// ==========================================
app.post("/api/auth/demo", async (req, res) => {
  try {
    const demoComplex = await ensurePublicDemoClub();
    const token = createSessionToken({
      complexId: demoComplex.id,
      slug: demoComplex.slug,
      email: demoComplex.owner_email
    });
    res.json({ token, slug: demoComplex.slug });
  } catch (err) {
    console.error("Demo auth error:", err);
    res.status(500).json({ error: "No se pudo abrir la demo" });
  }
});

const ACTIVATION_CODE = process.env.ACTIVATION_CODE || "RF-2026";
const PLAN_PRICES = {
  monthly: { label: "Plan Complejo Mensual", amount: 40000, months: 1 },
  annual: { label: "Plan Complejo Anual (12 meses -20%)", amount: 32000 * 12, months: 12 }
};

// ==========================================
// 0b. Compra automática del Plan (Suscripción recurrente /preapproval)
// ==========================================
app.post("/api/plans/checkout", async (req, res) => {
  try {
    const { email, billingCycle } = req.body;
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cycle = billingCycle === "annual" ? "annual" : "monthly";
    const plan = PLAN_PRICES[cycle];

    if (!cleanEmail || !cleanEmail.includes("@")) {
      return res.status(400).json({ error: "Ingresá un email válido." });
    }

    if (!process.env.MP_PLATFORM_ACCESS_TOKEN) {
      return res.status(500).json({
        error: "Falta configurar MP_PLATFORM_ACCESS_TOKEN en el servidor (.env)."
      });
    }

    const code = "RF-" + crypto.randomBytes(3).toString("hex").toUpperCase();
    const prefRef = `plan_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`;

    const { error: insertErr } = await supabase.from("activation_codes").insert({
      code,
      email: cleanEmail,
      billing_cycle: cycle,
      amount: plan.amount,
      status: "pending",
      mp_preference_id: prefRef
    });

    if (insertErr) throw insertErr;

    const trialDays = 15;
    const startDate = new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000).toISOString();

    const mpRes = await fetch("https://api.mercadopago.com/preapproval", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.MP_PLATFORM_ACCESS_TOKEN}`
      },
      body: JSON.stringify({
        reason: `ReservaFácil · ${plan.label} (15 días gratis)`,
        external_reference: prefRef,
        payer_email: cleanEmail,
        auto_recurring: {
          frequency: plan.months,
          frequency_type: "months",
          start_date: startDate,
          transaction_amount: plan.amount,
          currency_id: "ARS"
        },
        back_url: `${process.env.PUBLIC_URL}/panel?plan=ok&ref=${prefRef}`,
        status: "pending"
      })
    });

    const mpData = await mpRes.json();
    if (!mpRes.ok || !mpData.init_point) {
      console.error("MP preapproval error:", mpData);
      return res.status(500).json({ error: "No se pudo crear la suscripción en Mercado Pago." });
    }

    await supabase
      .from("activation_codes")
      .update({ mp_payment_id: String(mpData.id) })
      .eq("mp_preference_id", prefRef);

    res.json({ initPoint: mpData.init_point });
  } catch (err) {
    console.error("Plan checkout error:", err);
    res.status(500).json({ error: "No se pudo iniciar la suscripción." });
  }
});

app.post("/api/plans/webhook", async (req, res) => {
  try {
    const id = req.body?.data?.id || req.query["data.id"];
    const type = req.body?.type || req.query.topic;

    if (
      (type === "subscription_preapproval" || type === "preapproval") &&
      id &&
      process.env.MP_PLATFORM_ACCESS_TOKEN
    ) {
      const mpRes = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(id)}`, {
        headers: { Authorization: `Bearer ${process.env.MP_PLATFORM_ACCESS_TOKEN}` }
      });
      const preapproval = await mpRes.json();

      if (preapproval.external_reference) {
        if (preapproval.status === "authorized") {
          await supabase
            .from("activation_codes")
            .update({ status: "paid", mp_payment_id: String(id) })
            .eq("mp_preference_id", preapproval.external_reference)
            .eq("status", "pending");

          const { data: codeRow } = await supabase
            .from("activation_codes")
            .select("used_by_complex_id")
            .eq("mp_preference_id", preapproval.external_reference)
            .maybeSingle();

          if (codeRow?.used_by_complex_id) {
            await supabase
              .from("complexes")
              .update({ subscription_status: "active" })
              .eq("id", codeRow.used_by_complex_id);
          }
        } else if (preapproval.status === "paused" || preapproval.status === "cancelled") {
          const { data: codeRow } = await supabase
            .from("activation_codes")
            .select("used_by_complex_id")
            .eq("mp_preference_id", preapproval.external_reference)
            .maybeSingle();

          if (codeRow?.used_by_complex_id) {
            await supabase
              .from("complexes")
              .update({ subscription_status: "suspended" })
              .eq("id", codeRow.used_by_complex_id);
          }
        }
      }
    }
    res.sendStatus(200);
  } catch (err) {
    console.error("Plan webhook error:", err);
    res.sendStatus(500);
  }
});

app.post("/api/plans/verify-return", async (req, res) => {
  try {
    const { ref, preapprovalId } = req.body;
    if (!ref) return res.status(400).json({ error: "Falta referencia" });

    const { data: row } = await supabase
      .from("activation_codes")
      .select("*")
      .eq("mp_preference_id", ref)
      .maybeSingle();

    if (!row) return res.status(404).json({ error: "Suscripción no encontrada" });

    const mpId = preapprovalId || row.mp_payment_id;
    if (row.status === "pending" && mpId && process.env.MP_PLATFORM_ACCESS_TOKEN) {
      const mpRes = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(mpId)}`, {
        headers: { Authorization: `Bearer ${process.env.MP_PLATFORM_ACCESS_TOKEN}` }
      });
      const preapproval = await mpRes.json();

      if (preapproval.status === "authorized") {
        await supabase
          .from("activation_codes")
          .update({ status: "paid", mp_payment_id: String(preapproval.id) })
          .eq("id", row.id);
        row.status = "paid";
      }
    }

    if (row.status === "pending") {
      return res.status(402).json({ error: "La suscripción todavía no fue autorizada." });
    }

    res.json({ code: row.code, email: row.email, status: row.status });
  } catch (err) {
    console.error("Plan verify error:", err);
    res.status(500).json({ error: "Error verificando la suscripción" });
  }
});

app.post("/api/auth/register", async (req, res) => {
  try {
    const { businessName, address, slug, email, password, activationCode } = req.body;
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanSlug = slugify(slug || businessName);
    const cleanCode = String(activationCode || "").trim().toUpperCase();

    let paidCodeRow = null;
    if (cleanCode !== ACTIVATION_CODE.toUpperCase()) {
      const { data: codeRow } = await supabase
        .from("activation_codes")
        .select("*")
        .eq("code", cleanCode)
        .eq("status", "paid")
        .maybeSingle();

      if (!codeRow) {
        return res.status(403).json({
          error: "Código de activación inválido o ya utilizado. Contratá tu plan para obtener uno."
        });
      }
      paidCodeRow = codeRow;
    }

    if (!businessName || !address || !cleanSlug || !cleanEmail || !password || password.length < 6) {
      return res.status(400).json({
        error: "Completá todos los campos (la contraseña debe tener al menos 6 caracteres)."
      });
    }

    const { data: existingSlug } = await supabase
      .from("complexes")
      .select("id")
      .eq("slug", cleanSlug)
      .maybeSingle();

    if (existingSlug) {
      return res.status(409).json({ error: `El link "${cleanSlug}" ya está en uso. Elegí otro.` });
    }

    const { data: existingEmail } = await supabase
      .from("complexes")
      .select("id")
      .eq("owner_email", cleanEmail)
      .maybeSingle();

    if (existingEmail) {
      return res.status(409).json({ error: "Ya existe una cuenta registrada con ese email." });
    }

    const { data: created, error } = await supabase
      .from("complexes")
      .insert({
        slug: cleanSlug,
        owner_email: cleanEmail,
        owner_password_hash: hashPassword(password),
        business_name: businessName.trim(),
        subtitle: "Turnos online · Confirmación inmediata con seña",
        address: address.trim(),
        open_hour: 9,
        close_hour: 23,
        slot_duration: 60,
        night_start_hour: 18,
        deposit_percent: 30,
        cancellation_policy: "La seña no se reintegra cancelando con menos de 6 hs de anticipación."
      })
      .select("*")
      .single();

    if (error) throw error;

    if (paidCodeRow) {
      await supabase
        .from("activation_codes")
        .update({ status: "used", used_by_complex_id: created.id })
        .eq("id", paidCodeRow.id);
    }

    await supabase.from("resources").insert({
      complex_id: created.id,
      name: "Cancha 1",
      description: "Espacio principal",
      price: 20000,
      night_price: 24000
    });

    const token = createSessionToken({
      complexId: created.id,
      slug: created.slug,
      email: created.owner_email
    });

    res.json({ token, slug: created.slug });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ error: "Error creando la cuenta del complejo" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const cleanEmail = String(email || "").trim().toLowerCase();

    if (!cleanEmail || !password) {
      return res.status(400).json({ error: "Ingresá email y contraseña." });
    }

    const { data: complex } = await supabase
      .from("complexes")
      .select("*")
      .eq("owner_email", cleanEmail)
      .maybeSingle();

    if (!complex) {
      return res.status(401).json({ error: "Email o contraseña incorrectos." });
    }

    // Si es el complejo demo inicial sin contraseña asignada aún, la configura en el primer ingreso
    if (!complex.owner_password_hash) {
      if (password.length < 6) {
        return res.status(400).json({ error: "La contraseña debe tener al menos 6 caracteres." });
      }
      await supabase
        .from("complexes")
        .update({ owner_password_hash: hashPassword(password) })
        .eq("id", complex.id);
    } else if (!verifyPassword(password, complex.owner_password_hash)) {
      return res.status(401).json({ error: "Email o contraseña incorrectos." });
    }

    if (complex.subscription_status === "suspended") {
      return res.status(403).json({
        error: "Tu suscripción está pausada o vencida. Reactivá tu plan para ingresar."
      });
    }

    const token = createSessionToken({
      complexId: complex.id,
      slug: complex.slug,
      email: complex.owner_email
    });

    res.json({ token, slug: complex.slug });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Error iniciando sesión" });
  }
});

// ==========================================
// 1. OAuth de Mercado Pago
// ==========================================
app.get("/api/mp/connect", (req, res) => {
  const { token } = req.query;
  const session = verifySessionToken(token);
  if (!session || !session.complexId) {
    return res.status(401).send("Sesión inválida. Iniciá sesión en el panel primero.");
  }

  const authUrl = new URL("https://auth.mercadopago.com.ar/authorization");
  authUrl.searchParams.set("client_id", process.env.MP_CLIENT_ID);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("platform_id", "mp");
  authUrl.searchParams.set("state", session.complexId);
  authUrl.searchParams.set("redirect_uri", process.env.MP_REDIRECT_URI);

  res.redirect(authUrl.toString());
});

app.get("/api/mp/callback", async (req, res) => {
  try {
    const { code, state: complexId } = req.query;
    if (!code || !complexId) return res.redirect("/panel?mp=error");

    const tokenRes = await fetch("https://api.mercadopago.com/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: process.env.MP_CLIENT_ID,
        client_secret: process.env.MP_CLIENT_SECRET,
        grant_type: "authorization_code",
        code,
        redirect_uri: process.env.MP_REDIRECT_URI
      })
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      console.error("Error OAuth MP:", tokenData);
      return res.redirect("/panel?mp=error");
    }

    const expiresAt = tokenData.expires_in
      ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString()
      : null;

    await supabase
      .from("complexes")
      .update({
        mp_user_id: String(tokenData.user_id || ""),
        mp_access_token: tokenData.access_token,
        mp_refresh_token: tokenData.refresh_token || null,
        mp_token_expires_at: expiresAt
      })
      .eq("id", complexId);

    res.redirect("/panel?mp=conectado");
  } catch (err) {
    console.error("Error en /api/mp/callback:", err);
    res.redirect("/panel?mp=error");
  }
});

app.post("/api/mp/disconnect", requireOwnerAuth, async (req, res) => {
  try {
    const { error } = await supabase
      .from("complexes")
      .update({
        mp_user_id: null,
        mp_access_token: null,
        mp_refresh_token: null,
        mp_token_expires_at: null
      })
      .eq("id", req.owner.complexId);

    if (error) throw error;
    res.json({ ok: true });
  } catch (err) {
    console.error("Error desvinculando MP:", err);
    res.status(500).json({ error: "No se pudo desvincular Mercado Pago" });
  }
});

// ==========================================
// 2. Endpoints públicos (Página de reservas)
// ==========================================
app.get("/api/complex/:slug", async (req, res) => {
  try {
    const { slug } = req.params;
    const { dateKey } = req.query;

    if (slug === "demo-club") {
      await ensurePublicDemoClub();
    }

    const { data: complex, error: cErr } = await supabase
      .from("complexes")
      .select(
        "id, slug, business_name, subtitle, address, open_hour, close_hour, open_days, slot_duration, night_start_hour, deposit_percent, whatsapp, cancellation_policy, mp_access_token, subscription_status"
      )
      .eq("slug", slug)
      .single();

    if (cErr || !complex) {
      return res.status(404).json({ error: "Complejo no encontrado" });
    }

    if (complex.subscription_status === "suspended") {
      return res.status(403).json({ error: "Este complejo tiene la suscripción pausada temporalmente." });
    }

    const mpConnected = Boolean(complex.mp_access_token);
    delete complex.mp_access_token;

    const [{ data: resources }, { data: extras }, { data: closures }] = await Promise.all([
      supabase.from("resources").select("*").eq("complex_id", complex.id).eq("active", true).order("created_at"),
      supabase.from("extras").select("*").eq("complex_id", complex.id).eq("active", true).order("created_at"),
      dateKey
        ? supabase.from("closures").select("*").eq("complex_id", complex.id).eq("date_key", dateKey)
        : Promise.resolve({ data: [] })
    ]);

    let occupied = [];
    if (dateKey) {
      const nowIso = new Date().toISOString();
      const { data: bookings } = await supabase
        .from("bookings")
        .select("resource_id, time_slot, status, expires_at")
        .eq("complex_id", complex.id)
        .eq("date_key", dateKey)
        .in("status", ["paid", "manual", "pending_payment"]);

      occupied = (bookings || []).filter(
        (b) => b.status !== "pending_payment" || (b.expires_at && b.expires_at > nowIso)
      );
    }

    res.json({
      complex: { ...complex, mpConnected },
      resources: resources || [],
      extras: extras || [],
      closures: closures || [],
      occupied
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
});

app.post("/api/bookings/checkout", async (req, res) => {
  try {
    const {
      complexId,
      resourceId,
      dateKey,
      times,
      clientName,
      clientPhone,
      balanceMethod,
      extrasNames,
      depositAmount,
      totalAmount,
      simulatePayment
    } = req.body;

    if (!complexId || !resourceId || !dateKey || !Array.isArray(times) || times.length === 0) {
      return res.status(400).json({ error: "Faltan datos obligatorios" });
    }

    const { data: complex } = await supabase
      .from("complexes")
      .select("slug, mp_access_token, subscription_status")
      .eq("id", complexId)
      .single();

    if (complex?.subscription_status === "suspended") {
      return res.status(403).json({
        error: "Este complejo tiene la suscripción pausada y no recibe reservas."
      });
    }

    const isDemoSimulation = Boolean(simulatePayment) && complex?.slug === "demo-club";
    const skipMp = isDemoSimulation || depositAmount <= 0;

    if (!skipMp && !complex?.mp_access_token) {
      return res.status(400).json({
        error: "Este complejo todavía no conectó su cuenta de Mercado Pago."
      });
    }

    const nowIso = new Date().toISOString();
    const { data: existing } = await supabase
      .from("bookings")
      .select("time_slot, status, expires_at")
      .eq("resource_id", resourceId)
      .eq("date_key", dateKey)
      .in("time_slot", times)
      .in("status", ["paid", "manual", "pending_payment"]);

    const conflict = (existing || []).find(
      (b) => b.status !== "pending_payment" || (b.expires_at && b.expires_at > nowIso)
    );
    if (conflict) {
      return res.status(409).json({ error: `El horario ${conflict.time_slot} ya está ocupado.` });
    }

    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    const groupRef = `bk_${Date.now()}`;

    const rowsToInsert = times.map((time, idx) => ({
      complex_id: complexId,
      resource_id: resourceId,
      date_key: dateKey,
      time_slot: time,
      client_name: clientName,
      client_phone: clientPhone,
      balance_method: balanceMethod,
      extras_json: idx === 0 ? extrasNames || [] : [],
      status: skipMp ? "paid" : "pending_payment",
      deposit_amount: idx === 0 ? depositAmount : 0,
      total_amount: idx === 0 ? totalAmount : 0,
      mp_preference_id: groupRef,
      mp_payment_id: isDemoSimulation ? "demo_simulado" : null,
      expires_at: skipMp ? null : expiresAt
    }));

    const { error: insertErr } = await supabase.from("bookings").insert(rowsToInsert);
    if (insertErr) {
      console.error(insertErr);
      return res.status(500).json({ error: "No se pudo registrar la reserva" });
    }

    if (skipMp) {
      return res.json({ confirmedDirectly: true, simulated: Boolean(simulatePayment) });
    }

    const ownerMpClient = new MercadoPagoConfig({
      accessToken: complex.mp_access_token
    });

    const baseReturnUrl = complex.slug
      ? `${process.env.PUBLIC_URL}/${encodeURIComponent(complex.slug)}`
      : `${process.env.PUBLIC_URL}/`;
    const preference = new Preference(ownerMpClient);
    const prefResponse = await preference.create({
      body: {
        items: [
          {
            title: `Seña de reserva (${dateKey} · ${times.join(", ")})`,
            quantity: 1,
            unit_price: Number(depositAmount),
            currency_id: "ARS"
          }
        ],
        external_reference: groupRef,
        back_urls: {
          success: `${baseReturnUrl}?pago=ok`,
          failure: `${baseReturnUrl}?pago=error`,
          pending: `${baseReturnUrl}?pago=pendiente`
        },
        auto_return: "approved",
        notification_url: `${process.env.PUBLIC_URL}/api/mp/webhook?complexId=${complexId}`
      }
    });

    res.json({
      initPoint: prefResponse.init_point,
      sandboxInitPoint: prefResponse.sandbox_init_point
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error creando el pago en Mercado Pago" });
  }
});

app.post("/api/mp/webhook", async (req, res) => {
  try {
    const { complexId } = req.query;
    const paymentId = req.body?.data?.id || req.query["data.id"];
    const topic = req.body?.type || req.query.topic;

    if (topic === "payment" && paymentId && complexId) {
      const { data: complex } = await supabase
        .from("complexes")
        .select("mp_access_token")
        .eq("id", complexId)
        .single();

      if (complex?.mp_access_token) {
        const ownerMpClient = new MercadoPagoConfig({
          accessToken: complex.mp_access_token
        });
        const paymentClient = new Payment(ownerMpClient);
        const payment = await paymentClient.get({ id: paymentId });

        if (payment.status === "approved" && payment.external_reference) {
          await supabase
            .from("bookings")
            .update({
              status: "paid",
              mp_payment_id: String(paymentId),
              expires_at: null
            })
            .eq("mp_preference_id", payment.external_reference);
        }
      }
    }

    res.sendStatus(200);
  } catch (err) {
    console.error("Webhook error:", err);
    res.sendStatus(500);
  }
});

app.post("/api/mp/verify-return", async (req, res) => {
  try {
    const { paymentId, externalReference } = req.body;
    if (!externalReference) return res.status(400).json({ error: "Falta externalReference" });

    const { data: rows } = await supabase
      .from("bookings")
      .select("*, complexes(business_name, whatsapp, mp_access_token), resources(name)")
      .eq("mp_preference_id", externalReference);

    if (!rows || rows.length === 0) {
      return res.status(404).json({ error: "Reserva no encontrada" });
    }

    const first = rows[0];
    if (first.status !== "paid" && paymentId && first.complexes?.mp_access_token) {
      const ownerMpClient = new MercadoPagoConfig({
        accessToken: first.complexes.mp_access_token
      });
      const paymentClient = new Payment(ownerMpClient);
      const payment = await paymentClient.get({ id: paymentId });

      if (payment.status === "approved") {
        await supabase
          .from("bookings")
          .update({
            status: "paid",
            mp_payment_id: String(paymentId),
            expires_at: null
          })
          .eq("mp_preference_id", externalReference);
      }
    }

    res.json({
      ok: true,
      clientName: first.client_name,
      resourceName: first.resources?.name || "",
      dateKey: first.date_key,
      times: rows.map((r) => r.time_slot).sort(),
      depositAmount: first.deposit_amount,
      totalAmount: first.total_amount,
      balanceMethod: first.balance_method,
      businessName: first.complexes?.business_name || "",
      whatsapp: first.complexes?.whatsapp || ""
    });
  } catch (err) {
    console.error("Verify return error:", err);
    res.status(500).json({ error: "Error verificando pago" });
  }
});

app.post("/api/mp/cancel-return", async (req, res) => {
  try {
    const { externalReference } = req.body;
    if (externalReference) {
      await supabase
        .from("bookings")
        .delete()
        .eq("mp_preference_id", externalReference)
        .eq("status", "pending_payment");
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("Cancel return error:", err);
    res.status(500).json({ error: "Error liberando turno" });
  }
});

// ==========================================
// 3. Endpoints protegidos del Panel del Dueño
// ==========================================
app.get("/api/admin/me", requireOwnerAuth, async (req, res) => {
  try {
    const complexId = req.owner.complexId;
    const { data: complex, error } = await supabase
      .from("complexes")
      .select("*")
      .eq("id", complexId)
      .single();

    if (error || !complex) {
      return res.status(404).json({ error: "Complejo no encontrado" });
    }

    const [{ data: resources }, { data: extras }, { data: bookings }, { data: closures }, { data: subCode }] =
      await Promise.all([
        supabase.from("resources").select("*").eq("complex_id", complexId).eq("active", true).order("created_at"),
        supabase.from("extras").select("*").eq("complex_id", complexId).eq("active", true).order("created_at"),
        supabase
          .from("bookings")
          .select("*")
          .eq("complex_id", complexId)
          .in("status", ["paid", "manual"]),
        supabase.from("closures").select("*").eq("complex_id", complexId),
        supabase
          .from("activation_codes")
          .select("mp_payment_id")
          .eq("used_by_complex_id", complexId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle()
      ]);

    res.json({
      complex: {
        ...complex,
        owner_password_hash: undefined,
        mp_access_token: undefined,
        mp_refresh_token: undefined,
        mpConnected: Boolean(complex.mp_access_token),
        hasActiveSubscription: Boolean(subCode?.mp_payment_id && subCode.mp_payment_id !== "manual_superadmin")
      },
      resources: resources || [],
      extras: extras || [],
      bookings: bookings || [],
      closures: closures || []
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error cargando datos del panel" });
  }
});

app.put("/api/admin/complex", requireOwnerAuth, async (req, res) => {
  try {
    const {
      business_name,
      address,
      subtitle,
      open_hour,
      close_hour,
      open_days,
      slot_duration,
      night_start_hour,
      deposit_percent,
      whatsapp,
      cancellation_policy
    } = req.body;

    const { error } = await supabase
      .from("complexes")
      .update({
        business_name,
        address,
        subtitle,
        open_hour,
        close_hour,
        open_days,
        slot_duration,
        night_start_hour,
        deposit_percent,
        whatsapp,
        cancellation_policy
      })
      .eq("id", req.owner.complexId);

    if (error) throw error;
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error actualizando configuración" });
  }
});

app.post("/api/admin/resources", requireOwnerAuth, async (req, res) => {
  try {
    const { name, description, price, night_price } = req.body;
    const { data, error } = await supabase
      .from("resources")
      .insert({ complex_id: req.owner.complexId, name, description, price, night_price })
      .select("*")
      .single();
    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error creando cancha" });
  }
});

app.put("/api/admin/resources/:id", requireOwnerAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, price, night_price } = req.body;
    const { error } = await supabase
      .from("resources")
      .update({ name, description, price, night_price })
      .eq("id", id)
      .eq("complex_id", req.owner.complexId);
    if (error) throw error;
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error actualizando cancha" });
  }
});

app.delete("/api/admin/resources/:id", requireOwnerAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { error } = await supabase
      .from("resources")
      .update({ active: false })
      .eq("id", id)
      .eq("complex_id", req.owner.complexId);
    if (error) throw error;
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error eliminando cancha" });
  }
});

app.post("/api/admin/extras", requireOwnerAuth, async (req, res) => {
  try {
    const { name, price, resource_id } = req.body;
    const { data, error } = await supabase
      .from("extras")
      .insert({ complex_id: req.owner.complexId, resource_id: resource_id || null, name, price })
      .select("*")
      .single();
    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error creando adicional" });
  }
});

app.delete("/api/admin/extras/:id", requireOwnerAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { error } = await supabase
      .from("extras")
      .update({ active: false })
      .eq("id", id)
      .eq("complex_id", req.owner.complexId);
    if (error) throw error;
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error eliminando adicional" });
  }
});

app.post("/api/admin/bookings/manual", requireOwnerAuth, async (req, res) => {
  try {
    const { rows } = req.body;
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ error: "Sin reservas para guardar" });
    }
    const safeRows = rows.map((r) => ({ ...r, complex_id: req.owner.complexId }));
    const { data, error } = await supabase.from("bookings").insert(safeRows).select("*");
    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error guardando bloqueo manual" });
  }
});

app.delete("/api/admin/bookings/:id", requireOwnerAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { error } = await supabase
      .from("bookings")
      .delete()
      .eq("id", id)
      .eq("complex_id", req.owner.complexId);
    if (error) throw error;
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error liberando turno" });
  }
});

app.post("/api/admin/closures", requireOwnerAuth, async (req, res) => {
  try {
    const { date_key, resource_id, reason } = req.body;
    const { data, error } = await supabase
      .from("closures")
      .insert({
        complex_id: req.owner.complexId,
        date_key,
        resource_id: resource_id || null,
        reason
      })
      .select("*")
      .single();
    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error creando cierre" });
  }
});

app.delete("/api/admin/closures/:id", requireOwnerAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { error } = await supabase
      .from("closures")
      .delete()
      .eq("id", id)
      .eq("complex_id", req.owner.complexId);
    if (error) throw error;
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error reabriendo fecha" });
  }
});

const PORT = process.env.PORT || 3000;

app.post("/api/subscription/cancel", requireOwnerAuth, async (req, res) => {
  try {
    const complexId = req.owner.complexId;
    const { data: subCode } = await supabase
      .from("activation_codes")
      .select("id, mp_payment_id")
      .eq("used_by_complex_id", complexId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (
      subCode?.mp_payment_id &&
      subCode.mp_payment_id !== "manual_superadmin" &&
      process.env.MP_PLATFORM_ACCESS_TOKEN
    ) {
      const mpRes = await fetch(
        `https://api.mercadopago.com/preapproval/${encodeURIComponent(subCode.mp_payment_id)}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.MP_PLATFORM_ACCESS_TOKEN}`
          },
          body: JSON.stringify({ status: "cancelled" })
        }
      );
      if (!mpRes.ok) {
        const mpErr = await mpRes.json().catch(() => ({}));
        console.error("MP cancel preapproval error:", mpErr);
        return res.status(500).json({ error: "No se pudo cancelar en Mercado Pago. Probá desde tu app de MP." });
      }
    }

    await supabase
      .from("complexes")
      .update({ subscription_status: "suspended" })
      .eq("id", complexId);

    res.json({ ok: true });
  } catch (err) {
    console.error("Cancel subscription error:", err);
    res.status(500).json({ error: "No se pudo cancelar la suscripción" });
  }
});

// ==========================================
// 4. Panel Superadmin (tus suscripciones y complejos)
// ==========================================
app.post("/api/superadmin/login", (req, res) => {
  const { password } = req.body;
  const expected = process.env.SUPERADMIN_PASSWORD || "superadmin2026";
  if (!password || password !== expected) {
    return res.status(401).json({ error: "Contraseña incorrecta" });
  }
  const token = createSessionToken({ role: "superadmin" });
  res.json({ token });
});

app.get("/api/superadmin/overview", requireSuperAdminAuth, async (req, res) => {
  try {
    const [{ data: complexes }, { data: codes }, { data: resources }, { data: bookings }] =
      await Promise.all([
        supabase
          .from("complexes")
          .select("id, slug, owner_email, business_name, address, mp_access_token, created_at")
          .order("created_at", { ascending: false }),
        supabase
          .from("activation_codes")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase.from("resources").select("id, complex_id").eq("active", true),
        supabase.from("bookings").select("id, complex_id").in("status", ["paid", "manual"])
      ]);

    const safeComplexes = (complexes || []).map((c) => ({
      id: c.id,
      slug: c.slug,
      owner_email: c.owner_email,
      business_name: c.business_name,
      address: c.address,
      mpConnected: Boolean(c.mp_access_token),
      resourcesCount: (resources || []).filter((r) => r.complex_id === c.id).length,
      bookingsCount: (bookings || []).filter((b) => b.complex_id === c.id).length,
      created_at: c.created_at
    }));

    res.json({
      complexes: safeComplexes,
      codes: codes || []
    });
  } catch (err) {
    console.error("Superadmin overview error:", err);
    res.status(500).json({ error: "Error cargando panel general" });
  }
});

app.post("/api/superadmin/codes", requireSuperAdminAuth, async (req, res) => {
  try {
    const { email, billingCycle, amount } = req.body;
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cycle = billingCycle === "annual" ? "annual" : "monthly";
    if (!cleanEmail) return res.status(400).json({ error: "Falta el email" });

    const code = "RF-" + crypto.randomBytes(3).toString("hex").toUpperCase();
    const { data, error } = await supabase
      .from("activation_codes")
      .insert({
        code,
        email: cleanEmail,
        billing_cycle: cycle,
        amount: Number(amount) || 0,
        status: "paid",
        mp_payment_id: "manual_superadmin"
      })
      .select("*")
      .single();

    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error("Create manual code error:", err);
    res.status(500).json({ error: "No se pudo crear el código" });
  }
});

app.delete("/api/superadmin/codes/:id", requireSuperAdminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { error } = await supabase
      .from("activation_codes")
      .delete()
      .eq("id", id)
      .neq("status", "used");
    if (error) throw error;
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete code error:", err);
    res.status(500).json({ error: "No se pudo eliminar el código" });
  }
});

app.get("/:slug", (req, res, next) => {
  const { slug } = req.params;
  if (!slug || slug.includes(".") || slug === "api") {
    return next();
  }
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
