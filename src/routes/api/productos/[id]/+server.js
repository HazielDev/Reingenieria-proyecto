import { supabase } from '$lib/server/supabase.js';
import { ok, desempacar, manejador, ErrorApi, sinContenido } from '$lib/server/respuestas.js';
import { soloPersonal, soloAdmin } from '$lib/server/auth.js';
import { leerJson, texto, textoOpcional, numero, enumerado, booleano, idRuta } from '$lib/server/validacion.js';
import { UNIDADES, CAMPOS_PRODUCTO as CAMPOS } from '$lib/server/constantes.js';

/** GET /api/productos/:id — público. Incluye el resumen de calificaciones. */
export const GET = manejador(async ({ params }) => {
	const id = idRuta(params.id);

	const producto = desempacar(
		await supabase.from('productos').select(CAMPOS).eq('id', id).maybeSingle()
	);
	if (!producto) throw new ErrorApi('Producto no encontrado', 404);

	const calificacion = desempacar(
		await supabase
			.from('vista_calificaciones_producto')
			.select('promedio, total_opiniones')
			.eq('producto_id', id)
			.maybeSingle()
	);

	return ok({
		...producto,
		calificacion: calificacion ?? { promedio: null, total_opiniones: 0 }
	});
});

/** PATCH /api/productos/:id — admin o cajero. */
export const PATCH = manejador(async ({ params, request, locals }) => {
	soloPersonal(locals);
	const id = idRuta(params.id);
	const cuerpo = await leerJson(request);

	/** @type {Record<string, any>} */
	const cambios = {};

	const categoriaId = numero(cuerpo, 'categoria_id', { min: 1, entero: true, requerido: false });
	if (categoriaId !== undefined) cambios.categoria_id = categoriaId;

	const nombre = texto(cuerpo, 'nombre', { max: 150, min: 2, requerido: false });
	if (nombre !== undefined) cambios.nombre = nombre;

	const descripcion = textoOpcional(cuerpo, 'descripcion', { max: 5000 });
	if (descripcion !== undefined) cambios.descripcion = descripcion;

	const codigo = textoOpcional(cuerpo, 'codigo_barras', { max: 50 });
	if (codigo !== undefined) cambios.codigo_barras = codigo;

	for (const campo of ['precio_compra', 'precio_venta', 'stock_minimo']) {
		const valor = numero(cuerpo, campo, { min: 0, requerido: false });
		if (valor !== undefined) cambios[campo] = valor;
	}

	// El stock se ajusta a mano sólo con permiso de admin: lo normal es que
	// se mueva por ventas y compras, no por edición directa.
	const stockActual = numero(cuerpo, 'stock_actual', { min: 0, requerido: false });
	if (stockActual !== undefined) {
		soloAdmin(locals);
		cambios.stock_actual = stockActual;
	}

	const unidad = enumerado(cuerpo, 'unidad_medida', UNIDADES, { requerido: false });
	if (unidad !== undefined) cambios.unidad_medida = unidad;

	const activo = booleano(cuerpo, 'activo');
	if (activo !== undefined) cambios.activo = activo;

	if (Object.keys(cambios).length === 0) {
		throw new ErrorApi('No enviaste ningún campo para actualizar', 422);
	}

	const producto = desempacar(
		await supabase.from('productos').update(cambios).eq('id', id).select(CAMPOS).maybeSingle()
	);
	if (!producto) throw new ErrorApi('Producto no encontrado', 404);

	return ok(producto);
});

/**
 * DELETE /api/productos/:id — admin.
 * Baja lógica por defecto: un producto con historial de ventas no se puede
 * borrar sin romper los tickets. Con ?definitivo=true se intenta el borrado
 * real, que la FK rechazará si ya se vendió o compró.
 */
export const DELETE = manejador(async ({ params, url, locals }) => {
	soloAdmin(locals);
	const id = idRuta(params.id);

	if (url.searchParams.get('definitivo') === 'true') {
		const borrado = desempacar(
			await supabase.from('productos').delete().eq('id', id).select('id').maybeSingle()
		);
		if (!borrado) throw new ErrorApi('Producto no encontrado', 404);
		return sinContenido();
	}

	const producto = desempacar(
		await supabase.from('productos').update({ activo: false }).eq('id', id).select(CAMPOS).maybeSingle()
	);
	if (!producto) throw new ErrorApi('Producto no encontrado', 404);

	return ok(producto);
});
