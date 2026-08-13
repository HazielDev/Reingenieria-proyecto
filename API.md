# Santiago Shop — API

Backend REST sobre SvelteKit + Supabase (PostgreSQL).

## Puesta en marcha

### 1. Base de datos

En **Supabase Dashboard → SQL Editor**, ejecuta en orden:

| Archivo | Qué hace | ¿Obligatorio? |
| --- | --- | --- |
| `supabase/01_esquema.sql` | Tablas, tipos ENUM, índices, vistas y RLS | Sí |
| `supabase/02_funciones.sql` | Funciones de venta, compra y reportes | Sí |
| `supabase/03_seed.sql` | Categorías y productos de ejemplo | No — el proyecto ya tiene datos |

Ambos scripts son **idempotentes**: usan `IF NOT EXISTS` y `CREATE OR REPLACE`,
así que sobre la base que ya tienes poblada no borran ni modifican filas. Lo
único que agregan es lo que falta (índices, las dos vistas, las funciones) y
activan RLS.

> Tu DDL original era MySQL. `01_esquema.sql` es la traducción a PostgreSQL
> (`AUTO_INCREMENT` → `identity`, `ENUM(...)` → `CREATE TYPE`, `DECIMAL` →
> `NUMERIC`). Los nombres de los tipos ENUM son los que ya existen en el
> proyecto: `rol_usuario`, **`tipo_unidad`**, **`tipo_pago`** y `estado_venta`.
> Las fechas son `timestamp` sin zona horaria, igual que en tus tablas.

### 2. Variables de entorno

Copia `.env.example` a `.env` y completa **`SUPABASE_SECRET_KEY`**
(Dashboard → Project Settings → API Keys → *Secret keys*, empieza con `sb_secret_`).

Es indispensable: el esquema activa RLS sin políticas públicas, así que con la
llave *publishable* todas las consultas responden vacías y las escrituras
fallan. La llave secreta vive sólo en el servidor y nunca llega al navegador.

### 3. Arrancar

```bash
npm run dev
```

- Tester visual: <http://localhost:5173/>
- Índice de la API: <http://localhost:5173/api>

### 4. Contraseñas de los usuarios que ya existen

Los 16 usuarios que ya estaban en la base tienen un `password_hash` de relleno
(`$2a$12$e8Y...`, 25 caracteres). No es un bcrypt válido —uno real mide 60—, así
que con ese valor **nadie puede iniciar sesión**, ni con esta API ni con
ninguna otra. Hay que asignarles una contraseña real:

```bash
npm run clave -- admin@abarrotes.com miClaveSegura
npm run clave -- cajero@abarrotes.com otraClave cajero   # opcional: también fija el rol
```

El script hashea con scrypt en el formato que espera la API y actualiza la fila
por correo. Repítelo con cada cuenta que vayas a usar.

> Si algún día arrancas con la tabla `usuarios` vacía, el primer registro por
> `POST /api/auth/registro` se guarda como **admin** automáticamente. Con la
> tabla ya poblada ese atajo no aplica: `/api/auth/registro` crea cuentas de rol
> `cliente`, y el personal se da de alta desde `/api/usuarios` con sesión de admin.

## Convenciones

**Respuesta correcta**

```json
{ "ok": true, "datos": { }, "paginacion": { "pagina": 1, "limite": 50, "total": 120, "paginas": 3 } }
```

**Respuesta con error**

```json
{ "ok": false, "error": "Stock insuficiente de \"Bolillo\": disponible 3, solicitado 10" }
```

| Código | Significado |
| --- | --- |
| 400 | Petición mal formada |
| 401 | Falta sesión |
| 403 | Sesión válida sin permisos suficientes |
| 404 | No existe |
| 409 | Conflicto (duplicado, o el registro está en uso) |
| 415 | El cuerpo no es JSON |
| 422 | Datos inválidos o regla de negocio incumplida |

**Autenticación.** `POST /api/auth/login` devuelve un JWT y además deja una
cookie `sesion` httpOnly. Desde el navegador no hay que hacer nada; desde otro
cliente se manda el token:

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
```

**Roles.** `admin` (todo), `cajero` (vender, alta de productos, ver sus propias
ventas), `cliente` (catálogo y opiniones).

**Paginación.** `?pagina=1&limite=50` en todos los listados (máximo 200).

## Endpoints

### Autenticación

| Método | Ruta | Acceso | Notas |
| --- | --- | --- | --- |
| POST | `/api/auth/registro` | público | `{ nombre, email, password, rol? }`. El primero es admin. |
| POST | `/api/auth/login` | público | `{ email, password }` → token + cookie |
| POST | `/api/auth/logout` | público | Borra la cookie |
| GET | `/api/auth/yo` | sesión | Perfil actual |
| PATCH | `/api/auth/yo` | sesión | `{ nombre?, email?, password_actual?, password_nuevo? }` |

### Usuarios — admin

| Método | Ruta | Notas |
| --- | --- | --- |
| GET | `/api/usuarios` | `?buscar= &rol= &activo=` |
| POST | `/api/usuarios` | `{ nombre, email, password, rol?, activo? }` |
| GET | `/api/usuarios/:id` | |
| PATCH | `/api/usuarios/:id` | Cualquier campo, incluida la contraseña |
| DELETE | `/api/usuarios/:id` | Baja lógica; `?definitivo=true` borra la fila |

### Categorías

| Método | Ruta | Acceso | Notas |
| --- | --- | --- | --- |
| GET | `/api/categorias` | público | `?buscar= &con_conteo=true` |
| POST | `/api/categorias` | admin | `{ nombre, descripcion? }` |
| GET | `/api/categorias/:id` | público | |
| PATCH | `/api/categorias/:id` | admin | |
| DELETE | `/api/categorias/:id` | admin | Falla con 409 si tiene productos |

### Productos

| Método | Ruta | Acceso | Notas |
| --- | --- | --- | --- |
| GET | `/api/productos` | público | Ver filtros abajo |
| POST | `/api/productos` | personal | `{ categoria_id, nombre, precio_compra, precio_venta, codigo_barras?, descripcion?, stock_actual?, stock_minimo?, unidad_medida?, activo? }` |
| GET | `/api/productos/:id` | público | Incluye promedio de calificaciones |
| PATCH | `/api/productos/:id` | personal | Ajustar `stock_actual` a mano requiere admin |
| DELETE | `/api/productos/:id` | admin | Baja lógica; `?definitivo=true` intenta el borrado real |
| GET | `/api/productos/codigo/:codigo` | público | Lectura del escáner de barras |

Filtros del listado: `?buscar=` (nombre, descripción o código), `?categoria_id=`,
`?activo=true|false`, `?bajo_stock=true`, `?sin_stock=true|false`, `?precio_min=`,
`?precio_max=`, `?orden=nombre|precio_venta|precio_compra|stock_actual|id`, `?dir=asc|desc`.

### Opiniones

| Método | Ruta | Acceso |
| --- | --- | --- |
| GET | `/api/productos/:id/opiniones` | público |
| POST | `/api/productos/:id/opiniones` | sesión — `{ calificacion: 1..5, comentario? }` |
| GET | `/api/opiniones/:id` | público |
| PATCH | `/api/opiniones/:id` | autor o admin |
| DELETE | `/api/opiniones/:id` | autor o admin |

### Ventas

| Método | Ruta | Acceso | Notas |
| --- | --- | --- | --- |
| GET | `/api/ventas` | personal | `?desde= &hasta= &estado= &metodo_pago= &usuario_id=`. El cajero sólo ve las suyas. |
| POST | `/api/ventas` | personal | Registra la venta y descuenta stock |
| GET | `/api/ventas/:id` | personal | Ticket con partidas |
| POST | `/api/ventas/:id/cancelar` | admin | Cancela y devuelve el stock |

```jsonc
// POST /api/ventas
{
  "items": [
    { "producto_id": 1, "cantidad": 2 },              // usa precio_venta del catálogo
    { "producto_id": 4, "cantidad": 1.5, "precio_unitario": 30.00 }
  ],
  "metodo_pago": "efectivo",                          // efectivo | tarjeta | transferencia
  "monto_recibido": 200                               // opcional: calcula el cambio
}
```

La venta se arma dentro de la función `crear_venta`: valida stock con la fila
bloqueada, inserta cabecera y detalle, descuenta inventario y calcula el
cambio. Si algo falla —stock insuficiente, producto inactivo, monto menor al
total— no se guarda nada.

### Compras

| Método | Ruta | Acceso |
| --- | --- | --- |
| GET | `/api/compras` | personal — `?desde= &hasta= &proveedor= &usuario_id=` |
| POST | `/api/compras` | admin |
| GET | `/api/compras/:id` | personal |

```jsonc
// POST /api/compras
{
  "proveedor": "Distribuidora del Norte",
  "numero_factura": "A-4471",
  "items": [
    { "producto_id": 1, "cantidad": 50, "precio_unitario": 17.80,
      "actualizar_precio_compra": true }   // opcional: deja este costo en el catálogo
  ]
}
```

### Reportes — personal

| Método | Ruta | Notas |
| --- | --- | --- |
| GET | `/api/reportes/ventas` | `?desde= &hasta= &top=10` → totales, desglose por día y top de productos |
| GET | `/api/reportes/inventario` | Valor del inventario y lista de productos por resurtir |

## Estructura del código

```
scripts/clave.js                 Asigna contraseña (y rol) a un usuario existente
src/
├── hooks.server.js              CORS y lectura de la sesión (Bearer o cookie)
├── app.d.ts                     Tipo de locals.usuario
├── lib/server/
│   ├── supabase.js              Cliente con la llave secreta
│   ├── password.js              Hash scrypt, sin dependencias de SvelteKit
│   ├── auth.js                  JWT HS256 y guardas de rol
│   ├── validacion.js            Validadores de cuerpo y querystring
│   ├── respuestas.js            Envoltura ok/error y traducción de errores de Postgres
│   └── constantes.js            ENUMs y listas de columnas
└── routes/
    ├── +page.svelte             Tester visual de la API
    └── api/**/+server.js        Endpoints
```

Las contraseñas se guardan con **scrypt** (incluido en Node, sin dependencias
externas) en el formato `scrypt$N$r$p$salt$hash`, y los tokens son **JWT HS256**
firmados con `JWT_SECRET`.
