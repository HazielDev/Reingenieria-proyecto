import { env } from '$env/dynamic/private';
import { COOKIE_SESION, verificarToken } from '$lib/server/auth.js';

const origenesPermitidos = (env.CORS_ORIGENES ?? '*')
	.split(',')
	.map((o) => o.trim())
	.filter(Boolean);

/**
 * @param {Request} request
 * @param {Headers} headers
 */
function aplicarCors(request, headers) {
	const origen = request.headers.get('origin');
	if (!origen) return;

	if (origenesPermitidos.includes('*')) {
		headers.set('access-control-allow-origin', '*');
	} else if (origenesPermitidos.includes(origen)) {
		headers.set('access-control-allow-origin', origen);
		headers.set('access-control-allow-credentials', 'true');
		headers.append('vary', 'origin');
	} else {
		return;
	}

	headers.set('access-control-allow-methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
	headers.set('access-control-allow-headers', 'content-type, authorization');
	headers.set('access-control-max-age', '86400');
}

/** @type {import('@sveltejs/kit').Handle} */
export async function handle({ event, resolve }) {
	const esApi = event.url.pathname.startsWith('/api');

	// La sesión puede venir como Bearer (clientes/apps) o como cookie (navegador).
	const encabezado = event.request.headers.get('authorization') ?? '';
	const token = encabezado.toLowerCase().startsWith('bearer ')
		? encabezado.slice(7).trim()
		: (event.cookies.get(COOKIE_SESION) ?? '');

	const datos = verificarToken(token);
	event.locals.usuario = datos
		? { id: Number(datos.sub), email: datos.email, rol: datos.rol, nombre: datos.nombre }
		: null;

	// Preflight: se responde antes de tocar el router.
	if (esApi && event.request.method === 'OPTIONS') {
		const headers = new Headers();
		aplicarCors(event.request, headers);
		return new Response(null, { status: 204, headers });
	}

	const respuesta = await resolve(event);
	if (esApi) aplicarCors(event.request, respuesta.headers);
	return respuesta;
}
