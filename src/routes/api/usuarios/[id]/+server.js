import { supabase } from '$lib/server/supabase.js';
import { ok, desempacar, manejador, ErrorApi, sinContenido } from '$lib/server/respuestas.js';
import { soloAdmin, hashearPassword, ROLES } from '$lib/server/auth.js';
import { leerJson, texto, email, password, enumerado, booleano, idRuta } from '$lib/server/validacion.js';

const CAMPOS = 'id, nombre, email, rol, activo, creado_en';

/** GET /api/usuarios/:id — admin. */
export const GET = manejador(async ({ params, locals }) => {
	soloAdmin(locals);
	const id = idRuta(params.id);

	const usuario = desempacar(
		await supabase.from('usuarios').select(CAMPOS).eq('id', id).maybeSingle()
	);
	if (!usuario) throw new ErrorApi('Usuario no encontrado', 404);

	return ok(usuario);
});

/**
 * PATCH /api/usuarios/:id — admin.
 * Body: { nombre?, email?, password?, rol?, activo? }
 */
export const PATCH = manejador(async ({ params, request, locals }) => {
	const admin = soloAdmin(locals);
	const id = idRuta(params.id);
	const cuerpo = await leerJson(request);

	/** @type {Record<string, any>} */
	const cambios = {};

	const nombre = texto(cuerpo, 'nombre', { max: 100, min: 2, requerido: false });
	if (nombre !== undefined) cambios.nombre = nombre;

	const correo = email(cuerpo, 'email', { requerido: false });
	if (correo !== undefined) cambios.email = correo;

	const clave = password(cuerpo, 'password', { requerido: false });
	if (clave !== undefined) cambios.password_hash = await hashearPassword(clave);

	const rol = enumerado(cuerpo, 'rol', ROLES, { requerido: false });
	if (rol !== undefined) cambios.rol = rol;

	const activo = booleano(cuerpo, 'activo');
	if (activo !== undefined) cambios.activo = activo;

	if (Object.keys(cambios).length === 0) {
		throw new ErrorApi('No enviaste ningún campo para actualizar', 422);
	}

	// Un admin no puede quitarse a sí mismo el acceso y dejar el sistema sin dueño.
	if (admin.id === id && (cambios.activo === false || (cambios.rol && cambios.rol !== 'admin'))) {
		throw new ErrorApi('No puedes quitarte a ti mismo el rol de admin ni desactivar tu cuenta', 409);
	}

	const usuario = desempacar(
		await supabase.from('usuarios').update(cambios).eq('id', id).select(CAMPOS).maybeSingle()
	);
	if (!usuario) throw new ErrorApi('Usuario no encontrado', 404);

	return ok(usuario);
});

/**
 * DELETE /api/usuarios/:id — admin.
 * Baja lógica (activo = false). Con ?definitivo=true borra la fila, lo que
 * sólo funciona si el usuario no tiene ventas o compras registradas.
 */
export const DELETE = manejador(async ({ params, url, locals }) => {
	const admin = soloAdmin(locals);
	const id = idRuta(params.id);

	if (admin.id === id) throw new ErrorApi('No puedes eliminar tu propia cuenta', 409);

	if (url.searchParams.get('definitivo') === 'true') {
		const borrado = desempacar(
			await supabase.from('usuarios').delete().eq('id', id).select('id').maybeSingle()
		);
		if (!borrado) throw new ErrorApi('Usuario no encontrado', 404);
		return sinContenido();
	}

	const usuario = desempacar(
		await supabase.from('usuarios').update({ activo: false }).eq('id', id).select(CAMPOS).maybeSingle()
	);
	if (!usuario) throw new ErrorApi('Usuario no encontrado', 404);

	return ok(usuario);
});
