import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb);

// ============================================================
//  Hash de contraseñas con scrypt (incluido en Node).
//  Formato guardado en usuarios.password_hash:
//    scrypt$<N>$<r>$<p>$<salt_hex>$<hash_hex>
//
//  Este módulo no importa nada de SvelteKit a propósito, para que
//  scripts sueltos (scripts/clave.js) puedan reusarlo tal cual.
// ============================================================

const SCRYPT = { N: 16384, r: 8, p: 1, largoHash: 32, largoSalt: 16 };
const OPCIONES = { maxmem: 64 * 1024 * 1024 };

/** @param {string} password */
export async function hashearPassword(password) {
	const salt = randomBytes(SCRYPT.largoSalt);
	const hash = /** @type {Buffer} */ (
		await scrypt(password.normalize('NFKC'), salt, SCRYPT.largoHash, {
			N: SCRYPT.N,
			r: SCRYPT.r,
			p: SCRYPT.p,
			...OPCIONES
		})
	);
	return ['scrypt', SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString('hex'), hash.toString('hex')].join('$');
}

/**
 * Compara en tiempo constante para no filtrar información por el tiempo
 * de respuesta.
 * @param {string} password
 * @param {string} guardado
 */
export async function verificarPassword(password, guardado) {
	try {
		const [algoritmo, n, r, p, saltHex, hashHex] = String(guardado).split('$');
		if (algoritmo !== 'scrypt') return false;

		const salt = Buffer.from(saltHex, 'hex');
		const esperado = Buffer.from(hashHex, 'hex');
		if (esperado.length === 0) return false;

		const calculado = /** @type {Buffer} */ (
			await scrypt(password.normalize('NFKC'), salt, esperado.length, {
				N: Number(n),
				r: Number(r),
				p: Number(p),
				...OPCIONES
			})
		);
		return calculado.length === esperado.length && timingSafeEqual(calculado, esperado);
	} catch {
		return false;
	}
}
