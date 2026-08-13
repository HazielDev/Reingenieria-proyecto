import { supabase } from '$lib/server/supabase.js';
import { ok, desempacar, manejador, ErrorApi, sinContenido } from '$lib/server/respuestas.js';
import { soloAdmin } from '$lib/server/auth.js';
import { leerJson, texto, textoOpcional, idRuta } from '$lib/server/validacion.js';

const CAMPOS = 'id, nombre, descripcion';

/** GET /api/categorias/:id — público. */
export const GET = manejador(async ({ params }) => {
	const id = idRuta(params.id);

	const categoria = desempacar(
		await supabase.from('categorias').select(CAMPOS).eq('id', id).maybeSingle()
	);
	if (!categoria) throw new ErrorApi('Categoría no encontrada', 404);

	return ok(categoria);
});

/** PATCH /api/categorias/:id — admin. */
export const PATCH = manejador(async ({ params, request, locals }) => {
	soloAdmin(locals);
	const id = idRuta(params.id);
	const cuerpo = await leerJson(request);

	/** @type {Record<string, any>} */
	const cambios = {};

	const nombre = texto(cuerpo, 'nombre', { max: 80, min: 2, requerido: false });
	if (nombre !== undefined) cambios.nombre = nombre;

	const descripcion = textoOpcional(cuerpo, 'descripcion', { max: 255 });
	if (descripcion !== undefined) cambios.descripcion = descripcion;

	if (Object.keys(cambios).length === 0) {
		throw new ErrorApi('No enviaste ningún campo para actualizar', 422);
	}

	const categoria = desempacar(
		await supabase.from('categorias').update(cambios).eq('id', id).select(CAMPOS).maybeSingle()
	);
	if (!categoria) throw new ErrorApi('Categoría no encontrada', 404);

	return ok(categoria);
});

/**
 * DELETE /api/categorias/:id — admin.
 * Se bloquea si todavía tiene productos: la FK no permite dejarlos huérfanos.
 */
export const DELETE = manejador(async ({ params, locals }) => {
	soloAdmin(locals);
	const id = idRuta(params.id);

	const { count } = await supabase
		.from('productos')
		.select('id', { count: 'exact', head: true })
		.eq('categoria_id', id);

	if ((count ?? 0) > 0) {
		throw new ErrorApi(
			`No puedes eliminar esta categoría: tiene ${count} producto(s) asignado(s). Muévelos a otra categoría primero.`,
			409
		);
	}

	const borrada = desempacar(
		await supabase.from('categorias').delete().eq('id', id).select('id').maybeSingle()
	);
	if (!borrada) throw new ErrorApi('Categoría no encontrada', 404);

	return sinContenido();
});
