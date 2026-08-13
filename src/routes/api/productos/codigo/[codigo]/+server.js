import { supabase } from '$lib/server/supabase.js';
import { ok, desempacar, manejador, ErrorApi } from '$lib/server/respuestas.js';
import { CAMPOS_PRODUCTO } from '$lib/server/constantes.js';

/**
 * GET /api/productos/codigo/:codigo
 * Búsqueda por código de barras para el lector del punto de venta.
 */
export const GET = manejador(async ({ params }) => {
	const codigo = String(params.codigo ?? '').trim();
	if (!codigo) throw new ErrorApi('Debes indicar un código de barras', 400);

	const producto = desempacar(
		await supabase.from('productos').select(CAMPOS_PRODUCTO).eq('codigo_barras', codigo).maybeSingle()
	);

	if (!producto) throw new ErrorApi(`No hay ningún producto con el código ${codigo}`, 404);

	return ok(producto);
});
