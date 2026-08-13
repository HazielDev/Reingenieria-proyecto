import { json } from '@sveltejs/kit';

/**
 * Error de negocio que la API sabe traducir a una respuesta HTTP.
 * Cualquier otro error se reporta como 500 sin filtrar detalles internos.
 */
export class ErrorApi extends Error {
	/**
	 * @param {string} mensaje
	 * @param {number} [estado]
	 * @param {unknown} [detalles]
	 */
	constructor(mensaje, estado = 400, detalles = undefined) {
		super(mensaje);
		this.name = 'ErrorApi';
		this.estado = estado;
		this.detalles = detalles;
	}
}

/** Respuesta correcta: { ok: true, datos: ... } */
export function ok(datos, estado = 200, extra = {}) {
	return json({ ok: true, datos, ...extra }, { status: estado });
}

/** Respuesta de error: { ok: false, error: "..." } */
export function fallo(mensaje, estado = 400, detalles = undefined) {
	return json(
		{ ok: false, error: mensaje, ...(detalles ? { detalles } : {}) },
		{ status: estado }
	);
}

/** 204 sin cuerpo, para DELETE. */
export const sinContenido = () => new Response(null, { status: 204 });

/**
 * Envuelve un handler para que los errores salgan siempre con el mismo
 * formato y nunca tumben la ruta.
 * @param {(evento: import('@sveltejs/kit').RequestEvent) => Promise<Response>} fn
 */
export function manejador(fn) {
	return async (evento) => {
		try {
			return await fn(evento);
		} catch (e) {
			if (e instanceof ErrorApi) {
				return fallo(e.message, e.estado, e.detalles);
			}
			// Redirects y errores propios de SvelteKit se dejan pasar.
			if (e && typeof e === 'object' && ('status' in e || 'location' in e)) throw e;

			console.error('[api] error no controlado:', e);
			return fallo('Error interno del servidor', 500);
		}
	};
}

/**
 * Traduce un error de PostgREST/Postgres a un ErrorApi con mensaje legible.
 * @param {{ code?: string, message: string, details?: string|null, hint?: string|null }} error
 */
export function errorSupabase(error) {
	const codigo = error.code ?? '';

	switch (codigo) {
		case '23505': // unique_violation
			return new ErrorApi('Ya existe un registro con esos datos', 409, error.details ?? undefined);
		case '23503': // foreign_key_violation
			return new ErrorApi(
				'El registro hace referencia a otro que no existe, o está siendo usado por otros registros',
				409,
				error.details ?? undefined
			);
		case '23514': // check_violation
			return new ErrorApi('Los datos no cumplen las reglas de la base de datos', 422, error.details ?? undefined);
		case '22P02': // invalid_text_representation (enum o número mal formado)
			return new ErrorApi('Alguno de los valores enviados tiene un formato inválido', 422, error.message);
		case 'PGRST116': // 0 filas con .single()
			return new ErrorApi('Registro no encontrado', 404);
		case '42501': // insufficient_privilege
			return new ErrorApi(
				'La base de datos rechazó la operación (revisa RLS y que SUPABASE_SECRET_KEY esté configurada)',
				403
			);
		case 'P0001': // raise exception desde las funciones plpgsql
			return new ErrorApi(error.message, 422);
		default:
			console.error('[supabase]', error);
			return new ErrorApi(error.message || 'Error al consultar la base de datos', 500);
	}
}

/**
 * Desempaqueta { data, error } de supabase-js lanzando ErrorApi si hubo falla.
 * @template T
 * @param {{ data: T, error: any }} respuesta
 * @returns {T}
 */
export function desempacar({ data, error }) {
	if (error) throw errorSupabase(error);
	return data;
}

/**
 * Igual que `desempacar`, pero conserva el total que viaja fuera de `data`
 * cuando se consulta con { count: 'exact' }.
 * @param {{ data: any, error: any, count: number|null }} respuesta
 */
export function desempacarLista({ data, error, count }) {
	if (error) throw errorSupabase(error);
	return { filas: data ?? [], total: count ?? 0 };
}
