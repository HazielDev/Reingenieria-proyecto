import { supabase } from '$lib/server/supabase.js';
import { ok, desempacar, manejador, ErrorApi } from '$lib/server/respuestas.js';
import { soloPersonal } from '$lib/server/auth.js';
import { idRuta } from '$lib/server/validacion.js';
import { CAMPOS_VENTA_DETALLE } from '$lib/server/constantes.js';

/**
 * GET /api/ventas/:id — ticket completo.
 * El cajero sólo puede abrir sus propias ventas.
 */
export const GET = manejador(async ({ params, locals }) => {
	const sesion = soloPersonal(locals);
	const id = idRuta(params.id);

	const venta = desempacar(
		await supabase.from('ventas').select(CAMPOS_VENTA_DETALLE).eq('id', id).maybeSingle()
	);
	if (!venta) throw new ErrorApi('Venta no encontrada', 404);

	if (sesion.rol === 'cajero' && venta.usuario_id !== sesion.id) {
		throw new ErrorApi('Sólo puedes consultar las ventas que tú registraste', 403);
	}

	return ok(venta);
});
