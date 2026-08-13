import { supabase } from '$lib/server/supabase.js';
import { ok, desempacar, manejador, ErrorApi } from '$lib/server/respuestas.js';
import { requiereSesion, hashearPassword, verificarPassword } from '$lib/server/auth.js';
import { leerJson, texto, email, password } from '$lib/server/validacion.js';

const CAMPOS = 'id, nombre, email, rol, activo, creado_en';

/** GET /api/auth/yo — datos del usuario de la sesión actual. */
export const GET = manejador(async ({ locals }) => {
	const sesion = requiereSesion(locals);

	const usuario = desempacar(
		await supabase.from('usuarios').select(CAMPOS).eq('id', sesion.id).single()
	);

	if (!usuario.activo) throw new ErrorApi('Tu cuenta está desactivada', 403);

	return ok(usuario);
});

/**
 * PATCH /api/auth/yo — actualizar el propio perfil.
 * Body: { nombre?, email?, password_actual?, password_nuevo? }
 * Cambiar la contraseña exige mandar la actual.
 */
export const PATCH = manejador(async ({ request, locals }) => {
	const sesion = requiereSesion(locals);
	const cuerpo = await leerJson(request);

	/** @type {Record<string, any>} */
	const cambios = {};

	const nombre = texto(cuerpo, 'nombre', { max: 100, min: 2, requerido: false });
	if (nombre !== undefined) cambios.nombre = nombre;

	const correo = email(cuerpo, 'email', { requerido: false });
	if (correo !== undefined) cambios.email = correo;

	if (cuerpo.password_nuevo !== undefined) {
		const actual = String(cuerpo.password_actual ?? '');
		if (!actual) throw new ErrorApi('Debes enviar "password_actual" para cambiar la contraseña', 422);

		const guardado = desempacar(
			await supabase.from('usuarios').select('password_hash').eq('id', sesion.id).single()
		);

		if (!(await verificarPassword(actual, guardado.password_hash))) {
			throw new ErrorApi('La contraseña actual no es correcta', 403);
		}

		cambios.password_hash = await hashearPassword(password(cuerpo, 'password_nuevo'));
	}

	if (Object.keys(cambios).length === 0) {
		throw new ErrorApi('No enviaste ningún campo para actualizar', 422);
	}

	const usuario = desempacar(
		await supabase.from('usuarios').update(cambios).eq('id', sesion.id).select(CAMPOS).single()
	);

	return ok(usuario);
});
