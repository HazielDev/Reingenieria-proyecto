import { supabase } from '$lib/server/supabase.js';
import { ok, desempacar, manejador, errorSupabase } from '$lib/server/respuestas.js';
import { soloPersonal } from '$lib/server/auth.js';

/**
 * GET /api/reportes/inventario — admin o cajero.
 * Resumen del inventario y la lista de productos que hay que resurtir.
 */
export const GET = manejador(async ({ locals }) => {
	soloPersonal(locals);

	const [resumen, bajoStock] = await Promise.all([
		supabase.rpc('reporte_inventario'),
		supabase
			.from('vista_productos_bajo_stock')
			.select('*')
			.order('faltante', { ascending: false })
			.limit(100)
	]);

	if (resumen.error) throw errorSupabase(resumen.error);

	return ok({
		resumen: resumen.data?.[0] ?? null,
		por_resurtir: desempacar(bajoStock)
	});
});
