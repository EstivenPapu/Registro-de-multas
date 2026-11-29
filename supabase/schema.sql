-- ============================================================
-- Registro de Multas · J.A.C
-- Supabase / Postgres schema (Parte 2)
--
-- Ejecutar UNA vez en: Supabase Dashboard → SQL Editor → New query → Run
-- Idempotente lo máximo posible; no borra datos salvo DROP explícito (no incluido).
-- ============================================================

-- gen_random_uuid() (pgcrypto). En Supabase suele estar ya; seguro dejarlo.
create extension if not exists pgcrypto;

-- ---------- helpers ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================
-- TABLAS
-- ============================================================

-- Personas (vecinos). `casa` es el número de casa (único, >0).
create table if not exists public.personas (
  id          uuid primary key default gen_random_uuid(),
  casa        integer not null unique check (casa > 0),
  nombre      text not null check (length(trim(nombre)) > 0),
  contacto    text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Estados de multa.
do $$
begin
  if not exists (select 1 from pg_type where typname = 'multa_estado') then
    create type public.multa_estado as enum ('Pendiente', 'Pagado');
  end if;
end
$$;

-- Tipos de multa (definiciones reutilizables). `motivo` + `valor` (COP) viven aquí.
create table if not exists public.tipos_multa (
  id          uuid primary key default gen_random_uuid(),
  motivo      text not null check (length(trim(motivo)) > 0),
  valor       integer not null check (valor >= 0),
  descripcion text,
  activa      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Multas = ASIGNACIONES a una persona de un tipo. (motivo/valor se leen de tipos_multa.)
create table if not exists public.multas (
  id            uuid primary key default gen_random_uuid(),
  persona_id    uuid not null references public.personas(id) on delete cascade,
  tipo_multa_id uuid not null references public.tipos_multa(id) on delete restrict,
  fecha         date not null default current_date,
  estado        public.multa_estado not null default 'Pendiente',
  notas         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists multas_persona_id_idx    on public.multas(persona_id);
create index if not exists multas_estado_idx        on public.multas(estado);
create index if not exists multas_tipo_multa_id_idx on public.multas(tipo_multa_id);

-- Roles de acceso.
do $$
begin
  if not exists (select 1 from pg_type where typname = 'acceso_rol') then
    create type public.acceso_rol as enum ('admin');
  end if;
end
$$;

-- Accesos (personas administrativas que pueden entrar al panel J.A.C).
-- Se cruza por `email` con el usuario autenticado de Supabase Auth.
-- NOTA: crear la cuenta de auth se hace en Supabase Auth (Dashboard/Admin API);
-- esta tabla decide qué usuario autenticado puede administrar.
create table if not exists public.accesos (
  id          uuid primary key default gen_random_uuid(),
  email       text not null unique check (email = lower(email) and position('@' in email) > 1),
  rol         public.acceso_rol not null default 'admin',
  activo      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------- triggers updated_at ----------
drop trigger if exists personas_set_updated_at on public.personas;
create trigger personas_set_updated_at before update on public.personas
  for each row execute function public.set_updated_at();

drop trigger if exists multas_set_updated_at on public.multas;
create trigger multas_set_updated_at before update on public.multas
  for each row execute function public.set_updated_at();

drop trigger if exists tipos_multa_set_updated_at on public.tipos_multa;
create trigger tipos_multa_set_updated_at before update on public.tipos_multa
  for each row execute function public.set_updated_at();

drop trigger if exists accesos_set_updated_at on public.accesos;
create trigger accesos_set_updated_at before update on public.accesos
  for each row execute function public.set_updated_at();

-- ============================================================
-- AUTORIZACIÓN (RLS)
-- ============================================================

-- ¿El usuario autenticado actual es admin activo?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.accesos a
    where a.activo
      and a.rol = 'admin'
      and lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- ¿El usuario autenticado actual tiene acceso activo? (admin)
create or replace function public.has_access()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.accesos a
    where a.activo
      and lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

alter table public.personas enable row level security;
alter table public.multas   enable row level security;
alter table public.tipos_multa enable row level security;
alter table public.accesos  enable row level security;

-- Todo acceso directo a tablas SOLO para admins activos. (CRUD admin.)

drop policy if exists personas_admin_all on public.personas;
create policy personas_admin_all on public.personas
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists multas_admin_all on public.multas;
create policy multas_admin_all on public.multas
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists tipos_multa_admin_all on public.tipos_multa;
create policy tipos_multa_admin_all on public.tipos_multa
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists accesos_admin_all on public.accesos;
create policy accesos_admin_all on public.accesos
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Sin políticas para `anon` sobre tablas: el público NO puede leer/escribir tablas.
-- El público solo puede usar la función `consultar_multas` (más abajo).

-- ============================================================
-- CONSULTA PÚBLICA (paz y salvo) sin exponer toda la tabla
-- ============================================================

-- Devuelve SOLO la casa consultada. No permite volcar toda la tabla.
-- SECURITY DEFINER + RLS cerrado en tablas.
create or replace function public.consultar_multas(p_casa integer)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select jsonb_build_object(
        'encontrado', true,
        'casa', pe.casa,
        'nombre', pe.nombre,
        'paz_y_salvo', not exists (
          select 1 from public.multas m
          join public.tipos_multa t on t.id = m.tipo_multa_id
          where m.persona_id = pe.id and m.estado = 'Pendiente' and t.activa
        ),
        'multas_pendientes', (
          select count(*) from public.multas m
          join public.tipos_multa t on t.id = m.tipo_multa_id
          where m.persona_id = pe.id and m.estado = 'Pendiente' and t.activa
        ),
        'total_pendiente', (
          select coalesce(sum(t.valor), 0) from public.multas m
          join public.tipos_multa t on t.id = m.tipo_multa_id
          where m.persona_id = pe.id and m.estado = 'Pendiente' and t.activa
        ),
        'multas', coalesce(
          (
            select jsonb_agg(
              jsonb_build_object(
                'motivo', t.motivo, 'fecha', m.fecha, 'valor', t.valor,
                'estado', m.estado, 'notas', m.notas, 'tipo_multa_id', m.tipo_multa_id
              ) order by m.fecha desc
            )
            from public.multas m
            join public.tipos_multa t on t.id = m.tipo_multa_id
            where m.persona_id = pe.id and t.activa
          ),
          '[]'::jsonb
        )
      )
      from public.personas pe
      where pe.casa = p_casa
    ),
    jsonb_build_object('encontrado', false, 'casa', p_casa)
  );
$$;

-- GRANT (acceso a la tabla) es SEPARADO de RLS (qué filas se ven).
-- Supabase puede no auto-exponer tablas SQL-creadas vía Data API; sin GRANT -> 42501 insufficient_privilege.
grant usage on schema public to authenticated, anon, service_role;
grant select, insert, update, delete on public.personas  to authenticated, service_role;
grant select, insert, update, delete on public.multas    to authenticated, service_role;
grant select, insert, update, delete on public.tipos_multa to authenticated, service_role;
grant select, insert, update, delete on public.accesos   to authenticated, service_role;  -- `anon` NO en accesos
revoke execute on function public.consultar_multas(integer) from public;
grant execute on function public.consultar_multas(integer) to anon, authenticated, service_role;  -- consulta pública intencional
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;
revoke execute on function public.has_access() from public, anon;
grant execute on function public.has_access() to authenticated, service_role;

-- PRIVACIDAD:
-- El público puede llamar consultar_multas(N) para CUALQUIER N (no hay login público),
-- igual que tu app actual, pero no puede listar toda `personas`/`multas`.
-- Si no quieres exponer el nombre del propietario, quita `'nombre', pe.nombre,`
-- y deja que la app no muestre "Propietario".
