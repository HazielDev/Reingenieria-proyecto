import { supabase } from '$lib/server/supabase.js';
import { ok, desempacar, desempacarLista, manejador } from '$lib/server/respuestas.js';
import { soloAdmin, hashearPassword, ROLES } from '$lib/server/auth.js';
import {
	leerJson,
	texto,
	email,
	password,
	enumerado,
	booleano,
	paginacion,
	metaPaginacion
} from '$lib/server/validacion.js';

const CAMPOS = 'id, nombre, email, rol, activo, creado_en';

/**
 * GET /api/usuarios — sólo admin.
 * Filtros: ?buscar= &rol= &activo= &pagina= &limite=
 */
export const GET = manejador(async ({ url, locals }) => {
	soloAdmin(locals);

	const pag = paginacion(url);
	let consulta = supabase.from('usuarios').select(CAMPOS, { count: 'exact' });

	const buscar = url.searchParams.get('buscar')?.trim();
	if (buscar) consulta = consulta.or(`nombre.ilike.%${buscar}%,email.ilike.%${buscar}%`);

	const rol = url.searchParams.get('rol');
	if (rol) consulta = consulta.eq('rol', rol);

	const activo = url.searchParams.get('activo');
	if (activo !== null) consulta = consulta.eq('activo', activo === 'true' || activo === '1');

	const { filas, total } = desempacarLista(
		await consulta.order('id', { ascending: false }).range(pag.desde, pag.hasta)
	);

	return ok(filas, 200, { paginacion: metaPaginacion(pag, total) });
});

/**
 * POST /api/usuarios — alta de personal (admin).
 * Body: { nombre, email, password, rol?, activo? }
 */
export const POST = manejador(async ({ request, locals }) => {
	soloAdmin(locals);
	const cuerpo = await leerJson(request);

	const nuevo = {
		nombre: texto(cuerpo, 'nombre', { max: 100, min: 2 }),
		email: email(cuerpo),
		password_hash: await hashearPassword(password(cuerpo)),
		rol: enumerado(cuerpo, 'rol', ROLES, { requerido: false }) ?? 'cajero'
	};

	const activo = booleano(cuerpo, 'activo');
	if (activo !== undefined) nuevo.activo = activo;

	const usuario = desempacar(await supabase.from('usuarios').insert(nuevo).select(CAMPOS).single());
	return ok(usuario, 201);
});
