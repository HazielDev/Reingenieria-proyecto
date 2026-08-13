import { createClient } from '@supabase/supabase-js';
import { env as privado } from '$env/dynamic/private';
import { env as publico } from '$env/dynamic/public';

const url = privado.SUPABASE_URL || publico.PUBLIC_SUPABASE_URL;

// La llave secreta (service_role) ignora RLS, que es justo lo que necesita
// un backend: la autorización la resuelve la API con los roles de `usuarios`.
// Si no está configurada caemos a la publishable para no romper el arranque,
// pero con RLS activo las tablas responderán vacío.
const llaveSecreta = privado.SUPABASE_SECRET_KEY || privado.SUPABASE_SERVICE_ROLE_KEY;
const llave = llaveSecreta || publico.PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !llave) {
	throw new Error(
		'Faltan credenciales de Supabase. Copia .env.example a .env y llena PUBLIC_SUPABASE_URL y SUPABASE_SECRET_KEY.'
	);
}

if (!llaveSecreta) {
	console.warn(
		'\n[santiago-shop] AVISO: SUPABASE_SECRET_KEY no está configurada.\n' +
			'  Se usará la llave publishable, que respeta RLS: las consultas volverán vacías\n' +
			'  y las escrituras fallarán. Consíguela en Dashboard -> Project Settings -> API Keys.\n'
	);
}

export const supabase = createClient(url, llave, {
	auth: { persistSession: false, autoRefreshToken: false },
	global: { headers: { 'x-application-name': 'santiago-shop-api' } }
});

/** true si el backend está corriendo con la llave secreta. */
export const usaLlaveSecreta = Boolean(llaveSecreta);
