-- La validación del adelanto se ejecuta cuando se establece o modifica el
-- porcentaje, no al cambiar otros campos administrativos de un local.
-- Esto permite procesar locales cuyo porcentaje quedó por debajo del mínimo
-- tras una actualización global aplicada con la opción de forzar.
drop trigger if exists trg_validar_adelanto on public.locales;
create trigger trg_validar_adelanto
before insert or update of porcentaje_adelanto on public.locales
for each row execute function public.fn_validar_porcentaje_adelanto();

-- Bloquear cada trial mientras se procesa evita que un vencimiento simultáneo
-- sobrescriba una fecha que el administrador acaba de ampliar.
create or replace function public.fn_finalizar_trials_vencidos()
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_local record;
  v_activos_actuales integer;
begin
  for v_local in
    select id, dueno_id from public.locales
    where estado = 'trial'::public.estado_local
      and fecha_fin_trial < (now() at time zone 'America/Lima')::date
    order by created_at asc
    for update skip locked
  loop
    select count(*) into v_activos_actuales from public.locales
    where dueno_id = v_local.dueno_id
      and estado in ('activo'::public.estado_local, 'en_gracia'::public.estado_local);

    if v_activos_actuales < public.fn_cupo_locales(v_local.dueno_id) then
      update public.locales set estado = 'activo' where id = v_local.id;
    else
      update public.locales set estado = 'en_gracia' where id = v_local.id;
    end if;
  end loop;
end;
$function$;

-- Las fechas de prueba y sus comprobaciones usan el mismo día de Lima que
-- el job de vencimiento y la interfaz del propietario.
CREATE OR REPLACE FUNCTION public.billing_local_operativo(p_local_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists(select 1 from public.locales l
    where l.id = p_local_id
      and not public.moderacion_bloquea_operacion(l.id)
      and (
        (l.estado = 'trial'::public.estado_local and l.fecha_fin_trial >= (now() at time zone 'America/Lima')::date)
        or (l.estado in ('activo'::public.estado_local, 'en_gracia'::public.estado_local)
          and public.billing_entitlement_vigente(l.dueno_id))
      ));
$function$;

CREATE OR REPLACE FUNCTION public.billing_reactivar_local_con_trial(p_local_id uuid, p_dias integer DEFAULT 14)
 RETURNS TABLE(estado public.estado_local, fecha_fin_trial date)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_admin_id uuid := (select auth.uid());
  v_local public.locales%rowtype;
  v_anterior jsonb;
  v_nuevo jsonb;
  v_fecha_fin date;
begin
  if v_admin_id is null or public.fn_rol_actual() is distinct from 'super_admin'::public.rol_usuario then
    raise exception 'Solo un super administrador puede otorgar acceso de prueba.' using errcode = '42501';
  end if;
  if p_dias is null or p_dias < 1 or p_dias > 90 then
    raise exception 'El periodo de prueba debe durar entre 1 y 90 días.' using errcode = '22023';
  end if;
  select l.* into v_local from public.locales l where l.id = p_local_id for update;
  if not found then raise exception 'No se encontró el local solicitado.' using errcode = 'P0002'; end if;
  if exists (
    select 1 from public.moderaciones_locales m
    where m.local_id = p_local_id and m.estado = 'activa'
      and m.vigente_desde <= now() and (m.vigente_hasta is null or m.vigente_hasta > now())
  ) then
    raise exception 'Primero levanta la medida administrativa vigente.' using errcode = 'P0001';
  end if;
  if v_local.estado not in ('en_gracia'::public.estado_local, 'activo'::public.estado_local,
    'trial'::public.estado_local, 'suspendido'::public.estado_local) then
    raise exception 'El estado actual del local no permite otorgar acceso de prueba.' using errcode = 'P0001';
  end if;

  v_anterior := to_jsonb(v_local);
  v_fecha_fin := (now() at time zone 'America/Lima')::date + p_dias - 1;
  if v_local.estado <> 'trial'::public.estado_local then
    delete from public.billing_trials_empresa where dueno_id = v_local.dueno_id;
  end if;
  update public.perfiles set rol = 'dueno'::public.rol_usuario, updated_at = now() where id = v_local.dueno_id;
  update public.locales
  set estado = 'trial'::public.estado_local, aprobado_por = v_admin_id,
      fecha_aprobacion = coalesce(fecha_aprobacion, now()), fecha_fin_trial = v_fecha_fin,
      motivo_rechazo = null, suspendido_por_facturacion = false
  where id = p_local_id;
  update public.billing_trials_empresa set termina_at = v_fecha_fin
  where dueno_id = v_local.dueno_id and primer_local_id = p_local_id;
  select to_jsonb(l) into v_nuevo from public.locales l where l.id = p_local_id;
  insert into public.auditoria_administrativa (
    actor_id, actor_rol, accion, entidad_tipo, entidad_id, local_id, estado_anterior, estado_nuevo, metadata
  ) values (
    v_admin_id, 'super_admin', 'local_reactivado_trial', 'local', p_local_id, p_local_id,
    v_anterior, v_nuevo, jsonb_build_object('dias', p_dias, 'fecha_fin_trial', v_fecha_fin)
  );
  return query select 'trial'::public.estado_local, v_fecha_fin;
end;
$function$;

CREATE OR REPLACE FUNCTION public.fn_puede_configurar_local(p_local_id uuid, p_actor_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists(select 1 from public.locales l where l.id = p_local_id
    and (public.fn_rol_actual() = 'super_admin'::public.rol_usuario
      or (l.dueno_id = p_actor_id
        and not public.moderacion_bloquea_operacion(l.id)
        and (
          (l.estado = 'trial'::public.estado_local and l.fecha_fin_trial >= (now() at time zone 'America/Lima')::date)
          or (l.estado in ('activo'::public.estado_local, 'en_gracia'::public.estado_local,
            'aprobado_pendiente_pago'::public.estado_local)
            and public.billing_entitlement_vigente(l.dueno_id))
        ))));
$function$;

CREATE OR REPLACE FUNCTION public.otorgar_trial_local(p_local_id uuid, p_dias integer DEFAULT 14)
 RETURNS TABLE(estado public.estado_local, fecha_fin_trial date)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_admin_id uuid := (select auth.uid());
  v_local public.locales%rowtype;
  v_anterior jsonb;
  v_nuevo jsonb;
  v_fecha_fin date;
begin
  if v_admin_id is null
    or public.fn_rol_actual() is distinct from 'super_admin'::public.rol_usuario then
    raise exception 'Solo un super administrador puede otorgar un periodo de prueba.' using errcode = '42501';
  end if;

  if p_dias is null or p_dias < 1 or p_dias > 90 then
    raise exception 'El trial debe durar entre 1 y 90 días.';
  end if;

  select l.* into v_local
  from public.locales l
  where l.id = p_local_id
  for update;

  if not found then
    raise exception 'No se encontró el local solicitado.';
  end if;

  if v_local.estado not in ('pendiente_aprobacion', 'aprobado_pendiente_pago') then
    raise exception 'El estado actual del local no permite otorgar un trial.';
  end if;

  v_anterior := to_jsonb(v_local);
  v_fecha_fin := (now() at time zone 'America/Lima')::date + p_dias - 1;

  update public.perfiles
  set rol = 'dueno'::public.rol_usuario,
      updated_at = now()
  where id = v_local.dueno_id;

  update public.locales
  set estado = 'trial'::public.estado_local,
      aprobado_por = v_admin_id,
      fecha_aprobacion = coalesce(fecha_aprobacion, now()),
      fecha_fin_trial = v_fecha_fin,
      motivo_rechazo = null,
      publicado = false,
      publicado_at = null
  where id = p_local_id;

  select to_jsonb(l) into v_nuevo
  from public.locales l
  where l.id = p_local_id;

  insert into public.auditoria_administrativa (
    actor_id, actor_rol, accion, entidad_tipo, entidad_id, local_id,
    estado_anterior, estado_nuevo, metadata
  ) values (
    v_admin_id, 'super_admin', 'trial_local_otorgado', 'local',
    p_local_id, p_local_id, v_anterior, v_nuevo,
    jsonb_build_object('dias', p_dias, 'fecha_fin_trial', v_fecha_fin)
  );

  return query select 'trial'::public.estado_local, v_fecha_fin;
end;
$function$;

-- Actualizar la fecha no cambia el estado, la suscripción ni la moderación.
create or replace function public.actualizar_fin_trial_local(
  p_local_id uuid,
  p_fecha_fin date,
  p_fecha_fin_anterior date
)
returns date
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_local public.locales%rowtype;
  v_hoy date := (now() at time zone 'America/Lima')::date;
begin
  if v_actor is null or public.fn_rol_actual() is distinct from 'super_admin'::public.rol_usuario then
    raise exception 'Solo un superadministrador puede editar el periodo de prueba.' using errcode = '42501';
  end if;
  if p_fecha_fin is null or p_fecha_fin_anterior is null
    or p_fecha_fin < v_hoy or p_fecha_fin > v_hoy + 90 then
    raise exception 'La fecha debe estar entre hoy y los próximos 90 días.' using errcode = '22023';
  end if;

  select l.* into v_local from public.locales l where l.id = p_local_id for update;
  if not found then
    raise exception 'No se encontró el local.' using errcode = 'P0002';
  end if;
  if v_local.estado <> 'trial'::public.estado_local then
    raise exception 'El local ya no está en periodo de prueba.' using errcode = 'P0001';
  end if;
  if v_local.fecha_fin_trial is distinct from p_fecha_fin_anterior then
    raise exception 'La fecha del periodo de prueba cambió. Actualiza la página.' using errcode = '40001';
  end if;
  if v_local.fecha_fin_trial = p_fecha_fin then
    return p_fecha_fin;
  end if;

  update public.locales set fecha_fin_trial = p_fecha_fin where id = p_local_id;
  update public.billing_trials_empresa set termina_at = p_fecha_fin
    where dueno_id = v_local.dueno_id and primer_local_id = p_local_id;
  insert into public.auditoria_administrativa (
    actor_id, actor_rol, accion, entidad_tipo, entidad_id, local_id,
    estado_anterior, estado_nuevo, metadata
  ) values (
    v_actor, 'super_admin'::public.rol_usuario, 'trial_local_actualizado', 'local',
    p_local_id, p_local_id,
    jsonb_build_object('fecha_fin_trial', v_local.fecha_fin_trial),
    jsonb_build_object('fecha_fin_trial', p_fecha_fin),
    jsonb_build_object('fecha_fin_anterior', v_local.fecha_fin_trial, 'fecha_fin_nueva', p_fecha_fin)
  );
  return p_fecha_fin;
end;
$function$;

revoke all on function public.actualizar_fin_trial_local(uuid, date, date) from public, anon;
grant execute on function public.actualizar_fin_trial_local(uuid, date, date) to authenticated;
