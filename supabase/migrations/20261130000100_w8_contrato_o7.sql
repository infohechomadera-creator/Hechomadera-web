-- W8 · Contrato de Operflow O7/O7b (2026-11-30). Ver docs/CONTRATO-INTEGRACION.md y docs/hitos/hito-8.md.
--  1. Columnas nuevas del lead para lo que manda Operflow: etapa (clave, orden y estado), render,
--     propuesta (vencimiento y anticipo) y ajuste de medidas. `operflow_estado` queda solo para el
--     estado del PROYECTO: en_curso, entregado, cancelado o no_aprobado.
--  2. Avisos B: eventos nuevos (valor_aceptado, cancelado, no_aprobado, reactivado). `valor_ajustado`
--     ya no habilita el saldo: lo hace `valor_aceptado`. Los datos llegan como jsonb ya revisado.
--  3. "No aprobó" ya NO borra datos, fotos ni notas (decisión 2026-11-26): `marcar_no_aprobo`.
--     `borrar_datos_cliente` queda solo para el pedido del cliente (Ley 1581) y ya no manda E.
--  4. Un proyecto archivado en Operflow (no_aprobado) bloquea los cobros igual que uno cancelado.
--  5. Mensaje F (propuesto, aún no en el contrato): gerencia corrige un valor a mano y se avisa a Operflow.

-- 1 ── Columnas ─────────────────────────────────────────────────────────────
alter table public.leads
  add column operflow_etapa_clave text check (operflow_etapa_clave is null or length(operflow_etapa_clave) <= 40),
  add column operflow_etapa_orden integer check (operflow_etapa_orden is null or operflow_etapa_orden between 0 and 1000),
  add column operflow_etapa_estado text check (operflow_etapa_estado is null or length(operflow_etapa_estado) <= 40),
  add column operflow_url_render text check (operflow_url_render is null or operflow_url_render ~ '^https://'),
  add column operflow_render_vence_en timestamptz,
  add column operflow_propuesta_vence_en timestamptz,
  add column operflow_anticipo bigint check (operflow_anticipo is null or operflow_anticipo >= 0),
  add column operflow_ajuste_id text check (operflow_ajuste_id is null or length(operflow_ajuste_id) <= 120),
  add column operflow_url_ajuste text check (operflow_url_ajuste is null or operflow_url_ajuste ~ '^https://'),
  add column operflow_valor_ajustado bigint check (operflow_valor_ajustado is null or operflow_valor_ajustado > 0),
  add column operflow_ajuste_estado text check (operflow_ajuste_estado is null or operflow_ajuste_estado in ('por_responder', 'aceptado')),
  add column operflow_ajuste_vence_en timestamptz;

-- Antes, el estado de la ETAPA se guardaba en operflow_estado. Se mueve a su columna.
update public.leads
set operflow_etapa_estado = left(operflow_estado, 40), operflow_estado = 'en_curso'
where operflow_estado is not null and operflow_estado not in ('entregado', 'cancelado');

alter table public.leads
  add constraint leads_operflow_estado_valido
  check (operflow_estado is null or operflow_estado in ('en_curso', 'entregado', 'cancelado', 'no_aprobado'));

-- Mensaje F: valor corregido a mano por gerencia. Guarda su cuerpo (no tiene datos personales).
alter table public.mensajes_operflow drop constraint mensajes_operflow_mensaje_check;
alter table public.mensajes_operflow
  add constraint mensajes_operflow_mensaje_check check (mensaje in ('A', 'C', 'E', 'F')),
  add column cuerpo jsonb,
  add constraint mensajes_f_con_cuerpo check ((mensaje = 'F') = (cuerpo is not null));
alter table public.eventos_integracion drop constraint eventos_integracion_mensaje_check;
alter table public.eventos_integracion
  add constraint eventos_integracion_mensaje_check check (mensaje in ('A', 'B', 'C', 'D', 'E', 'F'));

-- 2 ── Reglas del lead: las columnas de Operflow solo las cambia el sistema ─────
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

-- 3 ── Pagos: un proyecto archivado (no_aprobado) también cierra el lead ──────
create or replace function public.aplicar_pago_aprobado(p_pago_id bigint, p_autor uuid, p_referencia text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_pago     public.pagos;
  v_lead     public.leads;
  v_esperado bigint;
  v_valor    text;
begin
  select * into v_pago from public.pagos where id = p_pago_id for update;
  if v_pago.tipo = 'tienda' then
    update public.pagos set cuenta = true, actualizado_at = now() where id = p_pago_id;
    update public.ordenes set estado = 'aprobada', actualizado_at = now() where id = v_pago.orden_id;
    return jsonb_build_object('ok', true, 'nuevo_aprobado', true, 'tipo', 'tienda');
  end if;

  select * into v_lead from public.leads where id = v_pago.lead_id for update;
  v_valor := public.etiqueta_tipo_pago(v_pago.tipo) || ' por ' || public.pesos_texto(v_pago.monto);

  if v_lead.estado = 'no_aprobo' or v_lead.operflow_estado in ('cancelado', 'no_aprobado')
     or exists (select 1 from public.clientes c where c.id = v_lead.cliente_id and c.datos_borrados_at is not null) then
    return public.pago_a_revisar(v_pago, p_autor,
      'Llegó un pago de ' || v_valor || ' en un lead cerrado (no aprobó, datos borrados o cancelado). No cuenta: devolver.',
      'cerrado', 'revisar');
  end if;

  if v_pago.modo_prueba and not v_lead.es_prueba then
    return public.pago_a_revisar(v_pago, p_autor,
      'Llegó un pago de PRUEBA (sin dinero real) de ' || v_valor || ' en un lead real. No cuenta.',
      'prueba', 'revisar');
  end if;

  if exists (select 1 from public.pagos
             where lead_id = v_pago.lead_id and estado in ('devuelto', 'revisar') and resuelto_at is null and id <> p_pago_id) then
    return public.pago_a_revisar(v_pago, p_autor,
      'Llegó un pago de ' || v_valor || ', pero el lead tiene otro pago sin resolver (devuelto o para revisar). No cuenta: revisar.',
      'en_revision', 'revisar');
  end if;

  if not public.prerequisito_ok(v_lead.pago_estado, v_pago.tipo) then
    return public.pago_a_revisar(v_pago, p_autor,
      'Pago repetido o fuera de orden de ' || v_valor || '. No cuenta: revisar y devolver si corresponde.',
      'repetido', 'repetida');
  end if;

  v_esperado := public.monto_esperado(v_pago.lead_id, v_pago.tipo);
  if v_esperado is null or v_esperado <= 0 or v_esperado <> v_pago.monto then
    return public.pago_a_revisar(v_pago, p_autor,
      'Llegó un pago de ' || v_valor || ', pero hoy faltaba ' || coalesce(public.pesos_texto(v_esperado), 'otro valor')
      || ' (el valor cambió después de crear el cobro, o ya estaba pagado). No cuenta: revisar.',
      'valor_cambio', 'revisar');
  end if;

  update public.pagos set cuenta = true, actualizado_at = now() where id = p_pago_id;
  update public.ordenes set estado = 'aprobada', actualizado_at = now() where id = v_pago.orden_id;

  -- 2. Llegó aprobado pero ya con una parte devuelta: cuenta lo neto como abono y NO completa el tipo.
  if v_pago.monto_devuelto > 0 then
    insert into public.actividades (lead_id, autor_id, tipo, detalle)
    values (v_pago.lead_id, p_autor, 'pago',
            'Pagó ' || v_valor || ', pero Mercado Pago ya le devolvió ' || public.pesos_texto(v_pago.monto_devuelto)
            || '. Cuenta solo ' || public.pesos_texto(v_pago.monto - v_pago.monto_devuelto) || '; el siguiente cobro pide lo que falta.');
    return jsonb_build_object('ok', true, 'nuevo_aprobado', false, 'alerta', 'devolucion_parcial',
                              'tipo', v_pago.tipo, 'lead_id', v_pago.lead_id);
  end if;

  insert into public.actividades (lead_id, autor_id, tipo, detalle)
  values (v_pago.lead_id, p_autor, 'pago',
          'Pagó ' || public.etiqueta_tipo_pago(v_pago.tipo) || ': ' || public.pesos_texto(v_pago.monto)
          || case when v_pago.modo_prueba then ' (PRUEBA, sin dinero real)' else '' end
          || coalesce(' (' || p_referencia || ')', ''));
  perform public.completar_tipo(v_pago.lead_id, v_pago.tipo, p_pago_id);

  return jsonb_build_object('ok', true, 'nuevo_aprobado', true, 'tipo', v_pago.tipo, 'lead_id', v_pago.lead_id,
                            'modo_prueba', v_pago.modo_prueba);
end;
$$;

create or replace function public.resolver_pago(p_pago_id bigint, p_autor uuid, p_nota text, p_resultado text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_pago     public.pagos;
  v_lead     public.leads;
  v_neto     bigint;
  v_falta    bigint;
  v_completo boolean := false;
begin
  select * into v_pago from public.pagos where id = p_pago_id for update;
  if not found or v_pago.lead_id is null then return jsonb_build_object('ok', false, 'motivo', 'no_existe'); end if;
  if not public.puede_actuar(p_autor, v_pago.lead_id, true) then
    return jsonb_build_object('ok', false, 'motivo', 'no_autorizado');
  end if;
  if v_pago.estado not in ('revisar', 'devuelto') or v_pago.resuelto_at is not null or p_resultado not in ('devuelto', 'conservar') then
    return jsonb_build_object('ok', false, 'motivo', 'estado');
  end if;
  if length(coalesce(trim(p_nota), '')) not between 3 and 300 then
    return jsonb_build_object('ok', false, 'motivo', 'datos');
  end if;

  if p_resultado = 'devuelto' then
    update public.pagos set resuelto_at = now(), resuelto_por = p_autor, cuenta = false,
                            monto_devuelto = monto, actualizado_at = now()
    where id = p_pago_id;
  else
    select * into v_lead from public.leads where id = v_pago.lead_id for update;
    v_neto := v_pago.monto - v_pago.monto_devuelto;
    v_falta := public.monto_esperado(v_pago.lead_id, v_pago.tipo);
    if v_pago.estado <> 'revisar' or (v_pago.modo_prueba and not v_lead.es_prueba) or v_lead.estado = 'no_aprobo'
       or v_lead.operflow_estado in ('cancelado', 'no_aprobado') or not public.prerequisito_ok(v_lead.pago_estado, v_pago.tipo)
       or exists (select 1 from public.clientes c where c.id = v_lead.cliente_id and c.datos_borrados_at is not null) then
      return jsonb_build_object('ok', false, 'motivo', 'no_conservable');
    end if;
    if v_falta is null or v_neto <= 0 or v_neto > v_falta then
      return jsonb_build_object('ok', false, 'motivo', 'excede');
    end if;
    update public.pagos set resuelto_at = now(), resuelto_por = p_autor, cuenta = true, actualizado_at = now()
    where id = p_pago_id;
    if v_neto = v_falta then
      perform public.completar_tipo(v_pago.lead_id, v_pago.tipo, p_pago_id);
      v_completo := true;
    end if;
  end if;

  insert into public.actividades (lead_id, autor_id, tipo, detalle)
  values (v_pago.lead_id, p_autor, 'pago',
          'Gerencia resolvió el pago de ' || public.etiqueta_tipo_pago(v_pago.tipo) || ' por ' || public.pesos_texto(v_pago.monto)
          || case p_resultado when 'devuelto' then ' como DEVUELTO (no cuenta)'
                              else ' como ABONO que cuenta' || case when v_completo then ' (completa ' || public.etiqueta_tipo_pago(v_pago.tipo) || ')' else '' end
             end
          || ': ' || left(trim(p_nota), 300));
  return jsonb_build_object('ok', true, 'completo', v_completo);
end;
$$;

-- 4 ── Avisos B de Operflow (contrato O7/O7b) ───────────────────────────────
-- p_datos llega ya revisado por la ruta: solo claves conocidas, enteros, enlaces https y fechas válidas.
-- Devuelve: ok, repetido, viejo, alertas (para gerencia), cliente (qué avisarle) y cerrar_cobros.
drop function public.registrar_aviso_operflow(text, uuid, text, text, text, text, bigint, text, timestamptz);

create function public.registrar_aviso_operflow(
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
    return jsonb_build_object('ok', true, 'viejo', true);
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
      if coalesce(p_estado, '') <> 'aceptado' and v_lead.pago_estado = 'anticipo' and v_lead.valor_final_medido is not null then
        update public.leads set valor_final_medido = null where id = p_lead;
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

-- 5 ── "No aprobó": solo cambia el estado (ya no borra nada) ─────────────────
-- Antes de la autorización 2026-11-30-v1 se prometía borrar los datos al "No aprobó": esos clientes se avisan.
create function public.autorizacion_vieja(p_lead uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select c.autorizacion_version < '2026-11-30-v1' and c.datos_borrados_at is null
     from public.leads l join public.clientes c on c.id = l.cliente_id where l.id = p_lead),
    false)
$$;

create function public.marcar_no_aprobo(p_lead uuid, p_autor uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_lead public.leads;
begin
  if not public.puede_actuar(p_autor, p_lead, false) then
    return jsonb_build_object('ok', false, 'motivo', 'no_autorizado');
  end if;
  select * into v_lead from public.leads where id = p_lead for update;
  if not found then return jsonb_build_object('ok', false, 'motivo', 'no_existe'); end if;
  if v_lead.pago_estado <> 'diseno' or v_lead.estado not in ('diseno_pagado', 'propuesta_enviada') then
    return jsonb_build_object('ok', false, 'motivo', 'estado');
  end if;

  -- Si el proyecto llegó (o pudo llegar) a Operflow, se le pide archivarlo (E) y devolver el render.
  if exists (select 1 from public.mensajes_operflow m
             where m.lead_id = p_lead and m.mensaje = 'A'
               and (m.estado = 'enviado' or m.intentos > 0 or m.respuesta_http is not null)) then
    insert into public.mensajes_operflow (lead_id, mensaje) values (p_lead, 'E')
    on conflict (lead_id, mensaje) where mensaje in ('A', 'E')
    do update set estado = 'pendiente', intentos = 0, ultimo_error = null, proximo_intento_at = now(), enviado_at = null;
  end if;
  -- Lo que no alcanzó a salir ya no sale.
  update public.mensajes_operflow set estado = 'cancelado', ultimo_error = 'El cliente no aprobó antes de enviar'
  where lead_id = p_lead and mensaje in ('A', 'C', 'F') and estado in ('pendiente', 'fallido');

  update public.leads set estado = 'no_aprobo', proximo_contacto = null where id = p_lead;
  insert into public.actividades (lead_id, autor_id, tipo, detalle)
  values (p_lead, p_autor, 'cambio_estado', 'No aprobó. Se conservan sus datos; el render se le envía cuando Operflow lo entregue.');
  if public.autorizacion_vieja(p_lead) then
    insert into public.actividades (lead_id, autor_id, tipo, detalle)
    values (p_lead, null, 'cambio_estado', 'Ojo: este cliente aceptó una autorización anterior que prometía borrar sus datos si no aprobaba. '
            || 'Gerencia debe borrarlos ("Borrar datos", aquí y en Operflow) o pedirle permiso para conservarlos.');
    return jsonb_build_object('ok', true, 'alertas', jsonb_build_array('autorizacion_vieja'));
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- 6 ── Borrar datos a pedido del cliente (Ley 1581): sin mensaje a Operflow ──
create or replace function public.borrar_datos_cliente(p_lead uuid, p_autor uuid, p_motivo text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_lead      public.leads;
  v_cliente   uuid;
  v_conservar boolean;
begin
  if p_motivo is distinct from 'borrar' or not public.puede_actuar(p_autor, p_lead, true) then
    return jsonb_build_object('ok', false, 'motivo', 'no_autorizado');
  end if;
  select * into v_lead from public.leads where id = p_lead for update;
  if not found then return jsonb_build_object('ok', false, 'motivo', 'no_existe'); end if;
  v_cliente := v_lead.cliente_id;

  v_conservar := exists (
      select 1 from public.pagos p join public.leads l on l.id = p.lead_id
      where l.cliente_id = v_cliente and p.estado in ('aprobado', 'revisar', 'devuelto', 'pendiente'))
    or exists (
      select 1 from public.ordenes o join public.leads l on l.id = o.lead_id
      where l.cliente_id = v_cliente and o.url_pago is not null and o.creado_at > now() - interval '25 hours');

  if not v_conservar then
    delete from public.pagos where lead_id in (select id from public.leads where cliente_id = v_cliente);
    delete from public.ordenes where lead_id in (select id from public.leads where cliente_id = v_cliente);
    delete from public.clientes where id = v_cliente;
    return jsonb_build_object('ok', true, 'resultado', 'borrado');
  end if;

  -- Nada pendiente sale ya a Operflow (en Operflow lo borra gerencia a mano: biblioteca → ELIMINAR).
  update public.mensajes_operflow set estado = 'cancelado', ultimo_error = 'Datos del cliente borrados antes de enviar'
  where lead_id in (select id from public.leads where cliente_id = v_cliente)
    and estado in ('pendiente', 'fallido');

  delete from public.actividades where tipo = 'nota' and lead_id in (select id from public.leads where cliente_id = v_cliente);
  update public.actividades set detalle = regexp_replace(detalle, ' \(a mano: .*\)$', ' (a mano)')
  where tipo = 'pago' and lead_id in (select id from public.leads where cliente_id = v_cliente) and detalle like '% (a mano: %';
  update public.ordenes set nota = null where nota is not null and lead_id in (select id from public.leads where cliente_id = v_cliente);
  delete from public.archivos where lead_id in (select id from public.leads where cliente_id = v_cliente);
  update public.clientes
  set nombre = 'Cliente borrado', telefono = null, email = null, direccion = null, datos_borrados_at = now()
  where id = v_cliente;
  update public.leads set proximo_contacto = null, operflow_url_render = null, operflow_url_ajuste = null where cliente_id = v_cliente;
  insert into public.actividades (lead_id, autor_id, tipo, detalle)
  values (p_lead, p_autor, 'cambio_estado',
          'Se borraron los datos personales, fotos y notas del cliente (se conservan los pagos). Falta borrarlo también en Operflow.');
  return jsonb_build_object('ok', true, 'resultado', 'anonimizado');
end;
$$;

-- 7 ── Valor a mano (solo gerencia) con motivo; si el proyecto está en Operflow, deja el mensaje F ──
drop function public.poner_valor_final(uuid, bigint, boolean, uuid);

create function public.poner_valor_final(p_lead uuid, p_valor bigint, p_medido boolean, p_autor uuid, p_motivo text default null)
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
    update public.leads set valor_final_medido = p_valor where id = p_lead;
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
          case when p_medido then 'Valor final con medidas confirmadas (a mano): ' else 'Valor final de la propuesta (a mano): ' end
          || public.pesos_texto(p_valor) || coalesce('. Motivo: ' || v_motivo, ''));
  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function
  public.autorizacion_vieja(uuid),
  public.aplicar_pago_aprobado(bigint, uuid, text),
  public.resolver_pago(bigint, uuid, text, text),
  public.registrar_aviso_operflow(text, uuid, text, text, text, text, timestamptz, jsonb),
  public.marcar_no_aprobo(uuid, uuid),
  public.borrar_datos_cliente(uuid, uuid, text),
  public.poner_valor_final(uuid, bigint, boolean, uuid, text)
from public, anon, authenticated;
grant execute on function
  public.resolver_pago(bigint, uuid, text, text),
  public.registrar_aviso_operflow(text, uuid, text, text, text, text, timestamptz, jsonb),
  public.marcar_no_aprobo(uuid, uuid),
  public.borrar_datos_cliente(uuid, uuid, text),
  public.poner_valor_final(uuid, bigint, boolean, uuid, text)
to service_role;
