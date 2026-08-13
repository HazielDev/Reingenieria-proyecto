import { supabase } from '$lib/server/supabase.js';
import { ok, desempacar, desempacarLista, manejador, ErrorApi } from '$lib/server/respuestas.js';
import { COOKIE_SESION, crearToken, hashearPassword, ROLES } from '$lib/server/auth.js';
import { leerJson, texto, email, password, enumerado } from '$lib/server/validacion.js';

const CAMPOS = 'id, nombre, email, rol, activo, creado_en';

/**
 * POST /api/auth/registro
 * Alta de usuario.
 *  - Sin sesión: sólo se puede crear rol "cliente".
 *  - Con sesión de admin: se puede crear cualquier rol.
 *  - Si la tabla usuarios está vacía, el primer registro nace como admin
 *    (así se arranca el sistema sin tocar la base de datos a mano).
 */
export const POST = manejador(async ({ request, locals, cookies }) => {
	const cuerpo = await leerJson(request);

	const nombre = texto(cuerpo, 'nombre', { max: 100, min: 2 });
	const correo = email(cuerpo);
	const clave = password(cuerpo);

	const { total } = desempacarLista(
		await supabase.from('usuarios').select('id', { count: 'exact', head: true })
	);
	const primerUsuario = total === 0;

	const rolPedido = enumerado(cuerpo, 'rol', ROLES, { requerido: false });
	let rol = 'cliente';

	if (primerUsuario) {
		rol = 'admin';
	} else if (rolPedido && rolPedido !== 'cliente') {
		if (locals.usuario?.rol !== 'admin') {
			throw new ErrorApi('Sólo un administrador puede crear usuarios con ese rol', 403);
		}
		rol = rolPedido;
	}

	const usuario = desempacar(
		await supabase
			.from('usuarios')
			.insert({
				nombre,
				email: correo,
				password_hash: await hashearPassword(clave),
				rol
			})
			.select(CAMPOS)
			.single()
	);

	// El alta hecha por un admin no debe robarle la sesión al admin.
	if (locals.usuario) {
		return ok({ usuario, primer_usuario: primerUsuario }, 201);
	}

	const sesion = crearToken({
		sub: usuario.id,
		email: usuario.email,
		rol: usuario.rol,
		nombre: usuario.nombre
	});

	cookies.set(COOKIE_SESION, sesion.token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: !import.meta.env.DEV,
		maxAge: sesion.expira_en
	});

	return ok({ usuario, ...sesion, primer_usuario: primerUsuario }, 201);
});
