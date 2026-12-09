-- Mensaje G (contrato v0.3): asesor asignado o cambiado después de que el proyecto está en Operflow.
-- La bandeja arma el cuerpo al enviar (correo del asesor actual, o null si quedó sin asesor).
alter table public.mensajes_operflow drop constraint mensajes_operflow_mensaje_check;
alter table public.mensajes_operflow
  add constraint mensajes_operflow_mensaje_check check (mensaje in ('A', 'C', 'E', 'F', 'G'));
alter table public.eventos_integracion drop constraint eventos_integracion_mensaje_check;
alter table public.eventos_integracion
  add constraint eventos_integracion_mensaje_check check (mensaje in ('A', 'B', 'C', 'D', 'E', 'F', 'G'));

create or replace function public.encolar_mensaje_g() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- Solo si el lead ya tiene (o va a tener) proyecto en Operflow: hay un A que no se canceló.
  -- Si ya hay un G esperando, ese mismo llevará el asesor actual (se arma al enviar).
  if exists (select 1 from public.mensajes_operflow m where m.lead_id = new.id and m.mensaje = 'A' and m.estado <> 'cancelado')
     and not exists (select 1 from public.mensajes_operflow m where m.lead_id = new.id and m.mensaje = 'G' and m.estado = 'pendiente') then
    insert into public.mensajes_operflow (lead_id, mensaje) values (new.id, 'G');
  end if;
  return null;
end;
$$;
revoke all on function public.encolar_mensaje_g() from public, anon, authenticated;

create trigger leads_encolar_g
  after update of asesor_id on public.leads
  for each row when (new.asesor_id is distinct from old.asesor_id)
  execute function public.encolar_mensaje_g();
