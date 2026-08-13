import { supabase } from '$lib/server/supabase.js';
import { ok, desempacar, desempacarLista, manejador, errorSupabase } from '$lib/server/respuestas.js';
import { soloPersonal } from '$lib/server/auth.js';
import {
	leerJson,
	numero,
	enumerado,
	partidas,
	paginacion,
	metaPaginacion,
	fechaParam
} from '$lib/server/validacion.js';
import {
	METODOS_PAGO,
	CAMPOS_VENTA as CAMPOS_LISTA,
	CAMPOS_VENTA_DETALLE as CAMPOS_DETALLE
} from '$lib/server/constantes.js';

/**
 * GET /api/ventas — admin o cajero.
 * Filtros: ?desde= &hasta= &usuario_id= &estado= &metodo_pago= &pagina= &limite=
 * Un cajero sólo ve sus propias ventas; el admin las ve todas.
 */
export const GET = manejador(async ({ url, locals }) => {
	const sesion = soloPersonal(locals);
	const pag = paginacion(url);

	let consulta = supabase.from('ventas').select(CAMPOS_LISTA, { count: 'exact' });

	if (sesion.rol === 'cajero') {
		consulta = consulta.eq('usuario_id', sesion.id);
	} else {
		const usuarioId = url.searchParams.get('usuario_id');
		if (usuarioId) consulta = consulta.eq('usuario_id', Number(usuarioId));
	}

	const desde = fechaParam(url, 'desde');
	if (desde) consulta = consulta.gte('fecha_venta', desde);

	const hasta = fechaParam(url, 'hasta');
	if (hasta) consulta = consulta.lte('fecha_venta', hasta);

	const estado = url.searchParams.get('estado');
	if (estado) consulta = consulta.eq('estado', estado);

	const metodo = url.searchParams.get('metodo_pago');
	if (metodo) consulta = consulta.eq('metodo_pago', metodo);

	const { filas, total } = desempacarLista(
		await consulta.order('fecha_venta', { ascending: false }).range(pag.desde, pag.hasta)
	);

	return ok(filas, 200, { paginacion: metaPaginacion(pag, total) });
});

/**
 * POST /api/ventas — admin o cajero.
 * Body: {
 *   items: [{ producto_id, cantidad, precio_unitario? }],
 *   metodo_pago?: 'efectivo'|'tarjeta'|'transferencia',
 *   monto_recibido?: number,
 *   usuario_id?: number   // sólo admin, para registrar a nombre de otro cajero
 * }
 *
 * Todo el registro (venta + detalle + descuento de stock) ocurre dentro de
 * la función crear_venta, así que o se guarda completo o no se guarda nada.
 */
export const POST = manejador(async ({ request, locals }) => {
	const sesion = soloPersonal(locals);
	const cuerpo = await leerJson(request);

	const items = partidas(cuerpo);
	const metodoPago = enumerado(cuerpo, 'metodo_pago', METODOS_PAGO, { requerido: false }) ?? 'efectivo';
	const montoRecibido = numero(cuerpo, 'monto_recibido', { min: 0, requerido: false });

	const usuarioId =
		sesion.rol === 'admin'
			? (numero(cuerpo, 'usuario_id', { min: 1, entero: true, requerido: false }) ?? sesion.id)
			: sesion.id;

	const { data: ventaId, error } = await supabase.rpc('crear_venta', {
		p_usuario_id: usuarioId,
		p_items: items,
		p_metodo_pago: metodoPago,
		p_monto_recibido: montoRecibido ?? null
	});

	if (error) throw errorSupabase(error);

	const venta = desempacar(
		await supabase.from('ventas').select(CAMPOS_DETALLE).eq('id', ventaId).single()
	);

	return ok(venta, 201);
});
