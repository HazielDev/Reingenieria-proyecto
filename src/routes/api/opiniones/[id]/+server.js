import { supabase } from '$lib/server/supabase.js';
import { ok, desempacar, manejador, ErrorApi, sinContenido } from '$lib/server/respuestas.js';
import { requiereSesion } from '$lib/server/auth.js';
import { leerJson, numero, textoOpcional, idRuta } from '$lib/server/validacion.js';

const CAMPOS = 'id, producto_id, usuario_id, calificacion, comentario, creado_en, usuarios ( id, nombre )';

/** Sólo el autor de la opinión —o un admin— puede tocarla. */
async function opinionEditable(id, sesion) {
	const opinion = desempacar(
		await supabase.from('opiniones_producto').select('id, usuario_id').eq('id', id).maybeSingle()
	);
	if (!opinion) throw new ErrorApi('Opinión no encontrada', 404);

	if (opinion.usuario_id !== sesion.id && sesion.rol !== 'admin') {
		throw new ErrorApi('Sólo puedes modificar tus propias opiniones', 403);
	}
	return opinion;
}

/** GET /api/opiniones/:id — público. */
export const GET = manejador(async ({ params }) => {
	const id = idRuta(params.id);

	const opinion = desempacar(
		await supabase.from('opiniones_producto').select(CAMPOS).eq('id', id).maybeSingle()
	);
	if (!opinion) throw new ErrorApi('Opinión no encontrada', 404);

	return ok(opinion);
});

/** PATCH /api/opiniones/:id — autor o admin. */
export const PATCH = manejador(async ({ params, request, locals }) => {
	const sesion = requiereSesion(locals);
	const id = idRuta(params.id);
	await opinionEditable(id, sesion);

	const cuerpo = await leerJson(request);

	/** @type {Record<string, any>} */
	const cambios = {};

	const calificacion = numero(cuerpo, 'calificacion', { min: 1, max: 5, entero: true, requerido: false });
	if (calificacion !== undefined) cambios.calificacion = calificacion;

	const comentario = textoOpcional(cuerpo, 'comentario', { max: 5000 });
	if (comentario !== undefined) cambios.comentario = comentario;

	if (Object.keys(cambios).length === 0) {
		throw new ErrorApi('No enviaste ningún campo para actualizar', 422);
	}

	const opinion = desempacar(
		await supabase.from('opiniones_producto').update(cambios).eq('id', id).select(CAMPOS).single()
	);

	return ok(opinion);
});

/** DELETE /api/opiniones/:id — autor o admin. */
export const DELETE = manejador(async ({ params, locals }) => {
	const sesion = requiereSesion(locals);
	const id = idRuta(params.id);
	await opinionEditable(id, sesion);

	desempacar(await supabase.from('opiniones_producto').delete().eq('id', id).select('id').single());

	return sinContenido();
});
