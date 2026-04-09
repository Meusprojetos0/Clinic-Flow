-- ============================================================
-- Consultório Odontológico — Supabase Migration Script
-- Run this in your Supabase project:
--   Dashboard → SQL Editor → New query → paste → Run
-- ============================================================

-- Enable UUID extension (already enabled by default in Supabase)
create extension if not exists "uuid-ossp";

-- ============================================================
-- 1. professionals
-- ============================================================
create table if not exists professionals (
  id            serial primary key,
  name          text not null,
  specialty     text not null,
  work_start_time text not null default '08:00',
  work_end_time   text not null default '18:00',
  available_days  text not null default '1,2,3,4,5',
  buffer_minutes  integer not null default 15,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ============================================================
-- 2. patients
-- ============================================================
create table if not exists patients (
  id            serial primary key,
  full_name     text not null,
  phone         text not null,
  email         text,
  cpf           text,
  observations  text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ============================================================
-- 3. procedures
-- ============================================================
create table if not exists procedures (
  id                serial primary key,
  name              text not null,
  duration_minutes  integer not null default 60,
  price             double precision not null default 0,
  description       text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- ============================================================
-- 4. appointments
-- ============================================================
create table if not exists appointments (
  id               serial primary key,
  professional_id  integer not null references professionals(id) on delete restrict,
  patient_id       integer not null references patients(id) on delete restrict,
  procedure_id     integer not null references procedures(id) on delete restrict,
  date             text not null,       -- 'YYYY-MM-DD'
  start_time       text not null,       -- 'HH:MM'
  end_time         text not null,       -- 'HH:MM'
  status           text not null default 'scheduled',
                   -- values: scheduled | confirmed | in_progress | completed | cancelled
  notes            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- Index to speed up daily schedule queries
create index if not exists idx_appointments_date on appointments(date);
create index if not exists idx_appointments_professional_date on appointments(professional_id, date);

-- Prevent double-booking: unique constraint on (professional_id, date, start_time)
-- where status is not cancelled
create unique index if not exists idx_appointments_no_double_book
  on appointments(professional_id, date, start_time)
  where status <> 'cancelled';

-- ============================================================
-- 5. financial_records
-- ============================================================
create table if not exists financial_records (
  id               serial primary key,
  appointment_id   integer not null references appointments(id) on delete cascade,
  amount           double precision not null default 0,
  payment_status   text not null default 'pending',   -- pending | paid
  payment_date     text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists idx_financial_appointment on financial_records(appointment_id);

-- ============================================================
-- 6. blocks (schedule blocks)
-- ============================================================
create table if not exists blocks (
  id               serial primary key,
  professional_id  integer not null references professionals(id) on delete cascade,
  date             text not null,
  start_time       text not null,
  end_time         text not null,
  reason           text not null default 'other',  -- lunch | vacation | unavailable | other
  description      text,
  created_at       timestamptz not null default now()
);

create index if not exists idx_blocks_professional_date on blocks(professional_id, date);

-- ============================================================
-- Row Level Security (RLS)
-- ============================================================
-- Enable RLS on all tables
alter table professionals       enable row level security;
alter table patients            enable row level security;
alter table procedures          enable row level security;
alter table appointments        enable row level security;
alter table financial_records   enable row level security;
alter table blocks              enable row level security;

-- Policies: allow anon/authenticated to read and write
-- (Tighten these when you add authentication)

create policy "allow_all_professionals"     on professionals     for all using (true) with check (true);
create policy "allow_all_patients"          on patients          for all using (true) with check (true);
create policy "allow_all_procedures"        on procedures        for all using (true) with check (true);
create policy "allow_all_appointments"      on appointments      for all using (true) with check (true);
create policy "allow_all_financial_records" on financial_records for all using (true) with check (true);
create policy "allow_all_blocks"            on blocks            for all using (true) with check (true);

-- ============================================================
-- Enable Realtime for live calendar updates
-- ============================================================
-- Run this in the Supabase dashboard under Database → Replication
-- OR execute:
alter publication supabase_realtime add table appointments;
alter publication supabase_realtime add table financial_records;

-- ============================================================
-- Trigger: auto-update updated_at
-- ============================================================
create or replace function update_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_professionals_updated_at    before update on professionals    for each row execute function update_updated_at();
create trigger trg_patients_updated_at         before update on patients         for each row execute function update_updated_at();
create trigger trg_procedures_updated_at       before update on procedures       for each row execute function update_updated_at();
create trigger trg_appointments_updated_at     before update on appointments     for each row execute function update_updated_at();
create trigger trg_financial_records_updated_at before update on financial_records for each row execute function update_updated_at();

-- ============================================================
-- Trigger: auto-create financial_record when appointment is created
-- (mirrors the Express API logic)
-- ============================================================
create or replace function auto_create_financial_record()
returns trigger language plpgsql as $$
declare
  proc_price double precision;
begin
  select price into proc_price from procedures where id = new.procedure_id;
  insert into financial_records (appointment_id, amount, payment_status)
  values (new.id, coalesce(proc_price, 0), 'pending');
  return new;
end;
$$;

create trigger trg_appointment_create_financial
  after insert on appointments
  for each row
  execute function auto_create_financial_record();

-- ============================================================
-- Seed Data (same as current application)
-- ============================================================
-- Professionals
insert into professionals (name, specialty, work_start_time, work_end_time, available_days, buffer_minutes) values
  ('Dr. Carlos Mendes',  'Ortodontia',      '08:00', '18:00', '1,2,3,4,5',   15),
  ('Dr. Roberto Silva',  'Implantodontia',  '08:00', '16:00', '2,3,4,5,6',   20),
  ('Dra. Ana Lima',      'Clínico Geral',   '09:00', '17:00', '1,2,3,4,5',   10)
on conflict do nothing;

-- Patients
insert into patients (full_name, phone, email, cpf) values
  ('Carla Rodrigues',    '(11) 99999-1111', 'carla@email.com',   '111.222.333-44'),
  ('João Pereira',       '(11) 99999-2222', 'joao@email.com',    '222.333.444-55'),
  ('Maria Fernandes',    '(11) 99999-3333', 'maria@email.com',   '333.444.555-66'),
  ('Lucas Oliveira',     '(11) 99999-4444', 'lucas@email.com',   '444.555.666-77'),
  ('Ana Beatriz Costa',  '(11) 99999-5555', 'ana@email.com',     '555.666.777-88')
on conflict do nothing;

-- Procedures
insert into procedures (name, duration_minutes, price, description) values
  ('Limpeza Dental',        60,   250.00,  'Profilaxia e polimento dental'),
  ('Clareamento',           90,   800.00,  'Clareamento dental a laser'),
  ('Implante Dentário',    180,  3500.00,  'Implante de titânio'),
  ('Aparelho Ortodôntico',  60,  1200.00,  'Instalação de aparelho fixo'),
  ('Extração Simples',      45,   350.00,  'Extração de dente simples'),
  ('Restauração',           60,   400.00,  'Restauração em resina composta'),
  ('Tratamento de Canal',  120,  1500.00,  'Endodontia - canal radicular')
on conflict do nothing;
