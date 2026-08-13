<script>
	// Tester beta de la API. Todo pasa por fetch a /api con la cookie de
	// sesión, así que no hay que manejar tokens a mano.

	let respuesta = $state(null);
	let estado = $state('');
	let cargando = $state(false);
	let sesion = $state(null);

	async function llamar(metodo, ruta, cuerpo) {
		cargando = true;
		estado = `${metodo} ${ruta}`;
		try {
			const r = await fetch(ruta, {
				method: metodo,
				headers: cuerpo ? { 'content-type': 'application/json' } : {},
				body: cuerpo ? JSON.stringify(cuerpo) : undefined
			});
			estado = `${r.status} ${r.statusText} — ${metodo} ${ruta}`;
			respuesta = r.status === 204 ? { ok: true, sin_contenido: true } : await r.json();
			return respuesta;
		} catch (e) {
			estado = `Error de red — ${metodo} ${ruta}`;
			respuesta = { error: String(e) };
		} finally {
			cargando = false;
		}
	}

	async function verSesion() {
		const r = await fetch('/api/auth/yo');
		sesion = r.ok ? (await r.json()).datos : null;
	}

	$effect(() => {
		verSesion();
	});

	// --- formularios ---
	let login = $state({ email: '', password: '' });
	let registro = $state({ nombre: '', email: '', password: '' });
	let categoria = $state({ nombre: '', descripcion: '' });
	let producto = $state({ categoria_id: '', nombre: '', precio_compra: '', precio_venta: '', stock_actual: '' });
	let venta = $state({ producto_id: '', cantidad: '1', metodo_pago: 'efectivo', monto_recibido: '' });
	let busqueda = $state('');
	let codigo = $state('');

	const num = (v) => (v === '' ? undefined : Number(v));

	async function hacerLogin() {
		await llamar('POST', '/api/auth/login', login);
		await verSesion();
	}

	async function hacerRegistro() {
		await llamar('POST', '/api/auth/registro', registro);
		await verSesion();
	}

	async function hacerLogout() {
		await llamar('POST', '/api/auth/logout');
		await verSesion();
	}

	const crearCategoria = () =>
		llamar('POST', '/api/categorias', {
			nombre: categoria.nombre,
			descripcion: categoria.descripcion || undefined
		});

	const crearProducto = () =>
		llamar('POST', '/api/productos', {
			categoria_id: num(producto.categoria_id),
			nombre: producto.nombre,
			precio_compra: num(producto.precio_compra),
			precio_venta: num(producto.precio_venta),
			stock_actual: num(producto.stock_actual)
		});

	const crearVenta = () =>
		llamar('POST', '/api/ventas', {
			items: [{ producto_id: num(venta.producto_id), cantidad: num(venta.cantidad) }],
			metodo_pago: venta.metodo_pago,
			monto_recibido: num(venta.monto_recibido)
		});
</script>

<svelte:head><title>Santiago Shop — Tester API</title></svelte:head>

<main>
	<header>
		<h1>Santiago Shop <small>tester de API (beta)</small></h1>
		<div class="sesion">
			{#if sesion}
				<span><b>{sesion.nombre}</b> · {sesion.rol} · id {sesion.id}</span>
				<button onclick={hacerLogout}>Salir</button>
			{:else}
				<span class="apagado">sin sesión</span>
			{/if}
		</div>
	</header>

	<div class="columnas">
		<section class="panel">
			<h2>Sesión</h2>
			<div class="caja">
				<b>Login</b>
				<input placeholder="email" bind:value={login.email} />
				<input placeholder="password" type="password" bind:value={login.password} />
				<button onclick={hacerLogin}>POST /api/auth/login</button>
			</div>
			<div class="caja">
				<b>Registro</b>
				<small class="apagado">El primer usuario del sistema nace como admin.</small>
				<input placeholder="nombre" bind:value={registro.nombre} />
				<input placeholder="email" bind:value={registro.email} />
				<input placeholder="password (mín. 8)" type="password" bind:value={registro.password} />
				<button onclick={hacerRegistro}>POST /api/auth/registro</button>
			</div>

			<h2>Consultas</h2>
			<div class="botones">
				<button onclick={() => llamar('GET', '/api')}>GET /api</button>
				<button onclick={() => llamar('GET', '/api/auth/yo')}>/auth/yo</button>
				<button onclick={() => llamar('GET', '/api/categorias?con_conteo=true')}>/categorias</button>
				<button onclick={() => llamar('GET', '/api/productos')}>/productos</button>
				<button onclick={() => llamar('GET', '/api/productos?bajo_stock=true')}>/productos bajo stock</button>
				<button onclick={() => llamar('GET', '/api/usuarios')}>/usuarios</button>
				<button onclick={() => llamar('GET', '/api/ventas')}>/ventas</button>
				<button onclick={() => llamar('GET', '/api/compras')}>/compras</button>
				<button onclick={() => llamar('GET', '/api/reportes/ventas')}>/reportes/ventas</button>
				<button onclick={() => llamar('GET', '/api/reportes/inventario')}>/reportes/inventario</button>
			</div>
			<div class="caja fila">
				<input placeholder="buscar productos" bind:value={busqueda} />
				<button onclick={() => llamar('GET', `/api/productos?buscar=${encodeURIComponent(busqueda)}`)}>Buscar</button>
			</div>
			<div class="caja fila">
				<input placeholder="código de barras" bind:value={codigo} />
				<button onclick={() => llamar('GET', `/api/productos/codigo/${encodeURIComponent(codigo)}`)}>Escanear</button>
			</div>
		</section>

		<section class="panel">
			<h2>Altas</h2>
			<div class="caja">
				<b>Categoría</b>
				<input placeholder="nombre" bind:value={categoria.nombre} />
				<input placeholder="descripción" bind:value={categoria.descripcion} />
				<button onclick={crearCategoria}>POST /api/categorias</button>
			</div>
			<div class="caja">
				<b>Producto</b>
				<input placeholder="categoria_id" bind:value={producto.categoria_id} />
				<input placeholder="nombre" bind:value={producto.nombre} />
				<input placeholder="precio_compra" bind:value={producto.precio_compra} />
				<input placeholder="precio_venta" bind:value={producto.precio_venta} />
				<input placeholder="stock_actual" bind:value={producto.stock_actual} />
				<button onclick={crearProducto}>POST /api/productos</button>
			</div>
			<div class="caja">
				<b>Venta rápida (1 producto)</b>
				<input placeholder="producto_id" bind:value={venta.producto_id} />
				<input placeholder="cantidad" bind:value={venta.cantidad} />
				<select bind:value={venta.metodo_pago}>
					<option>efectivo</option>
					<option>tarjeta</option>
					<option>transferencia</option>
				</select>
				<input placeholder="monto_recibido (opcional)" bind:value={venta.monto_recibido} />
				<button onclick={crearVenta}>POST /api/ventas</button>
			</div>
		</section>

		<section class="panel salida">
			<h2>Respuesta</h2>
			<p class="estado" class:cargando>{estado || 'Todavía no has llamado nada.'}</p>
			<pre>{respuesta ? JSON.stringify(respuesta, null, 2) : ''}</pre>
		</section>
	</div>
</main>

<style>
	:global(body) {
		margin: 0;
		background: #14161a;
		color: #e7e9ee;
		font: 14px/1.5 ui-sans-serif, system-ui, sans-serif;
	}
	main { padding: 1.25rem; max-width: 1400px; margin: 0 auto; }
	header {
		display: flex; flex-wrap: wrap; gap: 1rem;
		justify-content: space-between; align-items: center;
		border-bottom: 1px solid #2a2e37; padding-bottom: .75rem; margin-bottom: 1rem;
	}
	h1 { font-size: 1.25rem; margin: 0; }
	h1 small { font-weight: 400; color: #8b93a3; font-size: .8rem; }
	h2 { font-size: .8rem; text-transform: uppercase; letter-spacing: .06em; color: #8b93a3; margin: 1.25rem 0 .5rem; }
	h2:first-child { margin-top: 0; }
	.sesion { display: flex; align-items: center; gap: .75rem; }
	.apagado { color: #8b93a3; }

	.columnas { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1rem; align-items: start; }
	.panel { min-width: 0; }

	.caja { display: flex; flex-direction: column; gap: .4rem; background: #1b1e25; border: 1px solid #2a2e37; border-radius: 8px; padding: .75rem; margin-bottom: .6rem; }
	.caja.fila { flex-direction: row; }
	.caja.fila input { flex: 1; }
	.botones { display: flex; flex-wrap: wrap; gap: .35rem; margin-bottom: .6rem; }

	input, select {
		background: #14161a; color: inherit; font: inherit;
		border: 1px solid #333944; border-radius: 6px; padding: .4rem .55rem; min-width: 0;
	}
	input:focus, select:focus { outline: 2px solid #4c8dff; outline-offset: -1px; }

	button {
		background: #2b3442; color: #e7e9ee; font: inherit;
		border: 1px solid #3a465a; border-radius: 6px; padding: .4rem .7rem; cursor: pointer;
	}
	button:hover { background: #35415380; border-color: #4c8dff; }

	.salida pre {
		background: #0f1115; border: 1px solid #2a2e37; border-radius: 8px;
		padding: .75rem; margin: 0; max-height: 70vh; overflow: auto;
		font: 12px/1.5 ui-monospace, monospace; white-space: pre-wrap; word-break: break-word;
	}
	.estado { font: 12px ui-monospace, monospace; color: #8b93a3; margin: 0 0 .5rem; }
	.estado.cargando { color: #4c8dff; }
</style>
