import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from '$env/dynamic/private';
import { ErrorApi } from './respuestas.js';

export { hashearPassword, verificarPassword } from './password.js';

// ============================================================
//  JWT (HS256) firmado a mano con HMAC-SHA256
// ============================================================

const secreto = env.JWT_SECRET || '';
const VIGENCIA = Number(env.JWT_EXPIRA_EN || 43200); // 12 h

if (!secreto) {
	console.warn(
		'\n[santiago-shop] AVISO: JWT_SECRET no está configurado.\n' +
			'  Se usará un secreto temporal: las sesiones morirán al reiniciar el servidor.\n'
	);
}
const llaveFirma = secreto || randomBytes(48).toString('hex');

const b64url = (buf) => Buffer.from(buf).toString('base64url');

function firmar(contenido) {
	return createHmac('sha256', llaveFirma).update(contenido).digest('base64url');
}

/**
 * @param {{ sub: number, email: string, rol: string, nombre: string }} datos
 */
export function crearToken(datos) {
	const ahora = Math.floor(Date.now() / 1000);
	const encabezado = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
	const cuerpo = b64url(JSON.stringify({ ...datos, iat: ahora, exp: ahora + VIGENCIA }));
	const contenido = `${encabezado}.${cuerpo}`;
	return {
		token: `${contenido}.${firmar(contenido)}`,
		expira_en: VIGENCIA,
		expira_el: new Date((ahora + VIGENCIA) * 1000).toISOString()
	};
}

/**
 * Devuelve el payload si el token es válido, o null.
 * @param {string} token
 */
export function verificarToken(token) {
	if (!token) return null;

	const partes = token.split('.');
	if (partes.length !== 3) return null;

	const [encabezado, cuerpo, firma] = partes;
	const esperada = Buffer.from(firmar(`${encabezado}.${cuerpo}`));
	const recibida = Buffer.from(firma);

	if (esperada.length !== recibida.length || !timingSafeEqual(esperada, recibida)) return null;

	try {
		const datos = JSON.parse(Buffer.from(cuerpo, 'base64url').toString('utf8'));
		if (typeof datos.exp !== 'number' || datos.exp < Math.floor(Date.now() / 1000)) return null;
		return datos;
	} catch {
		return null;
	}
}

// ============================================================
//  Guardas de autorización
// ============================================================

export const COOKIE_SESION = 'sesion';

export { ROLES } from './constantes.js';

/**
 * Exige sesión válida.
 * @param {App.Locals} locals
 */
export function requiereSesion(locals) {
	if (!locals.usuario) {
		throw new ErrorApi('Necesitas iniciar sesión para hacer esto', 401);
	}
	return locals.usuario;
}

/**
 * Exige sesión con alguno de los roles indicados.
 * @param {App.Locals} locals
 * @param {readonly string[]} roles
 */
export function requiereRol(locals, roles) {
	const usuario = requiereSesion(locals);
	if (!roles.includes(usuario.rol)) {
		throw new ErrorApi(
			`No tienes permiso para esta operación (se requiere: ${roles.join(' o ')})`,
			403
		);
	}
	return usuario;
}

/** Atajos para las combinaciones que se repiten. */
export const soloAdmin = (locals) => requiereRol(locals, ['admin']);
export const soloPersonal = (locals) => requiereRol(locals, ['admin', 'cajero']);
