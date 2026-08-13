declare global {
	namespace App {
		interface Locals {
			/** Usuario autenticado por el token de sesión, o null. */
			usuario: {
				id: number;
				email: string;
				nombre: string;
				rol: 'admin' | 'cajero' | 'cliente';
			} | null;
		}
	}
}

export {};
