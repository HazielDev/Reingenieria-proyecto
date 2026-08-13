import { ok, manejador } from '$lib/server/respuestas.js';
import { COOKIE_SESION } from '$lib/server/auth.js';

/**
 * POST /api/auth/logout
 * Borra la cookie de sesión. Los tokens Bearer se invalidan solos al expirar.
 */
export const POST = manejador(async ({ cookies }) => {
	cookies.delete(COOKIE_SESION, { path: '/' });
	return ok({ mensaje: 'Sesión cerrada' });
});
