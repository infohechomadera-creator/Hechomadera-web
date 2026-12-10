-- Medidas antes de diseñar (decisión de Alberto, 2026-12-10). Contrato v0.4, ver docs/CONTRATO-INTEGRACION.md.
--  1. El saldo ya no se habilita al medir: se habilita cuando Operflow avisa que Control de calidad quedó
--     terminada, o cuando gerencia lo habilita a mano. Columna nueva: leads.saldo_habilitado_at.
--  2. El saldo se calcula con el valor corregido por gerencia (valor_final_medido) o, si no hay, con el
--     valor de la propuesta (valor_final), que ya sale con medidas reales.
--  3. Proyectos con el orden viejo: `valor_aceptado` sigue habilitando el saldo.
-- Para revertir: volver a correr monto_esperado (20261119000300), proteger_campos_lead,
-- registrar_aviso_operflow y poner_valor_final (20261130000100);
-- drop function public.habilitar_saldo(uuid, uuid), public.saldo_por_calidad(uuid); y quitar la columna.

-- 1 ── Columna ──────────────────────────────────────────────────────────────
alter table public.leads add column saldo_habilitado_at timestamptz;
-- Los que ya tenían el valor con medidas aceptado conservan su saldo cobrable.
update public.leads set saldo_habilitado_at = now() where valor_final_medido is not null;

-- 2 ── Lo que falta pagar de un tipo ─────────────────────────────────────────
create or replace function public.monto_esperado(p_lead uuid, p_tipo public.tipo_orden) returns bigint
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_lead  public.leads;
  v_datos jsonb;
  v_pct   numeric;
  v_d     bigint := public.pagado_neto(p_lead, 'diseno');
  v_a     bigint := public.pagado_neto(p_lead, 'anticipo');
  v_s     bigint := public.pagado_neto(p_lead, 'saldo');
begin
  select * into v_lead from public.leads where id = p_lead;
  if not found then return null; end if;
  select pv.datos into v_datos from public.precios_vigentes pv where pv.ciudad = v_lead.ciudad;

  if p_tipo = 'diseno' then
    return nullif((v_datos -> 'valor_diseno' ->> v_lead.producto)::bigint, 0) - v_d;
  elsif p_tipo = 'anticipo' then
    v_pct := (v_datos ->> 'anticipo_pct')::numeric;
    if v_lead.valor_final is null or v_pct is null then return null; end if;
    return round(v_lead.valor_final::numeric * v_pct / 100)::bigint - v_d - v_a;
  elsif p_tipo = 'saldo' then
    if v_lead.saldo_habilitado_at is null then return null; end if;
    return coalesce(v_lead.valor_final_medido, v_lead.valor_final) - v_d - v_a - v_s;
  end if;
  return null;
end;
$$;

-- 3 ── Reglas del lead: la columna nueva solo la cambia el sistema ───────────
create or replace function public.proteger_campos_lead() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.actualizado_at := now();
  if auth.uid() is null then
    return new; -- el servidor (llave secreta) y las funciones del sistema
  end if;
  -- Para todos con sesión, también gerencia: dinero, Operflow y enlace de pago solo los cambia el sistema.
  if new.pago_estado is distinct from old.pago_estado
     or new.pago_token is distinct from old.pago_token
     or new.valor_final is distinct from old.valor_final
     or new.valor_final_medido is distinct from old.valor_final_medido
     or new.saldo_habilitado_at is distinct from old.saldo_habilitado_at
     or new.operflow_proyecto_id is distinct from old.operflow_proyecto_id
     or new.operflow_etapa is distinct from old.operflow_etapa
     or new.operflow_estado is distinct from old.operflow_estado
     or new.operflow_url_propuesta is distinct from old.operflow_url_propuesta
     or new.operflow_etapa_clave is distinct from old.operflow_etapa_clave
     or new.operflow_etapa_orden is distinct from old.operflow_etapa_orden
     or new.operflow_etapa_estado is distinct from old.operflow_etapa_estado
     or new.operflow_url_render is distinct from old.operflow_url_render
     or new.operflow_render_vence_en is distinct from old.operflow_render_vence_en
     or new.operflow_propuesta_vence_en is distinct from old.operflow_propuesta_vence_en
     or new.operflow_anticipo is distinct from old.operflow_anticipo
     or new.operflow_ajuste_id is distinct from old.operflow_ajuste_id
     or new.operflow_url_ajuste is distinct from old.operflow_url_ajuste
     or new.operflow_valor_ajustado is distinct from old.operflow_valor_ajustado
     or new.operflow_ajuste_estado is distinct from old.operflow_ajuste_estado
     or new.operflow_ajuste_vence_en is distinct from old.operflow_ajuste_vence_en
     or new.operflow_aviso_at is distinct from old.operflow_aviso_at
     or new.operflow_valor_at is distinct from old.operflow_valor_at
     or (new.estado is distinct from old.estado
         and (new.estado not in ('nuevo', 'contactado', 'perdido')
              or old.estado not in ('nuevo', 'contactado', 'perdido'))) then
    raise exception 'Ese dato del lead lo cambia solo el sistema' using errcode = '42501';
  end if;
  if not public.es_gerencia() then
    if new.rango_min is distinct from old.rango_min
       or new.rango_max is distinct from old.rango_max
       or new.configuracion is distinct from old.configuracion
       or new.cliente_id is distinct from old.cliente_id
       or new.producto is distinct from old.producto
       or new.ciudad is distinct from old.ciudad
       or new.creado_at is distinct from old.creado_at then
      raise exception 'Solo gerencia o el sistema pueden cambiar ese dato del lead' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- 4 ── Habilitar el saldo ───────────────────────────────────────────────────
-- Por calidad terminada (aviso de Operflow). Devuelve qué avisar: 'saldo_listo', 'saldo_negativo',
-- 'revisar_aviso' o null si no hay nada que hacer.
create function public.saldo_por_calidad(p_lead uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_lead  public.leads;
  v_falta bigint;
begin
  select * into v_lead from public.leads where id = p_lead for update;
  if not found or v_lead.saldo_habilitado_at is not null or v_lead.pago_estado = 'saldo'
     or v_lead.estado = 'no_aprobo' or coalesce(v_lead.operflow_estado, '') in ('cancelado', 'no_aprobado', 'entregado') then
    return null;
  end if;
  -- La web todavía no tiene el anticipo completo (por ejemplo, se anotó solo en Operflow), o en el orden
  -- viejo el cliente no ha respondido el valor con medidas: el saldo espera y gerencia lo revisa.
  if v_lead.pago_estado <> 'anticipo' or v_lead.operflow_ajuste_estado = 'por_responder' then
    return 'revisar_aviso';
  end if;
  update public.leads set saldo_habilitado_at = now() where id = p_lead;
  v_falta := public.monto_esperado(p_lead, 'saldo');
  if v_falta is null or v_falta <= 0 then
    insert into public.actividades (lead_id, autor_id, tipo, detalle)
    values (p_lead, null, 'pago', 'La cocina pasó calidad, pero no queda saldo por cobrar: el cliente ya pagó el valor o más. Revisar.');
    return 'saldo_negativo';
  end if;
  insert into public.actividades (lead_id, autor_id, tipo, detalle)
  values (p_lead, null, 'pago', 'Pasó el control de calidad: se habilitó el saldo de ' || public.pesos_texto(v_falta) || '.');
  return 'saldo_listo';
end;
$$;

-- A mano, solo gerencia (por ejemplo, un proyecto que no está en Operflow).
create function public.habilitar_saldo(p_lead uuid, p_autor uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_lead  public.leads;
  v_falta bigint;
begin
  if not public.puede_actuar(p_autor, p_lead, true) then
    return jsonb_build_object('ok', false, 'motivo', 'no_autorizado');
  end if;
  select * into v_lead from public.leads where id = p_lead for update;
  if not found then return jsonb_build_object('ok', false, 'motivo', 'no_existe'); end if;
  if v_lead.saldo_habilitado_at is not null then return jsonb_build_object('ok', true); end if;
  if v_lead.pago_estado <> 'anticipo' or v_lead.estado = 'no_aprobo'
     or coalesce(v_lead.operflow_estado, '') in ('cancelado', 'no_aprobado', 'entregado')
     or v_lead.operflow_ajuste_estado = 'por_responder' then
    return jsonb_build_object('ok', false, 'motivo', 'estado');
  end if;
  v_falta := coalesce(v_lead.valor_final_medido, v_lead.valor_final)
             - public.pagado_neto(p_lead, 'diseno') - public.pagado_neto(p_lead, 'anticipo') - public.pagado_neto(p_lead, 'saldo');
  if v_falta is null or v_falta <= 0 then
    return jsonb_build_object('ok', false, 'motivo', 'saldo_cero');
  end if;
  update public.leads set saldo_habilitado_at = now() where id = p_lead;
  insert into public.actividades (lead_id, autor_id, tipo, detalle)
  values (p_lead, p_autor, 'pago', 'Gerencia habilitó a mano el saldo de ' || public.pesos_texto(v_falta) || '.');
  return jsonb_build_object('ok', true);
end;
$$;

-- 5 ── Avisos B de Operflow: calidad terminada habilita el saldo ────────────
create or replace function public.registrar_aviso_operflow(
  p_huella text, p_lead uuid, p_evento text, p_proyecto_id text, p_etapa text, p_estado text,
  p_fecha timestamptz, p_datos jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_lead      public.leads;
  v_d         jsonb := coalesce(p_datos, '{}'::jsonb);
  v_fecha     timestamptz := coalesce(p_fecha, now());
  v_es_valor  boolean := p_evento in ('propuesta_lista', 'valor_ajustado', 'valor_aceptado');
  v_valor     bigint := nullif(v_d ->> 'valor_final', '')::bigint;
  v_entregado boolean;
  v_cerrado   boolean;
  v_aplica    boolean := true;
  v_falta     bigint;
  v_alertas   text[] := '{}';
  v_cliente   text;
  v_cerrar    boolean := false;
  v_detalle   text;
  v_calidad   boolean := p_evento = 'etapa_cambiada' and p_datos ->> 'etapa_clave' = 'calidad' and p_estado = 'terminada';
  v_saldo     text;
begin
  if exists (select 1 from public.avisos_operflow where huella = p_huella) then
    return jsonb_build_object('ok', true, 'repetido', true);
  end if;
  select * into v_lead from public.leads where id = p_lead for update;
  if not found or v_lead.pago_estado = 'nada' then
    return jsonb_build_object('ok', false, 'motivo', 'lead_no_existe');
  end if;
  insert into public.avisos_operflow (huella, lead_id, evento) values (p_huella, p_lead, p_evento) on conflict do nothing;
  if not found then return jsonb_build_object('ok', true, 'repetido', true); end if;

  if (v_es_valor and v_lead.operflow_valor_at is not null and v_fecha < v_lead.operflow_valor_at)
     or (not v_es_valor and v_lead.operflow_aviso_at is not null and v_fecha < v_lead.operflow_aviso_at) then
    insert into public.actividades (lead_id, autor_id, tipo, detalle)
    values (p_lead, null, 'operflow', 'Operflow: llegó un aviso "' || left(p_evento, 40) || '" más viejo que el último; no cambió nada.');
    -- Un aviso de calidad terminada que llega tarde (reintento) igual habilita el saldo.
    v_saldo := case when v_calidad then public.saldo_por_calidad(p_lead) end;
    return jsonb_build_object('ok', true, 'viejo', v_saldo is null,
      'alertas', case when v_saldo in ('saldo_negativo', 'revisar_aviso') then jsonb_build_array(v_saldo) else '[]'::jsonb end,
      'cliente', case when v_saldo = 'saldo_listo' then v_saldo end);
  end if;

  v_entregado := coalesce(v_lead.operflow_estado = 'entregado', false);
  v_cerrado := coalesce(v_lead.operflow_estado in ('cancelado', 'no_aprobado'), false);
  -- Entregado es final. Cancelado y archivado solo cambian con "reactivado" (o un render nuevo del archivo).
  if v_entregado or (v_cerrado and p_evento not in ('reactivado', 'no_aprobado')) then
    v_aplica := false;
  end if;

  update public.leads
  set operflow_aviso_at = case when v_es_valor then operflow_aviso_at else v_fecha end,
      operflow_valor_at = case when v_es_valor then v_fecha else operflow_valor_at end,
      operflow_proyecto_id = coalesce(left(p_proyecto_id, 120), operflow_proyecto_id)
  where id = p_lead;

  if v_aplica then
    case p_evento
    when 'etapa_cambiada' then
      update public.leads
      set operflow_etapa = coalesce(left(p_etapa, 80), operflow_etapa),
          operflow_etapa_estado = coalesce(left(p_estado, 40), operflow_etapa_estado),
          operflow_etapa_clave = coalesce(left(v_d ->> 'etapa_clave', 40), operflow_etapa_clave),
          operflow_etapa_orden = coalesce((v_d ->> 'orden')::integer, operflow_etapa_orden),
          operflow_estado = coalesce(operflow_estado, 'en_curso')
      where id = p_lead;
      v_detalle := 'Operflow: etapa ' || coalesce(left(p_etapa, 80), '?') || coalesce(' · ' || left(p_estado, 40), '');
      if v_calidad then
        v_saldo := public.saldo_por_calidad(p_lead);
        if v_saldo = 'saldo_listo' then
          v_cliente := 'saldo_listo';
        elsif v_saldo is not null then
          v_alertas := array_append(v_alertas, v_saldo);
        end if;
      end if;

    when 'propuesta_lista' then
      update public.leads
      set valor_final = case when v_valor > 0 and pago_estado = 'diseno' and estado in ('diseno_pagado', 'propuesta_enviada')
                             then v_valor else valor_final end,
          estado = case when estado = 'diseno_pagado' then 'propuesta_enviada'::public.estado_lead else estado end,
          operflow_estado = coalesce(operflow_estado, 'en_curso'),
          operflow_url_propuesta = coalesce(v_d ->> 'url_propuesta', operflow_url_propuesta),
          operflow_url_render = coalesce(v_d ->> 'url_render', operflow_url_render),
          operflow_render_vence_en = coalesce((v_d ->> 'render_vence_en')::timestamptz, operflow_render_vence_en),
          operflow_propuesta_vence_en = coalesce((v_d ->> 'vence_en')::timestamptz, operflow_propuesta_vence_en),
          operflow_anticipo = coalesce((v_d ->> 'anticipo')::bigint, operflow_anticipo)
      where id = p_lead;
      v_detalle := 'Operflow: propuesta lista' || case when v_valor > 0 then ' por ' || public.pesos_texto(v_valor) else '' end
                   || case when v_d ? 'anticipo' then ' (anticipo según Operflow: ' || public.pesos_texto((v_d ->> 'anticipo')::bigint) || ')' else '' end;
      if v_lead.pago_estado = 'diseno' and v_lead.estado in ('diseno_pagado', 'propuesta_enviada') then
        v_falta := public.monto_esperado(p_lead, 'anticipo');
        if v_falta is null or v_falta <= 0 then
          v_alertas := array_append(v_alertas, 'sin_cobro');
          insert into public.actividades (lead_id, autor_id, tipo, detalle)
          values (p_lead, null, 'pago', 'Con el valor de la propuesta no queda anticipo por cobrar. Revisar el valor con Operflow.');
        else
          v_cliente := 'propuesta';
          if v_d ? 'anticipo' and (v_d ->> 'anticipo')::bigint <> v_falta then
            v_alertas := array_append(v_alertas, 'anticipo_distinto');
            insert into public.actividades (lead_id, autor_id, tipo, detalle)
            values (p_lead, null, 'pago', 'El anticipo que calcula la web (' || public.pesos_texto(v_falta) || ') no coincide con el de Operflow ('
                    || public.pesos_texto((v_d ->> 'anticipo')::bigint) || '). Se cobra el de la web. Revisar con Operflow.');
          end if;
        end if;
      end if;

    when 'valor_ajustado' then
      -- El cliente todavía no aceptó: se guarda y se le envía el enlace. El saldo espera a valor_aceptado:
      -- si ya había un valor aceptado y llega otro ajuste por responder, el saldo se apaga hasta la respuesta.
      if coalesce(p_estado, '') <> 'aceptado' and v_lead.pago_estado = 'anticipo'
         and (v_lead.valor_final_medido is not null or v_lead.saldo_habilitado_at is not null) then
        update public.leads set valor_final_medido = null, saldo_habilitado_at = null where id = p_lead;
        v_cerrar := true;
      end if;
      update public.leads
      set operflow_ajuste_id = coalesce(left(v_d ->> 'ajuste_id', 120), operflow_ajuste_id),
          operflow_url_ajuste = v_d ->> 'url_ajuste',
          operflow_valor_ajustado = case when v_valor > 0 then v_valor else operflow_valor_ajustado end,
          operflow_ajuste_estado = case when p_estado = 'aceptado' then 'aceptado' else 'por_responder' end,
          operflow_ajuste_vence_en = (v_d ->> 'vence_en')::timestamptz
      where id = p_lead;
      v_detalle := 'Operflow: valor ajustado tras medir' || case when v_valor > 0 then ' a ' || public.pesos_texto(v_valor) else '' end
                   || case when p_estado = 'aceptado' then ' (sin cambio)' else ' · esperando respuesta del cliente' end;
      if coalesce(p_estado, '') <> 'aceptado' and v_d ->> 'url_ajuste' is not null and v_lead.estado <> 'no_aprobo' then
        v_cliente := 'ajuste';
      end if;

    when 'valor_aceptado' then
      if v_valor > 0 and v_lead.pago_estado = 'anticipo' and v_lead.estado <> 'no_aprobo' then
        update public.leads
        set valor_final_medido = v_valor,
            saldo_habilitado_at = coalesce(saldo_habilitado_at, now()),
            operflow_valor_ajustado = v_valor,
            operflow_ajuste_id = coalesce(left(v_d ->> 'ajuste_id', 120), operflow_ajuste_id),
            operflow_ajuste_estado = 'aceptado',
            operflow_url_ajuste = null
        where id = p_lead;
        v_detalle := 'Operflow: el cliente aceptó el valor con medidas de ' || public.pesos_texto(v_valor);
        v_falta := public.monto_esperado(p_lead, 'saldo');
        if v_falta is null or v_falta <= 0 then
          v_alertas := array_append(v_alertas, 'saldo_negativo');
          insert into public.actividades (lead_id, autor_id, tipo, detalle)
          values (p_lead, null, 'pago', 'El valor aceptado no deja saldo: el cliente ya pagó eso o más. Revisar y devolver la diferencia si corresponde.');
        elsif v_falta > 0 then
          v_cliente := 'saldo_listo';
          if v_d ? 'saldo' and (v_d ->> 'saldo')::bigint <> v_falta then
            v_alertas := array_append(v_alertas, 'saldo_distinto');
            insert into public.actividades (lead_id, autor_id, tipo, detalle)
            values (p_lead, null, 'pago', 'El saldo que calcula la web (' || public.pesos_texto(v_falta) || ') no coincide con el de Operflow ('
                    || public.pesos_texto((v_d ->> 'saldo')::bigint) || '). Se cobra el de la web. Revisar con Operflow.');
          end if;
        end if;
      else
        v_detalle := 'Operflow: el cliente aceptó el valor con medidas, pero el lead no está para cobrar el saldo; no cambió nada.';
        v_alertas := array_append(v_alertas, 'revisar_aviso');
      end if;

    when 'entregado' then
      update public.leads set operflow_estado = 'entregado' where id = p_lead;
      v_detalle := 'Operflow: proyecto entregado (acta firmada)';

    when 'cancelado_tras_medicion', 'cancelado' then
      update public.leads set operflow_estado = 'cancelado', operflow_url_ajuste = null where id = p_lead;
      v_cerrar := true;
      v_alertas := array_append(v_alertas, 'devolucion_pendiente');
      v_detalle := case p_evento
                     when 'cancelado' then 'Operflow: gerencia canceló el proyecto.'
                     else 'Operflow: cancelado tras la medición (el cliente no aceptó el valor).' end
                   || coalesce(' Pagado según Operflow: ' || public.pesos_texto((v_d ->> 'pagado')::bigint) || '.', '')
                   || ' Devolución pendiente (la hace gerencia en Mercado Pago'
                   || case when p_evento = 'cancelado_tras_medicion' then ': anticipo menos la visita' else '' end || ').';

    when 'no_aprobado' then
      update public.leads
      set operflow_estado = 'no_aprobado',
          operflow_url_render = coalesce(v_d ->> 'url_render', operflow_url_render),
          operflow_render_vence_en = coalesce((v_d ->> 'render_vence_en')::timestamptz, operflow_render_vence_en),
          estado = case when estado in ('diseno_pagado', 'propuesta_enviada') then 'no_aprobo'::public.estado_lead else estado end,
          proximo_contacto = case when estado in ('diseno_pagado', 'propuesta_enviada') then null else proximo_contacto end
      where id = p_lead;
      v_cerrar := true;
      v_detalle := 'Operflow: el proyecto pasó a la biblioteca (no aprobado'
                   || case when v_d ->> 'desde' = 'app' then ', desde Operflow' when v_d ->> 'desde' = 'web' then ', desde la web' else '' end || ')'
                   || case when v_d ->> 'url_render' is not null then '. Ya está el enlace al render para enviarlo al cliente.' else '. Sin render.' end;
      if v_lead.estado not in ('diseno_pagado', 'propuesta_enviada', 'no_aprobo') then
        v_alertas := array_append(v_alertas, 'revisar_aviso');
        v_detalle := v_detalle || ' Ojo: el lead ya tenía el anticipo; revisar con Operflow.';
      end if;
      if v_lead.estado <> 'no_aprobo' and public.autorizacion_vieja(p_lead) then
        v_alertas := array_append(v_alertas, 'autorizacion_vieja');
      end if;

    when 'reactivado' then
      if v_cerrado or v_lead.estado = 'no_aprobo' then
        update public.leads
        set operflow_estado = 'en_curso',
            operflow_url_render = null,
            operflow_render_vence_en = null,
            estado = case when estado = 'no_aprobo'
                          then case when valor_final is not null then 'propuesta_enviada'::public.estado_lead else 'diseno_pagado'::public.estado_lead end
                          else estado end
        where id = p_lead;
        v_alertas := array_append(v_alertas, 'reactivado');
        v_detalle := 'Operflow: el proyecto se reactivó' || coalesce(' (antes: ' || left(v_d ->> 'antes', 40) || ')', '')
                     || '. Se reabren los cobros. Revisar si había una devolución en curso.';
      else
        v_detalle := 'Operflow: proyecto reactivado (ya estaba en curso; no cambió nada).';
      end if;
    else
      v_detalle := 'Operflow: aviso "' || left(p_evento, 40) || '" desconocido; no cambió nada.';
    end case;
  else
    v_detalle := 'Operflow: aviso "' || left(p_evento, 40) || '"; el proyecto ya estaba '
                 || case when v_entregado then 'entregado' else 'cerrado' end || ', no cambia nada.';
  end if;

  insert into public.actividades (lead_id, autor_id, tipo, detalle) values (p_lead, null, 'operflow', left(v_detalle, 1000));
  return jsonb_build_object('ok', true, 'alertas', to_jsonb(v_alertas), 'cliente', v_cliente, 'cerrar_cobros', v_cerrar);
end;
$$;

-- 6 ── Valor a mano después del anticipo: excepción de gerencia, no habilita el saldo ──
create or replace function public.poner_valor_final(p_lead uuid, p_valor bigint, p_medido boolean, p_autor uuid, p_motivo text default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_lead     public.leads;
  v_anticipo bigint;
  v_falta    bigint;
  v_motivo   text := nullif(left(trim(coalesce(p_motivo, '')), 300), '');
begin
  if not public.puede_actuar(p_autor, p_lead, true) then
    return jsonb_build_object('ok', false, 'motivo', 'no_autorizado');
  end if;
  if p_valor is null or p_valor <= 0 or p_valor > 10000000000 then
    return jsonb_build_object('ok', false, 'motivo', 'datos');
  end if;
  select * into v_lead from public.leads where id = p_lead for update;
  if not found then return jsonb_build_object('ok', false, 'motivo', 'no_existe'); end if;
  if v_lead.estado = 'no_aprobo' or v_lead.operflow_estado in ('cancelado', 'no_aprobado', 'entregado') then
    return jsonb_build_object('ok', false, 'motivo', 'estado');
  end if;
  if p_medido then
    if v_lead.pago_estado not in ('anticipo', 'saldo') then return jsonb_build_object('ok', false, 'motivo', 'estado'); end if;
    v_falta := p_valor - public.pagado_neto(p_lead, 'diseno') - public.pagado_neto(p_lead, 'anticipo') - public.pagado_neto(p_lead, 'saldo');
    if (v_lead.pago_estado = 'anticipo' and v_falta <= 0) or (v_lead.pago_estado = 'saldo' and v_falta < 0) then
      return jsonb_build_object('ok', false, 'motivo', 'saldo_cero');
    end if;
    -- Gerencia decide el valor: si había uno esperando al cliente, deja de esperar (Operflow hace lo mismo con F).
    update public.leads
    set valor_final_medido = p_valor,
        operflow_url_ajuste = null,
        operflow_ajuste_estado = case when operflow_ajuste_estado = 'por_responder' then 'aceptado' else operflow_ajuste_estado end
    where id = p_lead;
  else
    if v_lead.pago_estado <> 'diseno' or v_lead.estado not in ('diseno_pagado', 'propuesta_enviada') then
      return jsonb_build_object('ok', false, 'motivo', 'estado');
    end if;
    select round(p_valor::numeric * (pv.datos ->> 'anticipo_pct')::numeric / 100)::bigint
           - public.pagado_neto(p_lead, 'diseno') - public.pagado_neto(p_lead, 'anticipo')
      into v_anticipo
    from public.precios_vigentes pv where pv.ciudad = v_lead.ciudad;
    if v_anticipo is null or v_anticipo <= 0 then
      return jsonb_build_object('ok', false, 'motivo', 'anticipo_cero');
    end if;
    update public.leads set valor_final = p_valor, estado = 'propuesta_enviada' where id = p_lead;
  end if;

  -- Aviso a Operflow (mensaje F, propuesto): solo si el proyecto ya existe allá.
  if exists (select 1 from public.mensajes_operflow where lead_id = p_lead and mensaje = 'A' and estado = 'enviado') then
    -- Queda "pendiente" con el aviso de espera; la bandeja no lo toma mientras F esté apagado.
    insert into public.mensajes_operflow (lead_id, mensaje, ultimo_error, cuerpo)
    values (p_lead, 'F', 'Esperando que Operflow acepte el mensaje F (valor corregido a mano).', jsonb_build_object(
      'tipo', case when p_medido then 'medido' else 'final' end,
      'valor', p_valor,
      'moneda', 'COP',
      'motivo', coalesce(v_motivo, 'Corrección de gerencia'),
      'fecha', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')));
  end if;

  insert into public.actividades (lead_id, autor_id, tipo, detalle)
  values (p_lead, p_autor, 'pago',
          case when p_medido then 'Valor final corregido por gerencia (después del anticipo): ' else 'Valor final de la propuesta (a mano): ' end
          || public.pesos_texto(p_valor) || coalesce('. Motivo: ' || v_motivo, ''));
  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.saldo_por_calidad(uuid), public.habilitar_saldo(uuid, uuid) from public, anon, authenticated;
grant execute on function public.habilitar_saldo(uuid, uuid) to service_role;
