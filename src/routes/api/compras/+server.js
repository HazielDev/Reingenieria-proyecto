import { supabase } from '$lib/server/supabase.js';
import { ok, desempacar, desempacarLista, manejador, errorSupabase } from '$lib/server/respuestas.js';
import { soloPersonal, soloAdmin } from '$lib/server/auth.js';
import {
	leerJson,
	numero,
	textoOpcional,
	partidas,
	paginacion,
	metaPaginacion,
	fechaParam
} from '$lib/server/validacion.js';
import { CAMPOS_COMPRA, CAMPOS_COMPRA_DETALLE } from '$lib/server/constantes.js';

/**
 * GET /api/compras — admin o cajero.
 * Filtros: ?desde= &hasta= &proveedor= &usuario_id= &pagina= &limite=
 * Con ?detalle=true cada compra trae sus partidas.
 */
export const GET = manejador(async ({ url, locals }) => {
	soloPersonal(locals);
	const pag = paginacion(url);

	const campos = url.searchParams.get('detalle') === 'true' ? CAMPOS_COMPRA_DETALLE : CAMPOS_COMPRA;
	let consulta = supabase.from('compras').select(campos, { count: 'exact' });

	const desde = fechaParam(url, 'desde');
	if (desde) consulta = consulta.gte('fecha_compra', desde);

	const hasta = fechaParam(url, 'hasta');
	if (hasta) consulta = consulta.lte('fecha_compra', hasta);

	const proveedor = url.searchParams.get('proveedor')?.trim();
	if (proveedor) consulta = consulta.ilike('proveedor', `%${proveedor}%`);

	const usuarioId = url.searchParams.get('usuario_id');
	if (usuarioId) consulta = consulta.eq('usuario_id', Number(usuarioId));

	const { filas, total } = desempacarLista(
		await consulta.order('fecha_compra', { ascending: false }).range(pag.desde, pag.hasta)
	);

	return ok(filas, 200, { paginacion: metaPaginacion(pag, total) });
});

/**
 * POST /api/compras — sólo admin (una compra mete mercancía al inventario).
 * Body: {
 *   items: [{ producto_id, cantidad, precio_unitario, actualizar_precio_compra? }],
 *   proveedor?, numero_factura?
 * }
 */
export const POST = manejador(async ({ request, locals }) => {
	const sesion = soloAdmin(locals);
	const cuerpo = await leerJson(request);

	const items = partidas(cuerpo, { exigePrecio: true });

	const usuarioId =
		numero(cuerpo, 'usuario_id', { min: 1, entero: true, requerido: false }) ?? sesion.id;

	const { data: compraId, error } = await supabase.rpc('crear_compra', {
		p_usuario_id: usuarioId,
		p_items: items,
		p_proveedor: textoOpcional(cuerpo, 'proveedor', { max: 150 }) ?? null,
		p_numero_factura: textoOpcional(cuerpo, 'numero_factura', { max: 50 }) ?? null
	});

	if (error) throw errorSupabase(error);

	const compra = desempacar(
		await supabase.from('compras').select(CAMPOS_COMPRA_DETALLE).eq('id', compraId).single()
	);

	return ok(compra, 201);
});
