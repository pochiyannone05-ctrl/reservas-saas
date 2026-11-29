-- Esquema SQL para ejecutar en el SQL Editor de Supabase

create extension if not exists "pgcrypto";

-- 1. Complejos / Negocios (multi-cliente)
create table if not exists complexes (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  owner_email text not null,
  owner_password_hash text,
  business_name text not null,
  subtitle text default '',
  address text not null,
  open_hour int not null default 9,
  close_hour int not null default 23,
  open_days jsonb default '[0,1,2,3,4,5,6]'::jsonb,
  slot_duration int not null default 60,
  night_start_hour int,
  deposit_percent int not null default 30,
  whatsapp text default '',
  cancellation_policy text default '',
  mp_user_id text,
  mp_access_token text,
  mp_refresh_token text,
  mp_token_expires_at timestamptz,
  subscription_status text not null default 'active',
  created_at timestamptz default now()
);

-- 2. Canchas o espacios
create table if not exists resources (
  id uuid primary key default gen_random_uuid(),
  complex_id uuid not null references complexes(id) on delete cascade,
  name text not null,
  description text default '',
  price int not null default 0,
  night_price int not null default 0,
  active boolean not null default true,
  created_at timestamptz default now()
);

-- 3. Extras / Adicionales
create table if not exists extras (
  id uuid primary key default gen_random_uuid(),
  complex_id uuid not null references complexes(id) on delete cascade,
  resource_id uuid references resources(id) on delete cascade,
  name text not null,
  price int not null default 0,
  active boolean not null default true,
  created_at timestamptz default now()
);

-- 4. Reservas y bloqueos
create table if not exists bookings (
  id uuid primary key default gen_random_uuid(),
  complex_id uuid not null references complexes(id) on delete cascade,
  resource_id uuid not null references resources(id) on delete cascade,
  date_key text not null,          -- formato YYYY-MM-DD
  time_slot text not null,         -- formato HH:MM
  client_name text not null,
  client_phone text default '',
  balance_method text default '',  -- 'Efectivo' | 'Transferencia'
  extras_json jsonb default '[]'::jsonb,
  status text not null check (status in ('pending_payment', 'paid', 'manual', 'cancelled')),
  deposit_amount int not null default 0,
  total_amount int not null default 0,
  mp_preference_id text,
  mp_payment_id text,
  expires_at timestamptz,          -- bloqueo temporal de 10 min mientras paga
  created_at timestamptz default now()
);

-- Evita reservas dobles confirmadas en la misma cancha, día y horario
create unique index if not exists unique_active_slot
  on bookings (resource_id, date_key, time_slot)
  where status in ('paid', 'manual');

-- 5. Días cerrados o mantenimiento
create table if not exists closures (
  id uuid primary key default gen_random_uuid(),
  complex_id uuid not null references complexes(id) on delete cascade,
  date_key text not null,
  resource_id uuid references resources(id) on delete cascade, -- null = todo el complejo
  reason text not null,
  created_at timestamptz default now()
);

-- 6. Códigos de activación por compra de suscripción
create table if not exists activation_codes (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  email text not null,
  billing_cycle text not null default 'monthly',
  amount int not null default 0,
  status text not null default 'pending' check (status in ('pending', 'paid', 'used')),
  mp_preference_id text,
  mp_payment_id text,
  used_by_complex_id uuid references complexes(id) on delete set null,
  created_at timestamptz default now()
);

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
