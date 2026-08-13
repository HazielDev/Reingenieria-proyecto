import { supabase } from '$lib/server/supabase.js';
import { ok, desempacar, manejador, ErrorApi } from '$lib/server/respuestas.js';
import { soloPersonal } from '$lib/server/auth.js';
import { idRuta } from '$lib/server/validacion.js';
import { CAMPOS_COMPRA_DETALLE } from '$lib/server/constantes.js';

/** GET /api/compras/:id — admin o cajero. */
export const GET = manejador(async ({ params, locals }) => {
	soloPersonal(locals);
	const id = idRuta(params.id);

	const compra = desempacar(
		await supabase.from('compras').select(CAMPOS_COMPRA_DETALLE).eq('id', id).maybeSingle()
	);
	if (!compra) throw new ErrorApi('Compra no encontrada', 404);

	return ok(compra);
});
