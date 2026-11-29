-- ============================================================
-- OPCIONAL: datos de EJEMPLO (no son personas reales de tu barrio).
-- Ejecuta DESPUÉS de schema.sql. Bórralos/reemplázalos con datos reales.
-- ============================================================

insert into public.personas (casa, nombre, contacto) values
  (15, 'Juan Pérez (ejemplo)', null),
  (27, 'María Gómez (ejemplo)', null),
  (32, 'Carlos Rodríguez (ejemplo)', null)
on conflict (casa) do nothing;

-- Tipos de multa reutilizables.
insert into public.tipos_multa (motivo, valor) values
  ('Jornada de aseo', 12000),
  ('Asamblea general', 12000),
  ('Actividad comunitaria', 12000)
on conflict do nothing;

-- Asignaciones (multas) -> tipo.
insert into public.multas (persona_id, tipo_multa_id, fecha, estado)
select p.id, t.id, date '2026-08-15', 'Pendiente'::public.multa_estado
from public.personas p cross join public.tipos_multa t
where p.casa = 15 and t.motivo = 'Jornada de aseo';

insert into public.multas (persona_id, tipo_multa_id, fecha, estado)
select p.id, t.id, v.fecha, 'Pendiente'::public.multa_estado
from public.personas p
join public.tipos_multa t on t.motivo = v.motivo
cross join (values
  ('Jornada de aseo', date '2026-08-15'),
  ('Asamblea general', date '2026-08-30'),
  ('Actividad comunitaria', date '2026-09-05')
) as v(motivo, fecha)
where p.casa = 27;

-- Acceso administrativo de EJEMPLO.
-- IMPORTANTE: crea también un usuario en Supabase Auth con ESTE correo
-- (Dashboard → Authentication → Users → Add user). El correo debe coincidir.
insert into public.accesos (email, rol, activo) values
  ('admin@ejemplo.com', 'admin', true)
on conflict (email) do nothing;
