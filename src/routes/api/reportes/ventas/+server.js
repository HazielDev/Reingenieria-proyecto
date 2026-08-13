import { supabase } from '$lib/server/supabase.js';
import { ok, manejador, errorSupabase } from '$lib/server/respuestas.js';
import { soloPersonal } from '$lib/server/auth.js';
import { fechaParam } from '$lib/server/validacion.js';

/**
 * GET /api/reportes/ventas — admin o cajero.
 * ?desde=2026-08-01 &hasta=2026-08-31 &top=10
 *
 * Devuelve el desglose por día, los totales del periodo y los productos
 * más vendidos.
 */
export const GET = manejador(async ({ url, locals }) => {
	soloPersonal(locals);

	const desde = fechaParam(url, 'desde');
	const hasta = fechaParam(url, 'hasta');
	const top = Math.min(Math.max(Number(url.searchParams.get('top') ?? 10) || 10, 1), 50);

	const [porDia, topProductos] = await Promise.all([
		supabase.rpc('reporte_ventas', { p_desde: desde, p_hasta: hasta }),
		supabase.rpc('reporte_top_productos', { p_desde: desde, p_hasta: hasta, p_limite: top })
	]);

	if (porDia.error) throw errorSupabase(porDia.error);
	if (topProductos.error) throw errorSupabase(topProductos.error);

	const dias = porDia.data ?? [];
	const totales = dias.reduce(
		(acumulado, dia) => ({
			num_ventas: acumulado.num_ventas + Number(dia.num_ventas),
			total: acumulado.total + Number(dia.total)
		}),
		{ num_ventas: 0, total: 0 }
	);

	return ok({
		periodo: { desde, hasta },
		totales: {
			num_ventas: totales.num_ventas,
			total: Number(totales.total.toFixed(2)),
			ticket_promedio:
				totales.num_ventas > 0 ? Number((totales.total / totales.num_ventas).toFixed(2)) : 0
		},
		por_dia: dias,
		top_productos: topProductos.data ?? []
	});
});
