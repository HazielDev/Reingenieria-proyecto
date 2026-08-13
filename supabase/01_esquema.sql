-- ============================================================
--  Santiago Shop — Esquema base (PostgreSQL / Supabase)
--  Traducción del DDL original de MySQL:
--    AUTO_INCREMENT      -> GENERATED ALWAYS AS IDENTITY
--    ENUM('a','b')       -> CREATE TYPE ... AS ENUM
--    DECIMAL             -> NUMERIC
--    TIMESTAMP/DATETIME  -> TIMESTAMP
--    TINYINT             -> SMALLINT
--
--  Los nombres de los tipos ENUM (rol_usuario, tipo_unidad, tipo_pago,
--  estado_venta) son los que YA existen en el proyecto de Supabase.
--
--  Todo el archivo es idempotente (IF NOT EXISTS): si ya tienes las
--  tablas creadas con datos, este script NO las toca ni las borra.
--  Sobre una base ya poblada sólo agrega índices, vistas y activa RLS.
--
--  Ejecutar en: Supabase Dashboard -> SQL Editor
--  Orden: 01_esquema.sql -> 02_funciones.sql -> 03_seed.sql (opcional)
-- ============================================================

-- ------------------------------------------------------------
-- Tipos enumerados
-- ------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'rol_usuario') then
    create type rol_usuario as enum ('admin', 'cajero', 'cliente');
  end if;

  if not exists (select 1 from pg_type where typname = 'tipo_unidad') then
    create type tipo_unidad as enum ('pieza', 'kg', 'litro', 'paquete');
  end if;

  if not exists (select 1 from pg_type where typname = 'tipo_pago') then
    create type tipo_pago as enum ('efectivo', 'tarjeta', 'transferencia');
  end if;

  if not exists (select 1 from pg_type where typname = 'estado_venta') then
    create type estado_venta as enum ('completada', 'cancelada');
  end if;
end
$$;

-- ------------------------------------------------------------
-- usuarios
-- ------------------------------------------------------------
create table if not exists usuarios (
  id            bigint generated always as identity primary key,
  nombre        varchar(100)  not null,
  email         varchar(150)  not null unique,
  password_hash varchar(255)  not null,
  rol           rol_usuario   not null default 'cajero',
  activo        boolean       not null default true,
  creado_en     timestamp     not null default current_timestamp
);

-- El email se guarda siempre en minúsculas para que el UNIQUE sea real
create index if not exists idx_usuarios_rol on usuarios (rol);

-- ------------------------------------------------------------
-- categorias
-- ------------------------------------------------------------
create table if not exists categorias (
  id          integer generated always as identity primary key,
  nombre      varchar(80)  not null,
  descripcion varchar(255)
);

-- Índice normal, no único: si ya tienes categorías con nombres repetidos
-- un índice único abortaría el script.
create index if not exists idx_categorias_nombre on categorias (lower(nombre));

-- ------------------------------------------------------------
-- productos
-- ------------------------------------------------------------
create table if not exists productos (
  id            bigint generated always as identity primary key,
  categoria_id  integer        not null,
  codigo_barras varchar(50)    unique,
  nombre        varchar(150)   not null,
  descripcion   text,
  precio_compra numeric(10,2)  not null,
  precio_venta  numeric(10,2)  not null,
  stock_actual  numeric(10,3)  not null default 0.000,
  stock_minimo  numeric(10,3)  not null default 5.000,
  unidad_medida tipo_unidad  not null default 'pieza',
  activo        boolean        not null default true,
  constraint fk_productos_categoria foreign key (categoria_id) references categorias (id),
  constraint chk_productos_precio_compra check (precio_compra >= 0),
  constraint chk_productos_precio_venta  check (precio_venta  >= 0),
  constraint chk_productos_stock         check (stock_actual  >= 0)
);

create index if not exists idx_productos_categoria on productos (categoria_id);
create index if not exists idx_productos_activo    on productos (activo);
create index if not exists idx_productos_nombre    on productos (lower(nombre));

-- ------------------------------------------------------------
-- opiniones_producto
-- ------------------------------------------------------------
create table if not exists opiniones_producto (
  id           bigint generated always as identity primary key,
  producto_id  bigint    not null,
  usuario_id   bigint    not null,
  calificacion smallint  not null check (calificacion between 1 and 5),
  comentario   text,
  creado_en    timestamp   not null default current_timestamp,
  constraint fk_opiniones_producto foreign key (producto_id) references productos (id) on delete cascade,
  constraint fk_opiniones_usuario  foreign key (usuario_id)  references usuarios  (id) on delete cascade
);

create index if not exists idx_opiniones_producto on opiniones_producto (producto_id);
create index if not exists idx_opiniones_usuario  on opiniones_producto (usuario_id);

-- ------------------------------------------------------------
-- compras
-- ------------------------------------------------------------
create table if not exists compras (
  id             bigint generated always as identity primary key,
  usuario_id     bigint         not null,
  proveedor      varchar(150),
  numero_factura varchar(50),
  total          numeric(12,2)  not null,
  fecha_compra   timestamp      not null default current_timestamp,
  constraint fk_compras_usuario foreign key (usuario_id) references usuarios (id)
);

create index if not exists idx_compras_usuario on compras (usuario_id);
create index if not exists idx_compras_fecha   on compras (fecha_compra desc);

-- ------------------------------------------------------------
-- detalle_compras
-- ------------------------------------------------------------
create table if not exists detalle_compras (
  id              bigint generated always as identity primary key,
  compra_id       bigint         not null,
  producto_id     bigint         not null,
  cantidad        numeric(10,3)  not null check (cantidad > 0),
  precio_unitario numeric(10,2)  not null check (precio_unitario >= 0),
  subtotal        numeric(12,2)  not null,
  constraint fk_detcompra_compra   foreign key (compra_id)   references compras  (id) on delete cascade,
  constraint fk_detcompra_producto foreign key (producto_id) references productos (id)
);

create index if not exists idx_detcompra_compra   on detalle_compras (compra_id);
create index if not exists idx_detcompra_producto on detalle_compras (producto_id);

-- ------------------------------------------------------------
-- ventas
-- ------------------------------------------------------------
create table if not exists ventas (
  id              bigint generated always as identity primary key,
  usuario_id      bigint        not null,
  total           numeric(12,2) not null,
  metodo_pago     tipo_pago     not null default 'efectivo',
  monto_recibido  numeric(12,2),
  cambio_devuelto numeric(12,2),
  estado          estado_venta  not null default 'completada',
  fecha_venta     timestamp     not null default current_timestamp,
  constraint fk_ventas_usuario foreign key (usuario_id) references usuarios (id)
);

create index if not exists idx_ventas_usuario on ventas (usuario_id);
create index if not exists idx_ventas_fecha   on ventas (fecha_venta desc);
create index if not exists idx_ventas_estado  on ventas (estado);

-- ------------------------------------------------------------
-- detalle_ventas
-- ------------------------------------------------------------
create table if not exists detalle_ventas (
  id              bigint generated always as identity primary key,
  venta_id        bigint         not null,
  producto_id     bigint         not null,
  cantidad        numeric(10,3)  not null check (cantidad > 0),
  precio_unitario numeric(10,2)  not null check (precio_unitario >= 0),
  subtotal        numeric(12,2)  not null,
  constraint fk_detventa_venta    foreign key (venta_id)    references ventas   (id) on delete cascade,
  constraint fk_detventa_producto foreign key (producto_id) references productos (id)
);

create index if not exists idx_detventa_venta    on detalle_ventas (venta_id);
create index if not exists idx_detventa_producto on detalle_ventas (producto_id);

-- ------------------------------------------------------------
-- Vistas de apoyo (no modifican tus tablas)
-- ------------------------------------------------------------

-- Productos que llegaron al stock mínimo
create or replace view vista_productos_bajo_stock
with (security_invoker = true) as
select
  p.id, p.nombre, p.codigo_barras, p.stock_actual, p.stock_minimo,
  p.unidad_medida, p.precio_compra, p.precio_venta,
  p.categoria_id, c.nombre as categoria,
  (p.stock_minimo - p.stock_actual) as faltante
from productos p
join categorias c on c.id = p.categoria_id
where p.activo and p.stock_actual <= p.stock_minimo;

-- Promedio de calificaciones por producto
create or replace view vista_calificaciones_producto
with (security_invoker = true) as
select
  producto_id,
  round(avg(calificacion)::numeric, 2) as promedio,
  count(*)                             as total_opiniones
from opiniones_producto
group by producto_id;

-- ------------------------------------------------------------
-- Row Level Security
-- ------------------------------------------------------------
-- Se activa RLS sin políticas públicas: nadie puede leer/escribir con la
-- llave publishable (anon). El backend usa la llave SECRETA (service_role),
-- que ignora RLS. Toda la autorización vive en la API (roles admin/cajero/
-- cliente), así que la base de datos queda cerrada al mundo exterior.
alter table usuarios           enable row level security;
alter table categorias         enable row level security;
alter table productos          enable row level security;
alter table opiniones_producto enable row level security;
alter table compras            enable row level security;
alter table detalle_compras    enable row level security;
alter table ventas             enable row level security;
alter table detalle_ventas     enable row level security;

-- ------------------------------------------------------------
-- SOLO DESARROLLO (opcional)
-- ------------------------------------------------------------
-- Si todavía no tienes la llave secreta y quieres probar la API con la
-- llave publishable, descomenta este bloque. NO lo dejes en producción:
-- abre las tablas a cualquiera que tenga tu llave pública.
--
-- create policy dev_anon_todo on categorias         for all to anon using (true) with check (true);
-- create policy dev_anon_todo on productos          for all to anon using (true) with check (true);
-- create policy dev_anon_todo on usuarios           for all to anon using (true) with check (true);
-- create policy dev_anon_todo on opiniones_producto for all to anon using (true) with check (true);
-- create policy dev_anon_todo on compras            for all to anon using (true) with check (true);
-- create policy dev_anon_todo on detalle_compras    for all to anon using (true) with check (true);
-- create policy dev_anon_todo on ventas             for all to anon using (true) with check (true);
-- create policy dev_anon_todo on detalle_ventas     for all to anon using (true) with check (true);
