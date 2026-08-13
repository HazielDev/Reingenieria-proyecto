import { supabase } from '$lib/server/supabase.js';
import { ok, desempacar, desempacarLista, manejador } from '$lib/server/respuestas.js';
import { soloAdmin } from '$lib/server/auth.js';
import { leerJson, texto, textoOpcional, paginacion, metaPaginacion } from '$lib/server/validacion.js';

/**
 * GET /api/categorias — público.
 * ?buscar= &con_conteo=true &pagina= &limite=
 */
export const GET = manejador(async ({ url }) => {
	const pag = paginacion(url, { limiteDefecto: 100 });
	const conConteo = url.searchParams.get('con_conteo') === 'true';

	const campos = conConteo ? 'id, nombre, descripcion, productos(count)' : 'id, nombre, descripcion';
	let consulta = supabase.from('categorias').select(campos, { count: 'exact' });

	const buscar = url.searchParams.get('buscar')?.trim();
	if (buscar) consulta = consulta.ilike('nombre', `%${buscar}%`);

	const { filas, total } = desempacarLista(
		await consulta.order('nombre').range(pag.desde, pag.hasta)
	);

	// PostgREST devuelve el conteo embebido como [{ count: n }]; se aplana.
	const datos = conConteo
		? filas.map(({ productos, ...c }) => ({ ...c, total_productos: productos?.[0]?.count ?? 0 }))
		: filas;

	return ok(datos, 200, { paginacion: metaPaginacion(pag, total) });
});

/**
 * POST /api/categorias — admin.
 * Body: { nombre, descripcion? }
 */
export const POST = manejador(async ({ request, locals }) => {
	soloAdmin(locals);
	const cuerpo = await leerJson(request);

	const categoria = desempacar(
		await supabase
			.from('categorias')
			.insert({
				nombre: texto(cuerpo, 'nombre', { max: 80, min: 2 }),
				descripcion: textoOpcional(cuerpo, 'descripcion', { max: 255 }) ?? null
			})
			.select('id, nombre, descripcion')
			.single()
	);

	return ok(categoria, 201);
});
