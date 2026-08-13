import { supabase } from '$lib/server/supabase.js';
import { ok, desempacar, manejador, errorSupabase } from '$lib/server/respuestas.js';
import { soloAdmin } from '$lib/server/auth.js';
import { idRuta } from '$lib/server/validacion.js';
import { CAMPOS_VENTA_DETALLE } from '$lib/server/constantes.js';

/**
 * POST /api/ventas/:id/cancelar — sólo admin.
 * Marca la venta como cancelada y regresa el stock. La venta no se borra:
 * queda el registro para el corte de caja.
 */
export const POST = manejador(async ({ params, locals }) => {
	soloAdmin(locals);
	const id = idRuta(params.id);

	const { error } = await supabase.rpc('cancelar_venta', { p_venta_id: id });
	if (error) throw errorSupabase(error);

	const venta = desempacar(
		await supabase.from('ventas').select(CAMPOS_VENTA_DETALLE).eq('id', id).single()
	);

	return ok(venta);
});
