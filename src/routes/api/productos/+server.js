import { supabase } from '$lib/server/supabase.js';
import { ok, desempacar, desempacarLista, manejador, ErrorApi } from '$lib/server/respuestas.js';
import { soloPersonal } from '$lib/server/auth.js';
import {
	leerJson,
	texto,
	textoOpcional,
	numero,
	enumerado,
	booleano,
	paginacion,
	metaPaginacion
} from '$lib/server/validacion.js';
import { UNIDADES, CAMPOS_PRODUCTO as CAMPOS } from '$lib/server/constantes.js';

const ORDENABLES = ['nombre', 'precio_venta', 'precio_compra', 'stock_actual', 'id'];

/**
 * GET /api/productos — público.
 * Filtros: ?buscar= &categoria_id= &activo= &bajo_stock=true &sin_stock=false
 *          &precio_min= &precio_max= &orden=nombre &dir=asc &pagina= &limite=
 */
export const GET = manejador(async ({ url }) => {
	const pag = paginacion(url);

	// La vista resuelve la comparación stock_actual <= stock_minimo, que
	// PostgREST no puede expresar entre dos columnas.
	const bajoStock = url.searchParams.get('bajo_stock') === 'true';
	if (bajoStock) {
		const { filas, total } = desempacarLista(
			await supabase
				.from('vista_productos_bajo_stock')
				.select('*', { count: 'exact' })
				.order('faltante', { ascending: false })
				.range(pag.desde, pag.hasta)
		);
		return ok(filas, 200, { paginacion: metaPaginacion(pag, total) });
	}

	let consulta = supabase.from('productos').select(CAMPOS, { count: 'exact' });

	const buscar = url.searchParams.get('buscar')?.trim();
	if (buscar) {
		const patron = buscar.replace(/[%,()]/g, ' ');
		consulta = consulta.or(
			`nombre.ilike.%${patron}%,descripcion.ilike.%${patron}%,codigo_barras.ilike.%${patron}%`
		);
	}

	const categoriaId = url.searchParams.get('categoria_id');
	if (categoriaId) consulta = consulta.eq('categoria_id', Number(categoriaId));

	const activo = url.searchParams.get('activo');
	if (activo !== null) consulta = consulta.eq('activo', activo === 'true' || activo === '1');

	if (url.searchParams.get('sin_stock') === 'false') consulta = consulta.gt('stock_actual', 0);
	if (url.searchParams.get('sin_stock') === 'true') consulta = consulta.lte('stock_actual', 0);

	const precioMin = url.searchParams.get('precio_min');
	if (precioMin) consulta = consulta.gte('precio_venta', Number(precioMin));

	const precioMax = url.searchParams.get('precio_max');
	if (precioMax) consulta = consulta.lte('precio_venta', Number(precioMax));

	const orden = url.searchParams.get('orden') ?? 'nombre';
	if (!ORDENABLES.includes(orden)) {
		throw new ErrorApi(`"orden" debe ser uno de: ${ORDENABLES.join(', ')}`, 422);
	}
	const ascendente = (url.searchParams.get('dir') ?? 'asc') !== 'desc';

	const { filas, total } = desempacarLista(
		await consulta.order(orden, { ascending: ascendente }).range(pag.desde, pag.hasta)
	);

	return ok(filas, 200, { paginacion: metaPaginacion(pag, total) });
});

/**
 * POST /api/productos — admin o cajero.
 * Body: { categoria_id, nombre, precio_compra, precio_venta, codigo_barras?,
 *         descripcion?, stock_actual?, stock_minimo?, unidad_medida?, activo? }
 */
export const POST = manejador(async ({ request, locals }) => {
	soloPersonal(locals);
	const cuerpo = await leerJson(request);

	/** @type {Record<string, any>} */
	const nuevo = {
		categoria_id: numero(cuerpo, 'categoria_id', { min: 1, entero: true }),
		nombre: texto(cuerpo, 'nombre', { max: 150, min: 2 }),
		descripcion: textoOpcional(cuerpo, 'descripcion', { max: 5000 }) ?? null,
		codigo_barras: textoOpcional(cuerpo, 'codigo_barras', { max: 50 }) ?? null,
		precio_compra: numero(cuerpo, 'precio_compra', { min: 0 }),
		precio_venta: numero(cuerpo, 'precio_venta', { min: 0 })
	};

	const stockActual = numero(cuerpo, 'stock_actual', { min: 0, requerido: false });
	if (stockActual !== undefined) nuevo.stock_actual = stockActual;

	const stockMinimo = numero(cuerpo, 'stock_minimo', { min: 0, requerido: false });
	if (stockMinimo !== undefined) nuevo.stock_minimo = stockMinimo;

	const unidad = enumerado(cuerpo, 'unidad_medida', UNIDADES, { requerido: false });
	if (unidad !== undefined) nuevo.unidad_medida = unidad;

	const activo = booleano(cuerpo, 'activo');
	if (activo !== undefined) nuevo.activo = activo;

	const producto = desempacar(
		await supabase.from('productos').insert(nuevo).select(CAMPOS).single()
	);

	return ok(producto, 201);
});
