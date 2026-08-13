import { supabase } from '$lib/server/supabase.js';
import { ok, manejador, ErrorApi, errorSupabase } from '$lib/server/respuestas.js';
import { COOKIE_SESION, crearToken, verificarPassword } from '$lib/server/auth.js';
import { leerJson, email, password } from '$lib/server/validacion.js';

/**
 * POST /api/auth/login
 * Body: { email, password }
 */
export const POST = manejador(async ({ request, cookies }) => {
	const cuerpo = await leerJson(request);
	const correo = email(cuerpo);
	const clave = password(cuerpo);

	const { data: usuario, error } = await supabase
		.from('usuarios')
		.select('id, nombre, email, password_hash, rol, activo, creado_en')
		.eq('email', correo)
		.maybeSingle();

	if (error) throw errorSupabase(error);

	// Mismo mensaje si el correo no existe o la contraseña no coincide:
	// así nadie puede averiguar qué correos están registrados.
	const credencialesInvalidas = new ErrorApi('Correo o contraseña incorrectos', 401);

	if (!usuario) {
		// Se calcula igual para que el tiempo de respuesta no delate la diferencia.
		await verificarPassword(clave, 'scrypt$16384$8$1$00$00');
		throw credencialesInvalidas;
	}

	if (!(await verificarPassword(clave, usuario.password_hash))) throw credencialesInvalidas;

	if (!usuario.activo) {
		throw new ErrorApi('Tu cuenta está desactivada. Contacta al administrador.', 403);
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

	const { password_hash: _, ...publico } = usuario;
	return ok({ usuario: publico, ...sesion });
});
