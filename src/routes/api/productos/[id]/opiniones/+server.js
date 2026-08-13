import { supabase } from '$lib/server/supabase.js';
import { ok, desempacar, desempacarLista, manejador, ErrorApi } from '$lib/server/respuestas.js';
import { requiereSesion } from '$lib/server/auth.js';
import { leerJson, numero, textoOpcional, idRuta, paginacion, metaPaginacion } from '$lib/server/validacion.js';

const CAMPOS = 'id, producto_id, usuario_id, calificacion, comentario, creado_en, usuarios ( id, nombre )';

/**
 * GET /api/productos/:id/opiniones — público.
 * Devuelve las opiniones más recientes primero, con el promedio del producto.
 */
export const GET = manejador(async ({ params, url }) => {
	const productoId = idRuta(params.id);
	const pag = paginacion(url, { limiteDefecto: 20 });

	const { filas, total } = desempacarLista(
		await supabase
			.from('opiniones_producto')
			.select(CAMPOS, { count: 'exact' })
			.eq('producto_id', productoId)
			.order('creado_en', { ascending: false })
			.range(pag.desde, pag.hasta)
	);

	const resumen = desempacar(
		await supabase
			.from('vista_calificaciones_producto')
			.select('promedio, total_opiniones')
			.eq('producto_id', productoId)
			.maybeSingle()
	);

	return ok(filas, 200, {
		paginacion: metaPaginacion(pag, total),
		resumen: resumen ?? { promedio: null, total_opiniones: 0 }
	});
});

/**
 * POST /api/productos/:id/opiniones — requiere sesión.
 * Body: { calificacion: 1..5, comentario? }
 */
export const POST = manejador(async ({ params, request, locals }) => {
	const sesion = requiereSesion(locals);
	const productoId = idRuta(params.id);
	const cuerpo = await leerJson(request);

	const existe = desempacar(
		await supabase.from('productos').select('id').eq('id', productoId).maybeSingle()
	);
	if (!existe) throw new ErrorApi('Producto no encontrado', 404);

	const opinion = desempacar(
		await supabase
			.from('opiniones_producto')
			.insert({
				producto_id: productoId,
				usuario_id: sesion.id,
				calificacion: numero(cuerpo, 'calificacion', { min: 1, max: 5, entero: true }),
				comentario: textoOpcional(cuerpo, 'comentario', { max: 5000 }) ?? null
			})
			.select(CAMPOS)
			.single()
	);

	return ok(opinion, 201);
});
