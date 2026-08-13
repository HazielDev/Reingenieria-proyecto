import { ErrorApi } from './respuestas.js';

/**
 * Lee el cuerpo JSON de la petición.
 * @param {Request} request
 */
export async function leerJson(request) {
	const tipo = request.headers.get('content-type') ?? '';
	if (!tipo.includes('application/json')) {
		throw new ErrorApi('El cuerpo de la petición debe ser JSON (Content-Type: application/json)', 415);
	}
	try {
		const cuerpo = await request.json();
		if (cuerpo === null || typeof cuerpo !== 'object' || Array.isArray(cuerpo)) {
			throw new ErrorApi('El cuerpo debe ser un objeto JSON', 400);
		}
		return cuerpo;
	} catch (e) {
		if (e instanceof ErrorApi) throw e;
		throw new ErrorApi('El cuerpo de la petición no es JSON válido', 400);
	}
}

/** @param {unknown} valor */
const vacio = (valor) => valor === undefined || valor === null || valor === '';

/**
 * Texto obligatorio con tope de longitud.
 * @param {Record<string, any>} obj
 * @param {string} campo
 */
export function texto(obj, campo, { max = 255, min = 1, requerido = true } = {}) {
	const valor = obj[campo];
	if (vacio(valor)) {
		if (requerido) throw new ErrorApi(`El campo "${campo}" es obligatorio`, 422);
		return undefined;
	}
	const limpio = String(valor).trim();
	if (limpio.length < min) throw new ErrorApi(`"${campo}" debe tener al menos ${min} caracteres`, 422);
	if (limpio.length > max) throw new ErrorApi(`"${campo}" no puede pasar de ${max} caracteres`, 422);
	return limpio;
}

/**
 * Texto opcional: devuelve null si viene vacío (para columnas NULL).
 * @param {Record<string, any>} obj
 * @param {string} campo
 */
export function textoOpcional(obj, campo, { max = 255 } = {}) {
	const valor = obj[campo];
	if (valor === undefined) return undefined;
	if (valor === null || String(valor).trim() === '') return null;
	const limpio = String(valor).trim();
	if (limpio.length > max) throw new ErrorApi(`"${campo}" no puede pasar de ${max} caracteres`, 422);
	return limpio;
}

/**
 * Número con validación de rango.
 * @param {Record<string, any>} obj
 * @param {string} campo
 */
export function numero(obj, campo, { min = -Infinity, max = Infinity, requerido = true, entero = false } = {}) {
	const valor = obj[campo];
	if (vacio(valor)) {
		if (requerido) throw new ErrorApi(`El campo "${campo}" es obligatorio`, 422);
		return undefined;
	}
	const n = Number(valor);
	if (!Number.isFinite(n)) throw new ErrorApi(`"${campo}" debe ser un número`, 422);
	if (entero && !Number.isInteger(n)) throw new ErrorApi(`"${campo}" debe ser un número entero`, 422);
	if (n < min) throw new ErrorApi(`"${campo}" no puede ser menor que ${min}`, 422);
	if (n > max) throw new ErrorApi(`"${campo}" no puede ser mayor que ${max}`, 422);
	return n;
}

/**
 * @param {Record<string, any>} obj
 * @param {string} campo
 * @param {readonly string[]} valores
 */
export function enumerado(obj, campo, valores, { requerido = true } = {}) {
	const valor = obj[campo];
	if (vacio(valor)) {
		if (requerido) throw new ErrorApi(`El campo "${campo}" es obligatorio`, 422);
		return undefined;
	}
	const limpio = String(valor).trim().toLowerCase();
	if (!valores.includes(limpio)) {
		throw new ErrorApi(`"${campo}" debe ser uno de: ${valores.join(', ')}`, 422);
	}
	return limpio;
}

/**
 * @param {Record<string, any>} obj
 * @param {string} campo
 */
export function booleano(obj, campo, { requerido = false } = {}) {
	const valor = obj[campo];
	if (valor === undefined || valor === null) {
		if (requerido) throw new ErrorApi(`El campo "${campo}" es obligatorio`, 422);
		return undefined;
	}
	if (typeof valor === 'boolean') return valor;
	const crudo = String(valor).toLowerCase();
	if (['true', '1', 'si', 'sí'].includes(crudo)) return true;
	if (['false', '0', 'no'].includes(crudo)) return false;
	throw new ErrorApi(`"${campo}" debe ser verdadero o falso`, 422);
}

const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * @param {Record<string, any>} obj
 * @param {string} campo
 */
export function email(obj, campo = 'email', { requerido = true } = {}) {
	const valor = texto(obj, campo, { max: 150, requerido });
	if (valor === undefined) return undefined;
	const limpio = valor.toLowerCase();
	if (!RE_EMAIL.test(limpio)) throw new ErrorApi('El correo electrónico no tiene un formato válido', 422);
	return limpio;
}

/**
 * @param {Record<string, any>} obj
 * @param {string} campo
 */
export function password(obj, campo = 'password', { requerido = true } = {}) {
	const valor = obj[campo];
	if (vacio(valor)) {
		if (requerido) throw new ErrorApi(`El campo "${campo}" es obligatorio`, 422);
		return undefined;
	}
	const limpio = String(valor);
	if (limpio.length < 8) throw new ErrorApi('La contraseña debe tener al menos 8 caracteres', 422);
	if (limpio.length > 128) throw new ErrorApi('La contraseña no puede pasar de 128 caracteres', 422);
	return limpio;
}

/**
 * Id numérico que viene en la URL.
 * @param {string|undefined} valor
 */
export function idRuta(valor, nombre = 'id') {
	const n = Number(valor);
	if (!Number.isInteger(n) || n <= 0) throw new ErrorApi(`El ${nombre} de la URL no es válido`, 400);
	return n;
}

/**
 * Paginación por querystring: ?pagina=1&limite=50
 * @param {URL} url
 */
export function paginacion(url, { limiteMax = 200, limiteDefecto = 50 } = {}) {
	const pagina = Math.max(1, Number(url.searchParams.get('pagina') ?? 1) || 1);
	const pedido = Number(url.searchParams.get('limite') ?? limiteDefecto) || limiteDefecto;
	const limite = Math.min(Math.max(1, pedido), limiteMax);
	return { pagina, limite, desde: (pagina - 1) * limite, hasta: pagina * limite - 1 };
}

/**
 * Construye el bloque de paginación de la respuesta.
 */
export function metaPaginacion({ pagina, limite }, total) {
	const totalReal = total ?? 0;
	return {
		pagina,
		limite,
		total: totalReal,
		paginas: Math.max(1, Math.ceil(totalReal / limite))
	};
}

/**
 * Fecha ISO opcional del querystring.
 * @param {URL} url
 * @param {string} campo
 */
export function fechaParam(url, campo) {
	const valor = url.searchParams.get(campo);
	if (!valor) return null;
	const fecha = new Date(valor);
	if (Number.isNaN(fecha.getTime())) {
		throw new ErrorApi(`"${campo}" debe ser una fecha válida (ej. 2026-08-12 o 2026-08-12T10:00:00Z)`, 422);
	}
	return fecha.toISOString();
}

/**
 * Valida la lista de partidas de una venta o compra.
 * @param {Record<string, any>} cuerpo
 */
export function partidas(cuerpo, { exigePrecio = false } = {}) {
	const items = cuerpo.items ?? cuerpo.detalle ?? cuerpo.productos;
	if (!Array.isArray(items) || items.length === 0) {
		throw new ErrorApi('Debes enviar "items" con al menos un producto', 422);
	}
	if (items.length > 500) {
		throw new ErrorApi('Una operación no puede tener más de 500 partidas', 422);
	}

	return items.map((item, i) => {
		if (item === null || typeof item !== 'object') {
			throw new ErrorApi(`La partida #${i + 1} debe ser un objeto`, 422);
		}
		const partida = {
			producto_id: numero(item, 'producto_id', { min: 1, entero: true }),
			cantidad: numero(item, 'cantidad', { min: 0.001 })
		};
		const precio = numero(item, 'precio_unitario', { min: 0, requerido: exigePrecio });
		if (precio !== undefined) partida.precio_unitario = precio;

		const actualizar = booleano(item, 'actualizar_precio_compra');
		if (actualizar !== undefined) partida.actualizar_precio_compra = actualizar;

		return partida;
	});
}
