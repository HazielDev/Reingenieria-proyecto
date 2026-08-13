-- ============================================================
--  Santiago Shop — Funciones (RPC)
--
--  Una venta o una compra tocan varias tablas a la vez (cabecera,
--  detalle y stock). Si se hicieran con varios INSERT sueltos desde
--  la API y uno fallara, quedarían ventas a medias o stock mal
--  descontado. Aquí van dentro de una función: todo se aplica o
--  nada se aplica.
-- ============================================================

-- ------------------------------------------------------------
-- crear_venta
--   p_items: [{ "producto_id": 1, "cantidad": 2, "precio_unitario": 25.50 }]
--   precio_unitario es opcional: si no viene, se usa productos.precio_venta
--   Devuelve el id de la venta creada.
-- ------------------------------------------------------------
create or replace function crear_venta(
  p_usuario_id     bigint,
  p_items          jsonb,
  p_metodo_pago    metodo_pago default 'efectivo',
  p_monto_recibido numeric     default null
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_venta_id  bigint;
  v_total     numeric(12,2) := 0;
  v_cambio    numeric(12,2) := null;
  v_item      jsonb;
  v_producto  productos%rowtype;
  v_cantidad  numeric(10,3);
  v_precio    numeric(10,2);
  v_subtotal  numeric(12,2);
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'La venta debe incluir al menos un producto';
  end if;

  if not exists (select 1 from usuarios where id = p_usuario_id and activo) then
    raise exception 'El usuario % no existe o está inactivo', p_usuario_id;
  end if;

  insert into ventas (usuario_id, total, metodo_pago, monto_recibido, estado)
  values (p_usuario_id, 0, coalesce(p_metodo_pago, 'efectivo'), p_monto_recibido, 'completada')
  returning id into v_venta_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_cantidad := (v_item ->> 'cantidad')::numeric;

    if v_cantidad is null or v_cantidad <= 0 then
      raise exception 'Cantidad inválida en el producto %', coalesce(v_item ->> 'producto_id', '?');
    end if;

    -- FOR UPDATE bloquea la fila: dos cajas vendiendo el mismo producto
    -- al mismo tiempo no pueden dejar el stock en negativo.
    select * into v_producto
    from productos
    where id = (v_item ->> 'producto_id')::bigint
    for update;

    if not found then
      raise exception 'El producto % no existe', v_item ->> 'producto_id';
    end if;

    if not v_producto.activo then
      raise exception 'El producto "%" está inactivo', v_producto.nombre;
    end if;

    if v_producto.stock_actual < v_cantidad then
      raise exception 'Stock insuficiente de "%": disponible %, solicitado %',
        v_producto.nombre, v_producto.stock_actual, v_cantidad;
    end if;

    v_precio   := coalesce((v_item ->> 'precio_unitario')::numeric, v_producto.precio_venta);
    v_subtotal := round(v_precio * v_cantidad, 2);

    insert into detalle_ventas (venta_id, producto_id, cantidad, precio_unitario, subtotal)
    values (v_venta_id, v_producto.id, v_cantidad, v_precio, v_subtotal);

    update productos
    set stock_actual = stock_actual - v_cantidad
    where id = v_producto.id;

    v_total := v_total + v_subtotal;
  end loop;

  if p_monto_recibido is not null then
    if p_monto_recibido < v_total then
      raise exception 'El monto recibido (%) es menor al total de la venta (%)', p_monto_recibido, v_total;
    end if;
    v_cambio := p_monto_recibido - v_total;
  end if;

  update ventas
  set total = v_total, cambio_devuelto = v_cambio
  where id = v_venta_id;

  return v_venta_id;
end;
$$;

-- ------------------------------------------------------------
-- cancelar_venta
--   Marca la venta como cancelada y regresa el stock al inventario.
-- ------------------------------------------------------------
create or replace function cancelar_venta(p_venta_id bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_estado estado_venta;
begin
  select estado into v_estado
  from ventas
  where id = p_venta_id
  for update;

  if not found then
    raise exception 'La venta % no existe', p_venta_id;
  end if;

  if v_estado = 'cancelada' then
    raise exception 'La venta % ya estaba cancelada', p_venta_id;
  end if;

  -- Se agrupa por producto: si el mismo artículo aparece en dos
  -- renglones del ticket, hay que devolver la suma, no un solo renglón.
  update productos p
  set stock_actual = p.stock_actual + d.cantidad_total
  from (
    select producto_id, sum(cantidad) as cantidad_total
    from detalle_ventas
    where venta_id = p_venta_id
    group by producto_id
  ) d
  where p.id = d.producto_id;

  update ventas set estado = 'cancelada' where id = p_venta_id;
end;
$$;

-- ------------------------------------------------------------
-- crear_compra
--   p_items: [{ "producto_id": 1, "cantidad": 10, "precio_unitario": 12.00,
--               "actualizar_precio_compra": true }]
--   actualizar_precio_compra (opcional, default false): además de sumar
--   stock, deja el nuevo costo en productos.precio_compra.
-- ------------------------------------------------------------
create or replace function crear_compra(
  p_usuario_id     bigint,
  p_items          jsonb,
  p_proveedor      varchar default null,
  p_numero_factura varchar default null
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_compra_id bigint;
  v_total     numeric(12,2) := 0;
  v_item      jsonb;
  v_producto  productos%rowtype;
  v_cantidad  numeric(10,3);
  v_precio    numeric(10,2);
  v_subtotal  numeric(12,2);
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'La compra debe incluir al menos un producto';
  end if;

  if not exists (select 1 from usuarios where id = p_usuario_id and activo) then
    raise exception 'El usuario % no existe o está inactivo', p_usuario_id;
  end if;

  insert into compras (usuario_id, proveedor, numero_factura, total)
  values (p_usuario_id, p_proveedor, p_numero_factura, 0)
  returning id into v_compra_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_cantidad := (v_item ->> 'cantidad')::numeric;
    v_precio   := (v_item ->> 'precio_unitario')::numeric;

    if v_cantidad is null or v_cantidad <= 0 then
      raise exception 'Cantidad inválida en el producto %', coalesce(v_item ->> 'producto_id', '?');
    end if;

    if v_precio is null or v_precio < 0 then
      raise exception 'Precio unitario inválido en el producto %', coalesce(v_item ->> 'producto_id', '?');
    end if;

    select * into v_producto
    from productos
    where id = (v_item ->> 'producto_id')::bigint
    for update;

    if not found then
      raise exception 'El producto % no existe', v_item ->> 'producto_id';
    end if;

    v_subtotal := round(v_precio * v_cantidad, 2);

    insert into detalle_compras (compra_id, producto_id, cantidad, precio_unitario, subtotal)
    values (v_compra_id, v_producto.id, v_cantidad, v_precio, v_subtotal);

    update productos
    set stock_actual  = stock_actual + v_cantidad,
        precio_compra = case
          when coalesce((v_item ->> 'actualizar_precio_compra')::boolean, false)
          then v_precio
          else precio_compra
        end
    where id = v_producto.id;

    v_total := v_total + v_subtotal;
  end loop;

  update compras set total = v_total where id = v_compra_id;

  return v_compra_id;
end;
$$;

-- ------------------------------------------------------------
-- Reportes
-- ------------------------------------------------------------

-- Ventas agrupadas por día
create or replace function reporte_ventas(
  p_desde timestamptz default null,
  p_hasta timestamptz default null
)
returns table (
  fecha           date,
  num_ventas      bigint,
  total           numeric,
  ticket_promedio numeric
)
language sql
stable
security definer
set search_path = public
as $$
  select
    (fecha_venta at time zone 'UTC')::date as fecha,
    count(*)                               as num_ventas,
    sum(total)                             as total,
    round(avg(total), 2)                   as ticket_promedio
  from ventas
  where estado = 'completada'
    and (p_desde is null or fecha_venta >= p_desde)
    and (p_hasta is null or fecha_venta <= p_hasta)
  group by 1
  order by 1 desc;
$$;

-- Productos más vendidos
create or replace function reporte_top_productos(
  p_desde  timestamptz default null,
  p_hasta  timestamptz default null,
  p_limite integer     default 10
)
returns table (
  producto_id       bigint,
  nombre            varchar,
  cantidad_vendida  numeric,
  ingresos          numeric
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.nombre,
    sum(d.cantidad) as cantidad_vendida,
    sum(d.subtotal) as ingresos
  from detalle_ventas d
  join ventas    v on v.id = d.venta_id and v.estado = 'completada'
  join productos p on p.id = d.producto_id
  where (p_desde is null or v.fecha_venta >= p_desde)
    and (p_hasta is null or v.fecha_venta <= p_hasta)
  group by p.id, p.nombre
  order by cantidad_vendida desc
  limit greatest(coalesce(p_limite, 10), 1);
$$;

-- Foto del inventario: cuánto hay y cuánto vale
create or replace function reporte_inventario()
returns table (
  total_productos     bigint,
  productos_activos   bigint,
  productos_sin_stock bigint,
  productos_bajo_min  bigint,
  valor_costo         numeric,
  valor_venta         numeric,
  utilidad_estimada   numeric
)
language sql
stable
security definer
set search_path = public
as $$
  select
    count(*),
    count(*) filter (where activo),
    count(*) filter (where stock_actual <= 0),
    count(*) filter (where activo and stock_actual <= stock_minimo),
    coalesce(round(sum(stock_actual * precio_compra), 2), 0),
    coalesce(round(sum(stock_actual * precio_venta), 2), 0),
    coalesce(round(sum(stock_actual * (precio_venta - precio_compra)), 2), 0)
  from productos;
$$;

-- ------------------------------------------------------------
-- Permisos: sólo la llave secreta (service_role) puede ejecutarlas.
-- ------------------------------------------------------------
revoke all on function crear_venta(bigint, jsonb, metodo_pago, numeric)  from public, anon, authenticated;
revoke all on function cancelar_venta(bigint)                            from public, anon, authenticated;
revoke all on function crear_compra(bigint, jsonb, varchar, varchar)     from public, anon, authenticated;
revoke all on function reporte_ventas(timestamptz, timestamptz)          from public, anon, authenticated;
revoke all on function reporte_top_productos(timestamptz, timestamptz, integer) from public, anon, authenticated;
revoke all on function reporte_inventario()                              from public, anon, authenticated;

grant execute on function crear_venta(bigint, jsonb, metodo_pago, numeric)  to service_role;
grant execute on function cancelar_venta(bigint)                            to service_role;
grant execute on function crear_compra(bigint, jsonb, varchar, varchar)     to service_role;
grant execute on function reporte_ventas(timestamptz, timestamptz)          to service_role;
grant execute on function reporte_top_productos(timestamptz, timestamptz, integer) to service_role;
grant execute on function reporte_inventario()                              to service_role;

-- SOLO DESARROLLO: si vas a probar con la llave publishable (anon),
-- descomenta esto junto con el bloque "SOLO DESARROLLO" de 01_esquema.sql.
-- grant execute on all functions in schema public to anon;

