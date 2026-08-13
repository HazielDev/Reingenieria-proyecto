import { supabase } from '$lib/server/supabase.js';
import { ok, desempacarLista, manejador } from '$lib/server/respuestas.js';
import { paginacion, metaPaginacion } from '$lib/server/validacion.js';

const CAMPOS = `
	id, producto_id, usuario_id, calificacion, comentario, creado_en,
	productos ( id, nombre ),
	usuarios ( id, nombre )
`;

/**
 * GET /api/opiniones — público.
 * Todas las opiniones, más recientes primero.
 * Filtros: ?producto_id= &usuario_id= &calificacion= &pagina= &limite=
 */
export const GET = manejador(async ({ url }) => {
	const pag = paginacion(url);

	let consulta = supabase.from('opiniones_producto').select(CAMPOS, { count: 'exact' });

	const productoId = url.searchParams.get('producto_id');
	if (productoId) consulta = consulta.eq('producto_id', Number(productoId));

	const usuarioId = url.searchParams.get('usuario_id');
	if (usuarioId) consulta = consulta.eq('usuario_id', Number(usuarioId));

	const calificacion = url.searchParams.get('calificacion');
	if (calificacion) consulta = consulta.eq('calificacion', Number(calificacion));

	const { filas, total } = desempacarLista(
		await consulta.order('creado_en', { ascending: false }).range(pag.desde, pag.hasta)
	);

	return ok(filas, 200, { paginacion: metaPaginacion(pag, total) });
});
