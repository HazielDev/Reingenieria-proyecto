import { ok, manejador } from '$lib/server/respuestas.js';
import { usaLlaveSecreta } from '$lib/server/supabase.js';

/** GET /api — índice de la API, útil para verificar que todo está en pie. */
export const GET = manejador(async ({ locals }) => {
	return ok({
		nombre: 'Santiago Shop API',
		version: '1.0.0',
		sesion: locals.usuario,
		configuracion: {
			llave_secreta: usaLlaveSecreta
				? 'configurada'
				: 'FALTA — define SUPABASE_SECRET_KEY en .env o las consultas volverán vacías'
		},
		endpoints: {
			auth: {
				'POST   /api/auth/registro': 'Crear cuenta (el primer usuario nace como admin)',
				'POST   /api/auth/login': 'Iniciar sesión, devuelve token JWT',
				'POST   /api/auth/logout': 'Cerrar sesión',
				'GET    /api/auth/yo': 'Perfil de la sesión actual',
				'PATCH  /api/auth/yo': 'Actualizar el propio perfil o contraseña'
			},
			usuarios: {
				'GET    /api/usuarios': 'Listar usuarios (admin)',
				'POST   /api/usuarios': 'Crear usuario (admin)',
				'GET    /api/usuarios/:id': 'Ver usuario (admin)',
				'PATCH  /api/usuarios/:id': 'Editar usuario (admin)',
				'DELETE /api/usuarios/:id': 'Desactivar usuario (admin)'
			},
			categorias: {
				'GET    /api/categorias': 'Listar categorías',
				'POST   /api/categorias': 'Crear categoría (admin)',
				'GET    /api/categorias/:id': 'Ver categoría',
				'PATCH  /api/categorias/:id': 'Editar categoría (admin)',
				'DELETE /api/categorias/:id': 'Eliminar categoría (admin)'
			},
			productos: {
				'GET    /api/productos': 'Listar/buscar productos',
				'POST   /api/productos': 'Crear producto (personal)',
				'GET    /api/productos/:id': 'Ver producto con su calificación',
				'PATCH  /api/productos/:id': 'Editar producto (personal)',
				'DELETE /api/productos/:id': 'Desactivar producto (admin)',
				'GET    /api/productos/codigo/:codigo': 'Buscar por código de barras'
			},
			opiniones: {
				'GET    /api/productos/:id/opiniones': 'Opiniones de un producto',
				'POST   /api/productos/:id/opiniones': 'Opinar (requiere sesión)',
				'GET    /api/opiniones/:id': 'Ver opinión',
				'PATCH  /api/opiniones/:id': 'Editar opinión (autor o admin)',
				'DELETE /api/opiniones/:id': 'Borrar opinión (autor o admin)'
			},
			ventas: {
				'GET    /api/ventas': 'Listar ventas (personal)',
				'POST   /api/ventas': 'Registrar venta y descontar stock (personal)',
				'GET    /api/ventas/:id': 'Ticket completo',
				'POST   /api/ventas/:id/cancelar': 'Cancelar venta y devolver stock (admin)'
			},
			compras: {
				'GET    /api/compras': 'Listar compras (personal)',
				'POST   /api/compras': 'Registrar compra y sumar stock (admin)',
				'GET    /api/compras/:id': 'Detalle de la compra'
			},
			reportes: {
				'GET    /api/reportes/ventas': 'Ventas por día, totales y top de productos',
				'GET    /api/reportes/inventario': 'Valor del inventario y productos por resurtir'
			}
		}
	});
});
