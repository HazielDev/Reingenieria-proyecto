/**
 * Asigna una contraseña real a un usuario existente.
 *
 *   node scripts/clave.js correo@ejemplo.com miClaveSegura
 *   node scripts/clave.js correo@ejemplo.com miClaveSegura admin   <- además cambia el rol
 *
 * Hace falta porque los usuarios que ya están en la base tienen un
 * password_hash de relleno ("$2a$12$e8Y...", 25 caracteres) que no es un
 * bcrypt válido: con eso nadie puede iniciar sesión. Este script lo
 * reemplaza por un hash scrypt en el formato que espera la API.
 */

import { readFileSync } from 'node:fs';
import { hashearPassword } from '../src/lib/server/password.js';

const ROLES = ['admin', 'cajero', 'cliente'];

function leerEnv() {
	const env = {};
	try {
		for (const linea of readFileSync(new URL('../.env', import.meta.url), 'utf8').split('\n')) {
			const limpia = linea.trim();
			if (!limpia || limpia.startsWith('#')) continue;
			const i = limpia.indexOf('=');
			if (i > 0) env[limpia.slice(0, i).trim()] = limpia.slice(i + 1).trim();
		}
	} catch {
		salir('No encontré el archivo .env en la raíz del proyecto.');
	}
	return env;
}

function salir(mensaje) {
	console.error(`\n  ${mensaje}\n`);
	process.exit(1);
}

const [correo, clave, rol] = process.argv.slice(2);

if (!correo || !clave) {
	salir('Uso: node scripts/clave.js <email> <password> [admin|cajero|cliente]');
}
if (clave.length < 8) salir('La contraseña debe tener al menos 8 caracteres.');
if (rol && !ROLES.includes(rol)) salir(`El rol debe ser uno de: ${ROLES.join(', ')}`);

const env = leerEnv();
const url = env.PUBLIC_SUPABASE_URL;
const llave = env.SUPABASE_SECRET_KEY;

if (!url) salir('Falta PUBLIC_SUPABASE_URL en .env');
if (!llave) salir('Falta SUPABASE_SECRET_KEY en .env (Dashboard -> API Keys -> Secret keys).');

const cambios = { password_hash: await hashearPassword(clave), activo: true };
if (rol) cambios.rol = rol;

const respuesta = await fetch(
	`${url}/rest/v1/usuarios?email=eq.${encodeURIComponent(correo.toLowerCase())}`,
	{
		method: 'PATCH',
		headers: {
			apikey: llave,
			authorization: `Bearer ${llave}`,
			'content-type': 'application/json',
			prefer: 'return=representation'
		},
		body: JSON.stringify(cambios)
	}
);

const cuerpo = await respuesta.json();

if (!respuesta.ok) {
	salir(`Supabase respondió ${respuesta.status}: ${cuerpo.message ?? JSON.stringify(cuerpo)}`);
}
if (!Array.isArray(cuerpo) || cuerpo.length === 0) {
	salir(`No hay ningún usuario con el correo ${correo}.`);
}

const usuario = cuerpo[0];
console.log(`\n  Listo. ${usuario.email} (id ${usuario.id}, rol ${usuario.rol}) ya puede iniciar sesión.\n`);
