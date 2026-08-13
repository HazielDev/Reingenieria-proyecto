-- ============================================================
--  Santiago Shop — Datos de ejemplo (opcional)
--
--  No incluye usuarios: el primer usuario se crea desde la API con
--  POST /api/auth/registro (si la tabla usuarios está vacía, ese
--  primer registro se convierte en admin automáticamente).
-- ============================================================

insert into categorias (nombre, descripcion) values
  ('Abarrotes',   'Productos secos y enlatados'),
  ('Bebidas',     'Refrescos, aguas y jugos'),
  ('Lácteos',     'Leche, quesos y derivados'),
  ('Panadería',   'Pan dulce y de sal'),
  ('Limpieza',    'Artículos de limpieza del hogar'),
  ('Botanas',     'Frituras, dulces y snacks')
on conflict do nothing;

insert into productos
  (categoria_id, codigo_barras, nombre, descripcion, precio_compra, precio_venta, stock_actual, stock_minimo, unidad_medida)
values
  ((select id from categorias where nombre = 'Abarrotes'), '7501000110010', 'Arroz Súper Extra 1kg',      'Arroz blanco grano largo',      18.50,  26.00, 40.000, 10.000, 'pieza'),
  ((select id from categorias where nombre = 'Abarrotes'), '7501000110027', 'Frijol Negro a granel',      'Frijol negro seleccionado',     28.00,  38.00, 25.500,  8.000, 'kg'),
  ((select id from categorias where nombre = 'Abarrotes'), '7501000110034', 'Aceite Vegetal 900ml',       NULL,                            32.00,  45.00, 18.000,  6.000, 'pieza'),
  ((select id from categorias where nombre = 'Bebidas'),   '7501055300013', 'Refresco Cola 600ml',        'Botella individual',            12.00,  20.00, 60.000, 24.000, 'pieza'),
  ((select id from categorias where nombre = 'Bebidas'),   '7501055300020', 'Agua Natural 1L',            NULL,                             6.50,  12.00, 48.000, 24.000, 'pieza'),
  ((select id from categorias where nombre = 'Bebidas'),   '7501055300037', 'Jugo de Naranja 1L',         'Jugo pasteurizado',             18.00,  29.00,  4.000,  6.000, 'litro'),
  ((select id from categorias where nombre = 'Lácteos'),   '7501020500019', 'Leche Entera 1L',            NULL,                            19.00,  27.50, 30.000, 12.000, 'litro'),
  ((select id from categorias where nombre = 'Lácteos'),   '7501020500026', 'Queso Panela 400g',          'Queso fresco',                  42.00,  62.00,  9.000,  5.000, 'pieza'),
  ((select id from categorias where nombre = 'Panadería'), NULL,            'Bolillo',                    'Pieza de pan de sal',            1.80,   4.00, 80.000, 20.000, 'pieza'),
  ((select id from categorias where nombre = 'Panadería'), NULL,            'Concha de vainilla',         'Pan dulce tradicional',          6.00,  12.00, 35.000, 15.000, 'pieza'),
  ((select id from categorias where nombre = 'Limpieza'),  '7501025400015', 'Detergente en polvo 1kg',    NULL,                            34.00,  49.00, 12.000,  5.000, 'pieza'),
  ((select id from categorias where nombre = 'Limpieza'),  '7501025400022', 'Cloro 950ml',                'Blanqueador multiusos',         14.00,  23.00,  3.000,  5.000, 'pieza'),
  ((select id from categorias where nombre = 'Botanas'),   '7501030700011', 'Papas Fritas 45g',           NULL,                             9.00,  17.00, 50.000, 20.000, 'pieza'),
  ((select id from categorias where nombre = 'Botanas'),   '7501030700028', 'Cacahuates Salados 120g',    NULL,                            11.00,  19.00, 22.000, 10.000, 'paquete')
on conflict (codigo_barras) do nothing;
