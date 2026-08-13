<script>
  import { onMount } from 'svelte';

  // ============================================================
  //  Cliente de la API. Todo pasa por /api con la cookie de sesión.
  //  Si la respuesta trae { ok: false }, se lanza el mensaje que
  //  mandó el backend para poder mostrarlo tal cual.
  // ============================================================
  async function api(ruta, { metodo = 'GET', cuerpo } = {}) {
    const r = await fetch(`/api${ruta}`, {
      method: metodo,
      headers: cuerpo ? { 'content-type': 'application/json' } : {},
      body: cuerpo ? JSON.stringify(cuerpo) : undefined
    });
    if (r.status === 204) return { ok: true, datos: null };
    const json = await r.json().catch(() => ({}));
    if (!r.ok || json.ok === false) throw new Error(json.error ?? `Error ${r.status}`);
    return json;
  }

  // --- ESTADO DE AUTENTICACIÓN ---
  let sesion = $state(null);
  let isAuthenticated = $derived(sesion !== null);
  let loginUser = $state('');
  let loginPass = $state('');
  let loginError = $state('');
  let aviso = $state('');
  let cargando = $state(false);

  async function handleLogin() {
    if (loginUser === '' || loginPass === '') {
      loginError = '⚠️ INGRESA CORREO Y CONTRASEÑA';
      return;
    }
    loginError = '';
    try {
      const { datos } = await api('/auth/login', {
        metodo: 'POST',
        cuerpo: { email: loginUser, password: loginPass }
      });
      sesion = datos.usuario;
      loginPass = '';
      await cargarTodo();
    } catch (e) {
      loginError = '❌ ' + e.message;
    }
  }

  async function handleLogout() {
    await api('/auth/logout', { metodo: 'POST' }).catch(() => {});
    sesion = null;
    activeTab = 'dashboard';
    cart = [];
  }

  // Si ya hay cookie de sesión, se entra directo al recargar.
  onMount(async () => {
    try {
      const { datos } = await api('/auth/yo');
      sesion = datos;
      await cargarTodo();
    } catch {
      sesion = null;
    }
  });

  // --- NAVEGACIÓN ---
  let activeTab = $state('inventory');
  function changeTab(tab) { activeTab = tab; }

  // --- DATOS (vienen de la API) ---
  let categories = $state([]);
  let products = $state([]);
  let purchases = $state([]);
  let reviews = $state([]);
  let users = $state([]);
  let reporte = $state(null);

  let cart = $state([]);
  let searchInput = $state('');
  let cartTotal = $derived(cart.reduce((total, item) => total + (item.qty * item.price), 0));

  const bajoStock = $derived(products.filter((p) => p.stock <= p.min).length);
  const dinero = (n) => '$' + Number(n ?? 0).toFixed(2);

  // Cada carga va por separado: si una falla (por permisos o porque
  // falta el SQL de funciones) las demás pestañas siguen sirviendo.
  async function cargarProductos() {
    const { datos } = await api('/productos?limite=200');
    products = datos.map((p) => ({
      id: p.id,
      name: p.nombre,
      stock: Number(p.stock_actual),
      min: Number(p.stock_minimo),
      price: Number(p.precio_venta),
      cost: Number(p.precio_compra),
      code: p.codigo_barras,
      categoria: p.categorias?.nombre ?? ''
    }));
  }

  async function cargarCategorias() {
    const { datos } = await api('/categorias?limite=200');
    categories = datos.map((c) => ({ id: c.id, name: c.nombre, desc: c.descripcion ?? '' }));
  }

  async function cargarOpiniones() {
    const { datos } = await api('/opiniones?limite=100');
    reviews = datos.map((o) => ({
      id: o.id,
      product: o.productos?.nombre ?? `#${o.producto_id}`,
      rating: o.calificacion,
      comment: o.comentario ?? ''
    }));
  }

  async function cargarUsuarios() {
    const { datos } = await api('/usuarios?limite=200');
    users = datos.map((u) => ({ id: u.id, name: u.nombre, role: u.rol, email: u.email }));
  }

  // Una compra puede traer varios productos: se aplana a un renglón
  // por partida, que es como está armada la tabla.
  async function cargarCompras() {
    const { datos } = await api('/compras?detalle=true&limite=50');
    purchases = datos.flatMap((c) =>
      (c.detalle_compras ?? []).map((d) => ({
        id: c.id,
        product: d.productos?.nombre ?? `#${d.producto_id}`,
        qty: Number(d.cantidad),
        cost: Number(d.precio_unitario),
        date: String(c.fecha_compra ?? '').slice(0, 10)
      }))
    );
  }

  async function cargarReporte() {
    const { datos } = await api('/reportes/inventario');
    reporte = datos.resumen;
  }

  async function cargarTodo() {
    cargando = true;
    aviso = '';
    const tareas = [
      cargarProductos(),
      cargarCategorias(),
      cargarOpiniones(),
      cargarUsuarios(),
      cargarCompras(),
      cargarReporte()
    ];
    const fallos = (await Promise.allSettled(tareas))
      .filter((r) => r.status === 'rejected')
      .map((r) => r.reason.message);

    if (fallos.length) aviso = '⚠️ ' + [...new Set(fallos)].join(' · ');
    cargando = false;
  }

  // --- ESTADO DE MODALES ---
  let showProductModal = $state(false);
  let showCatModal = $state(false);
  let showPurchaseModal = $state(false);
  let showUserModal = $state(false);
  let showOpinionModal = $state(false);

  // --- VARIABLES TEMPORALES PARA FORMULARIOS ---
  let tempName = $state(''); let tempDesc = $state('');
  let tempQty = $state(1); let tempCost = $state(0);
  let tempProductId = $state('');

  // Para Productos
  let newProdName = $state(''); let newProdStock = $state(1); let newProdPrice = $state(0.00);
  let newProdCost = $state(0.00); let newProdCat = $state('');
  // Para Usuarios
  let newUserName = $state(''); let newUserRole = $state('cajero'); let newUserEmail = $state('');
  let newUserPass = $state('');
  // Para Opiniones
  let newOpProduct = $state(''); let newOpRating = $state(5); let newOpComment = $state('');

  /** Envuelve un guardado: muestra el error del backend y recarga. */
  async function guardar(fn) {
    try {
      await fn();
      aviso = '';
    } catch (e) {
      alert('❌ ' + e.message);
    }
  }

  // --- FUNCIONES DE GUARDADO ---
  const saveCategory = () => guardar(async () => {
    if (!tempName) return;
    await api('/categorias', {
      metodo: 'POST',
      cuerpo: { nombre: tempName, descripcion: tempDesc || undefined }
    });
    showCatModal = false; tempName = ''; tempDesc = '';
    await cargarCategorias();
  });

  const savePurchase = () => guardar(async () => {
    if (!tempProductId) return alert('⚠️ ELIGE UN PRODUCTO');
    await api('/compras', {
      metodo: 'POST',
      cuerpo: {
        items: [{
          producto_id: Number(tempProductId),
          cantidad: Number(tempQty),
          precio_unitario: Number(tempCost)
        }]
      }
    });
    showPurchaseModal = false; tempProductId = ''; tempQty = 1; tempCost = 0;
    await Promise.all([cargarCompras(), cargarProductos(), cargarReporte()]);
  });

  const saveProduct = () => guardar(async () => {
    if (!newProdName) return;
    if (!newProdCat) return alert('⚠️ ELIGE UNA CATEGORÍA');
    await api('/productos', {
      metodo: 'POST',
      cuerpo: {
        categoria_id: Number(newProdCat),
        nombre: newProdName,
        precio_compra: Number(newProdCost),
        precio_venta: Number(newProdPrice),
        stock_actual: Number(newProdStock)
      }
    });
    showProductModal = false;
    newProdName = ''; newProdStock = 1; newProdPrice = 0; newProdCost = 0; newProdCat = '';
    await Promise.all([cargarProductos(), cargarReporte()]);
  });

  const saveUser = () => guardar(async () => {
    if (!newUserName || !newUserEmail) return;
    await api('/usuarios', {
      metodo: 'POST',
      cuerpo: {
        nombre: newUserName,
        email: newUserEmail,
        password: newUserPass,
        rol: newUserRole
      }
    });
    showUserModal = false;
    newUserName = ''; newUserEmail = ''; newUserPass = ''; newUserRole = 'cajero';
    await cargarUsuarios();
  });

  const saveOpinion = () => guardar(async () => {
    if (!newOpProduct || !newOpComment) return;
    await api(`/productos/${newOpProduct}/opiniones`, {
      metodo: 'POST',
      cuerpo: { calificacion: Number(newOpRating), comentario: newOpComment }
    });
    showOpinionModal = false; newOpProduct = ''; newOpComment = ''; newOpRating = 5;
    await cargarOpiniones();
  });

  // --- LÓGICA DE CAJA (Ventas) ---
  async function handleScan(event) {
    if (event.key !== 'Enter' || searchInput.trim() === '') return;

    const query = searchInput.toLowerCase().trim();
    let found = products.find(
      (p) => p.id.toString() === query || p.code === query || p.name.toLowerCase().includes(query)
    );

    // Si no está en lo que ya se cargó, se pregunta por código de barras.
    if (!found) {
      try {
        const { datos } = await api(`/productos/codigo/${encodeURIComponent(searchInput.trim())}`);
        found = {
          id: datos.id,
          name: datos.nombre,
          price: Number(datos.precio_venta),
          stock: Number(datos.stock_actual)
        };
      } catch {
        searchInput = '';
        return alert('❌ NO ENCONTRADO');
      }
    }

    const existing = cart.find((i) => i.id === found.id);
    if (existing) existing.qty += 1;
    else cart.push({ id: found.id, name: found.name, qty: 1, price: found.price });
    searchInput = '';
  }

  async function checkout() {
    if (cart.length === 0) return alert('⚠️ CARRITO VACÍO');
    try {
      const { datos } = await api('/ventas', {
        metodo: 'POST',
        cuerpo: {
          items: cart.map((i) => ({ producto_id: i.id, cantidad: i.qty })),
          metodo_pago: 'efectivo'
        }
      });
      alert(`✅ VENTA #${datos.id} REGISTRADA\nTotal: ${dinero(datos.total)}`);
      cart = [];
      await Promise.all([cargarProductos(), cargarReporte()]);
    } catch (e) {
      alert('❌ ' + e.message);
    }
  }
</script>

<div class="pixel-app">

  {#if !isAuthenticated}
    <!-- PANTALLA DE LOGIN -->
    <div class="login-container">
      <div class="pixel-panel login-box">
        <h1 class="text-blue title-retro">SUPER INVENTARIO</h1>
        <h2>ACCESO AL SISTEMA</h2>
        <div class="form-group">
          <label for="correo">CORREO:</label>
          <input id="correo" type="email" class="pixel-input" bind:value={loginUser} placeholder="admin@abarrotes.com" onkeydown={(e) => e.key === 'Enter' && handleLogin()} />
        </div>
        <div class="form-group">
          <label for="clave">CONTRASEÑA:</label>
          <input id="clave" type="password" class="pixel-input" bind:value={loginPass} placeholder="****" onkeydown={(e) => e.key === 'Enter' && handleLogin()} />
        </div>
        {#if loginError}<p class="pixel-error">{loginError}</p>{/if}
        <button class="pixel-btn-add w-full" onclick={handleLogin}>ENTRAR (START)</button>
      </div>
    </div>

  {:else}
    <!-- SISTEMA PRINCIPAL -->
    <header class="pixel-header">
      <h1>Super Inventario V3.0</h1>
      <p class="sesion-linea">{sesion.nombre} — {sesion.rol}</p>
      <div class="tabs">
        <button class:active={activeTab === 'dashboard'} onclick={() => changeTab('dashboard')}>REPORTES</button>
        <button class:active={activeTab === 'inventory'} onclick={() => changeTab('inventory')}>PRODUCTOS</button>
        <button class:active={activeTab === 'categories'} onclick={() => changeTab('categories')}>CATEGORÍAS</button>
        <button class:active={activeTab === 'purchases'} onclick={() => changeTab('purchases')}>COMPRAS</button>
        <button class:active={activeTab === 'pos'} onclick={() => changeTab('pos')}>VENTAS (CAJA)</button>
        <button class:active={activeTab === 'opinions'} onclick={() => changeTab('opinions')}>OPINIONES</button>
        <button class:active={activeTab === 'users'} onclick={() => changeTab('users')}>USUARIOS</button>
        <button class="btn-logout" onclick={handleLogout}>SALIR</button>
      </div>
    </header>

    {#if aviso}<div class="pixel-aviso">{aviso}</div>{/if}

    <main class="pixel-content">

      <!-- REPORTES -->
      {#if activeTab === 'dashboard'}
        <div class="pixel-panel">
          <h2>Dashboard y Métricas {#if cargando}<span class="cargando">cargando…</span>{/if}</h2>
          <div class="dashboard-grid">
            <div class="retro-card"><h3>TOTAL PRODUCTOS</h3><p class="metric text-blue">{products.length}</p></div>
            <div class="retro-card"><h3>TOTAL USUARIOS</h3><p class="metric text-green">{users.length}</p></div>
            <div class="retro-card"><h3>ALERTAS STOCK</h3><p class="metric text-red">{bajoStock}</p></div>
            <div class="retro-card"><h3>VALOR INVENTARIO</h3><p class="metric text-blue">{reporte ? dinero(reporte.valor_venta) : '—'}</p></div>
            <div class="retro-card"><h3>UTILIDAD ESTIMADA</h3><p class="metric text-green">{reporte ? dinero(reporte.utilidad_estimada) : '—'}</p></div>
          </div>
        </div>
      {/if}

      <!-- PRODUCTOS -->
      {#if activeTab === 'inventory'}
        <div class="pixel-panel">
          <h2>Catálogo de Productos</h2>
          <button class="pixel-btn-add mb-4" onclick={() => showProductModal = true}>+ NUEVO PRODUCTO</button>
          <table class="pixel-table">
            <thead><tr><th>ID</th><th>PRODUCTO</th><th>CATEGORÍA</th><th>STOCK</th><th>PRECIO</th></tr></thead>
            <tbody>
              {#each products as p} <tr><td>#{p.id}</td><td>{p.name}</td><td>{p.categoria}</td><td class={p.stock<=p.min?'text-red font-bold':''}>{p.stock}</td><td>{dinero(p.price)}</td></tr> {/each}
              {#if products.length === 0} <tr><td colspan="5" style="text-align:center; color:gray;">Sin productos</td></tr> {/if}
            </tbody>
          </table>
        </div>
      {/if}

      <!-- CATEGORÍAS -->
      {#if activeTab === 'categories'}
        <div class="pixel-panel">
          <h2>Gestión de Categorías</h2>
          <button class="pixel-btn-add mb-4" onclick={() => showCatModal = true}>+ NUEVA CATEGORÍA</button>
          <table class="pixel-table">
            <thead><tr><th>ID</th><th>NOMBRE</th><th>DESCRIPCIÓN</th></tr></thead>
            <tbody>
              {#each categories as c} <tr><td>#{c.id}</td><td>{c.name}</td><td>{c.desc}</td></tr> {/each}
              {#if categories.length === 0} <tr><td colspan="3" style="text-align:center; color:gray;">Sin categorías</td></tr> {/if}
            </tbody>
          </table>
        </div>
      {/if}

      <!-- COMPRAS -->
      {#if activeTab === 'purchases'}
        <div class="pixel-panel">
          <h2>Entradas de Mercancía</h2>
          <button class="pixel-btn-add mb-4" onclick={() => showPurchaseModal = true}>+ REGISTRAR COMPRA</button>
          <table class="pixel-table">
            <thead><tr><th>ID</th><th>PRODUCTO</th><th>CANTIDAD</th><th>COSTO UNIT.</th><th>FECHA</th></tr></thead>
            <tbody>
              {#each purchases as c} <tr><td>#{c.id}</td><td>{c.product}</td><td>{c.qty} un.</td><td>{dinero(c.cost)}</td><td>{c.date}</td></tr> {/each}
              {#if purchases.length === 0} <tr><td colspan="5" style="text-align:center; color:gray;">Sin compras registradas</td></tr> {/if}
            </tbody>
          </table>
        </div>
      {/if}

      <!-- OPINIONES -->
      {#if activeTab === 'opinions'}
        <div class="pixel-panel">
          <h2>Opiniones de Productos</h2>
          <button class="pixel-btn-add mb-4" onclick={() => showOpinionModal = true}>+ NUEVA OPINIÓN</button>
          <table class="pixel-table">
            <thead><tr><th>ID</th><th>PRODUCTO</th><th>CALIFICACIÓN</th><th>COMENTARIO</th></tr></thead>
            <tbody>
              {#each reviews as r} <tr><td>#{r.id}</td><td>{r.product}</td><td class="text-blue">{'⭐'.repeat(r.rating)}</td><td>{r.comment}</td></tr> {/each}
              {#if reviews.length === 0} <tr><td colspan="4" style="text-align:center; color:gray;">Sin opiniones</td></tr> {/if}
            </tbody>
          </table>
        </div>
      {/if}

      <!-- USUARIOS -->
      {#if activeTab === 'users'}
        <div class="pixel-panel">
          <h2>Usuarios del Sistema</h2>
          <button class="pixel-btn-add mb-4" onclick={() => showUserModal = true}>+ NUEVO USUARIO</button>
          <table class="pixel-table">
            <thead><tr><th>ID</th><th>NOMBRE</th><th>ROL</th><th>EMAIL</th></tr></thead>
            <tbody>
              {#each users as u} <tr><td>#{u.id}</td><td>{u.name}</td><td>{u.role}</td><td>{u.email}</td></tr> {/each}
              {#if users.length === 0} <tr><td colspan="4" style="text-align:center; color:gray;">Sólo un admin puede ver los usuarios</td></tr> {/if}
            </tbody>
          </table>
        </div>
      {/if}

      <!-- VENTAS (CAJA) -->
      {#if activeTab === 'pos'}
        <div class="pixel-panel pos-layout">
          <div class="pos-left">
            <h2>Terminal de Ventas</h2>
            <input type="text" placeholder="ESCANEAR Y DAR ENTER..." class="pixel-input" bind:value={searchInput} onkeydown={handleScan}/>
            <table class="pixel-table mt-4">
              <thead><tr><th>CANT</th><th>PRODUCTO</th><th>SUBTOTAL</th></tr></thead>
              <tbody>
                {#each cart as item} <tr><td>{item.qty}x</td><td>{item.name}</td><td>{dinero(item.qty * item.price)}</td></tr> {/each}
                {#if cart.length === 0} <tr><td colspan="3" style="text-align:center; color:gray;">🛒 Esperando productos...</td></tr> {/if}
              </tbody>
            </table>
          </div>
          <div class="pos-right">
            <div class="total-box"><h3>TOTAL</h3><p class="total-amount">{dinero(cartTotal)}</p></div>
            <button class="pixel-btn-add w-full mt-4 bg-green-cobrar" onclick={checkout}>COBRAR</button>
            <button class="pixel-btn-secondary w-full mt-2" onclick={() => cart = []}>CANCELAR</button>
          </div>
        </div>
      {/if}

    </main>

    <!-- ZONA DE MODALES (VENTANAS EMERGENTES) -->

    <!-- Modal: Categorías -->
    {#if showCatModal}
      <div class="pixel-modal-overlay">
        <div class="pixel-modal">
          <h2>NUEVA CATEGORÍA</h2>
          <div class="form-group"><label for="cat-nom">NOMBRE:</label><input id="cat-nom" type="text" class="pixel-input" bind:value={tempName}/></div>
          <div class="form-group"><label for="cat-desc">DESCRIPCIÓN:</label><input id="cat-desc" type="text" class="pixel-input" bind:value={tempDesc}/></div>
          <div class="modal-actions"><button class="pixel-btn-add" onclick={saveCategory}>GUARDAR</button><button class="pixel-btn-secondary" onclick={() => showCatModal=false}>CERRAR</button></div>
        </div>
      </div>
    {/if}

    <!-- Modal: Compras -->
    {#if showPurchaseModal}
      <div class="pixel-modal-overlay">
        <div class="pixel-modal">
          <h2>REGISTRAR COMPRA</h2>
          <div class="form-group">
            <label for="com-prod">PRODUCTO:</label>
            <select id="com-prod" class="pixel-input" bind:value={tempProductId}>
              <option value="">-- ELIGE --</option>
              {#each products as p}<option value={p.id}>{p.name}</option>{/each}
            </select>
          </div>
          <div class="form-group"><label for="com-qty">CANTIDAD COMPRADA:</label><input id="com-qty" type="number" class="pixel-input" bind:value={tempQty} min="0.001" step="0.001"/></div>
          <div class="form-group"><label for="com-cost">COSTO PROVEEDOR ($):</label><input id="com-cost" type="number" class="pixel-input" bind:value={tempCost} min="0" step="0.01"/></div>
          <div class="modal-actions"><button class="pixel-btn-add" onclick={savePurchase}>GUARDAR</button><button class="pixel-btn-secondary" onclick={() => showPurchaseModal=false}>CERRAR</button></div>
        </div>
      </div>
    {/if}

    <!-- Modal: Productos -->
    {#if showProductModal}
      <div class="pixel-modal-overlay">
        <div class="pixel-modal">
          <h2>NUEVO PRODUCTO</h2>
          <div class="form-group"><label for="prod-nom">NOMBRE DEL PRODUCTO:</label><input id="prod-nom" type="text" class="pixel-input" bind:value={newProdName} placeholder="Ej. Refresco"/></div>
          <div class="form-group">
            <label for="prod-cat">CATEGORÍA:</label>
            <select id="prod-cat" class="pixel-input" bind:value={newProdCat}>
              <option value="">-- ELIGE --</option>
              {#each categories as c}<option value={c.id}>{c.name}</option>{/each}
            </select>
          </div>
          <div style="display: flex; gap: 15px;">
            <div class="form-group" style="flex: 1;"><label for="prod-stock">STOCK INICIAL:</label><input id="prod-stock" type="number" class="pixel-input" bind:value={newProdStock} min="0"/></div>
            <div class="form-group" style="flex: 1;"><label for="prod-costo">COSTO ($):</label><input id="prod-costo" type="number" class="pixel-input" bind:value={newProdCost} step="0.5" min="0"/></div>
            <div class="form-group" style="flex: 1;"><label for="prod-precio">PRECIO ($):</label><input id="prod-precio" type="number" class="pixel-input" bind:value={newProdPrice} step="0.5" min="0"/></div>
          </div>
          <div class="modal-actions"><button class="pixel-btn-add" onclick={saveProduct}>GUARDAR</button><button class="pixel-btn-secondary" onclick={() => showProductModal=false}>CERRAR</button></div>
        </div>
      </div>
    {/if}

    <!-- Modal: Usuarios -->
    {#if showUserModal}
      <div class="pixel-modal-overlay">
        <div class="pixel-modal">
          <h2>CREAR USUARIO</h2>
          <div class="form-group"><label for="u-nom">NOMBRE:</label><input id="u-nom" type="text" class="pixel-input" bind:value={newUserName}/></div>
          <div class="form-group"><label for="u-rol">ROL:</label><select id="u-rol" class="pixel-input" bind:value={newUserRole}><option value="cajero">Cajero</option><option value="admin">Administrador</option><option value="cliente">Cliente</option></select></div>
          <div class="form-group"><label for="u-mail">EMAIL:</label><input id="u-mail" type="email" class="pixel-input" bind:value={newUserEmail}/></div>
          <div class="form-group"><label for="u-pass">CONTRASEÑA (mín. 8):</label><input id="u-pass" type="password" class="pixel-input" bind:value={newUserPass}/></div>
          <div class="modal-actions"><button class="pixel-btn-add" onclick={saveUser}>GUARDAR</button><button class="pixel-btn-secondary" onclick={() => showUserModal=false}>CERRAR</button></div>
        </div>
      </div>
    {/if}

    <!-- Modal: Opiniones -->
    {#if showOpinionModal}
      <div class="pixel-modal-overlay">
        <div class="pixel-modal">
          <h2>NUEVA OPINIÓN</h2>
          <div class="form-group">
            <label for="op-prod">PRODUCTO:</label>
            <select id="op-prod" class="pixel-input" bind:value={newOpProduct}>
              <option value="">-- ELIGE --</option>
              {#each products as p}<option value={p.id}>{p.name}</option>{/each}
            </select>
          </div>
          <div class="form-group"><label for="op-cal">CALIFICACIÓN (1 a 5):</label><input id="op-cal" type="number" class="pixel-input" bind:value={newOpRating} min="1" max="5"/></div>
          <div class="form-group"><label for="op-com">COMENTARIO:</label><input id="op-com" type="text" class="pixel-input" bind:value={newOpComment}/></div>
          <div class="modal-actions"><button class="pixel-btn-add" onclick={saveOpinion}>GUARDAR</button><button class="pixel-btn-secondary" onclick={() => showOpinionModal=false}>CERRAR</button></div>
        </div>
      </div>
    {/if}
  {/if}
</div>

<style>
  @import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');

  :global(body) { background-color: #001133; margin: 0; padding: 0; font-family: 'Press Start 2P', monospace; color: #000; }
  .pixel-app { max-width: 1200px; margin: 40px auto; padding: 20px; }

  .login-container { display: flex; justify-content: center; align-items: center; height: 80vh; }
  .login-box { width: 400px; text-align: center; }
  .title-retro { font-size: 24px; text-shadow: 2px 2px 0px #000; margin-bottom: 30px; }
  .pixel-error { background-color: #ff0000; color: white; border: 4px solid #000; padding: 12px; font-size: 9px; line-height: 1.6; text-align: left; }

  .pixel-header { background-color: #0044cc; color: white; padding: 20px; border: 6px solid #000; box-shadow: 8px 8px 0px #000; margin-bottom: 30px; text-align: center; }
  .pixel-header h1 { font-size: 24px; text-shadow: 3px 3px 0px #000; margin-bottom: 10px; }
  .sesion-linea { font-size: 9px; color: #ffcc00; margin: 0 0 20px 0; }

  .pixel-aviso { background-color: #ffcc00; border: 6px solid #000; box-shadow: 8px 8px 0px #000; padding: 15px; margin-bottom: 30px; font-size: 9px; line-height: 1.8; }

  .tabs { display: flex; justify-content: center; flex-wrap: wrap; gap: 8px; }
  .tabs button { background-color: #ffcc00; border: 4px solid #000; padding: 10px 12px; font-family: inherit; font-size: 9px; cursor: pointer; box-shadow: 4px 4px 0px #000; }
  .tabs button:active, .tabs button.active { background-color: #ff9900; transform: translate(4px, 4px); box-shadow: 0px 0px 0px #000; }
  .btn-logout { background-color: #ff0000 !important; color: white; }

  .pixel-content { background-color: #f0f0f0; padding: 30px; border: 6px solid #000; box-shadow: 8px 8px 0px #000; }
  .pixel-panel h2 { font-size: 16px; border-bottom: 4px dashed #0044cc; padding-bottom: 15px; margin-bottom: 25px; color: #0044cc; }
  .cargando { font-size: 9px; color: #666; }

  .pixel-btn-add, .pixel-btn-secondary { border: 4px solid #000; padding: 12px 15px; font-family: inherit; font-size: 10px; cursor: pointer; box-shadow: 4px 4px 0px #000; text-shadow: 1px 1px 0px #000; color: white; }
  .pixel-btn-add { background-color: #00cc00; } .pixel-btn-secondary { background-color: #666; }
  .pixel-btn-add:active, .pixel-btn-secondary:active { transform: translate(4px, 4px); box-shadow: 0px 0px 0px #000; }
  .bg-green-cobrar { background-color: #00ff00; color: black; text-shadow: none; font-size: 14px; padding: 20px;}
  .w-full { width: 100%; } .mb-4 { margin-bottom: 20px; } .mt-4 { margin-top: 15px; } .mt-2 { margin-top: 10px; }

  .pixel-table { width: 100%; border-collapse: collapse; background-color: white; }
  .pixel-table th, .pixel-table td { border: 4px solid #000; padding: 12px; text-align: left; font-size: 9px; line-height: 1.5; }
  .pixel-table th { background-color: #ff0000; color: white; text-shadow: 2px 2px 0px #000; }
  .font-bold { font-weight: bold; }

  .pixel-input { width: 100%; padding: 15px; border: 4px solid #000; font-family: inherit; font-size: 10px; background-color: #fff; box-sizing: border-box; }

  .pos-layout { display: flex; gap: 30px; } .pos-left { flex: 2; } .pos-right { flex: 1; display: flex; flex-direction: column; justify-content: flex-start; }
  .total-box { background-color: #000; padding: 20px; border: 6px solid #555; text-align: center; }
  .total-box h3 { margin: 0 0 10px 0; font-size: 14px; color: white; } .total-amount { font-size: 24px; margin: 0; color: #00ff00; text-shadow: 0 0 5px #00ff00; }

  .dashboard-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; }
  .retro-card { background-color: white; border: 4px solid #000; padding: 20px; text-align: center; box-shadow: 6px 6px 0px #000; }
  .retro-card h3 { font-size: 10px; margin-top: 0; color: #555; }
  .metric { font-size: 20px; margin: 15px 0 0 0; text-shadow: 1px 1px 0px #000; }
  .text-blue { color: #0044cc; } .text-red { color: #ff0000; } .text-green { color: #00cc00; }

  .pixel-modal-overlay { position: fixed; top: 0; left: 0; width: 100%; height: 100%; background-color: rgba(0, 17, 51, 0.8); display: flex; justify-content: center; align-items: center; z-index: 1000; }
  .pixel-modal { background-color: #f0f0f0; padding: 30px; border: 6px solid #000; box-shadow: 12px 12px 0px #000; width: 500px; max-width: 90%; }
  .form-group { margin-bottom: 20px; text-align: left; } .form-group label { display: block; margin-bottom: 10px; font-size: 10px; color: #0044cc; }
  .modal-actions { display: flex; gap: 15px; margin-top: 30px; }
</style>
