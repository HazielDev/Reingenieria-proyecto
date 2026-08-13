<script>
  // --- ESTADO DE AUTENTICACIÓN ---
  let isAuthenticated = $state(false);
  let loginUser = $state('');
  let loginPass = $state('');

  function handleLogin() {
    if (loginUser !== '' && loginPass !== '') {
      isAuthenticated = true; 
    } else {
      alert("⚠️ INGRESA USUARIO Y CONTRASEÑA");
    }
  }

  function handleLogout() {
    isAuthenticated = false;
    activeTab = 'dashboard';
  }

  // --- NAVEGACIÓN ---
  let activeTab = $state('inventory'); 
  function changeTab(tab) { activeTab = tab; }

  // --- DATOS SIMULADOS (Reactivos) ---
  let categories = $state([
    { id: 1, name: 'Comida Rápida', desc: 'Alimentos preparados' },
    { id: 2, name: 'Bebidas', desc: 'Refrescos y jugos' },
  ]);

  let products = $state([
    { id: 1, name: 'Chili Dogs', stock: 50, price: 35.00 },
    { id: 2, name: 'Bebida Azul', stock: 12, price: 18.00 },
  ]);

  let purchases = $state([
    { id: 1, product: 'Bebida Azul', qty: 24, cost: 12.50, date: '2026-08-13' }
  ]);

  let reviews = $state([
    { id: 1, product: 'Chili Dogs', rating: 5, comment: 'Excelente calidad' }
  ]);

  let users = $state([
    { id: 1, name: 'Admin', role: 'Administrador', email: 'admin@tienda.com' }
  ]);

  let cart = $state([]); 
  let searchInput = $state(''); 
  let cartTotal = $derived(cart.reduce((total, item) => total + (item.qty * item.price), 0));

  // --- ESTADO DE MODALES ---
  let showProductModal = $state(false);
  let showCatModal = $state(false);
  let showPurchaseModal = $state(false);
  let showUserModal = $state(false);
  let showOpinionModal = $state(false);

  // --- VARIABLES TEMPORALES PARA FORMULARIOS ---
  let tempName = $state(''); let tempDesc = $state(''); 
  let tempQty = $state(1); let tempCost = $state(0);
  
  // Para Productos
  let newProdName = $state(''); let newProdStock = $state(1); let newProdPrice = $state(0.00);
  // Para Usuarios
  let newUserName = $state(''); let newUserRole = $state('Cajero'); let newUserEmail = $state('');
  // Para Opiniones
  let newOpProduct = $state(''); let newOpRating = $state(5); let newOpComment = $state('');

  // --- FUNCIONES DE GUARDADO ---
  function saveCategory() {
    if(tempName) { categories.push({id: categories.length + 1, name: tempName, desc: tempDesc}); showCatModal=false; tempName=''; tempDesc=''; }
  }
  
  function savePurchase() {
    if(tempName) { purchases.push({id: purchases.length + 1, product: tempName, qty: tempQty, cost: tempCost, date: new Date().toISOString().split('T')[0]}); showPurchaseModal=false; tempName=''; }
  }

  function saveProduct() {
    if(newProdName) {
      products.push({ id: products.length + 1, name: newProdName, stock: newProdStock, price: newProdPrice });
      showProductModal = false; newProdName = ''; newProdStock = 1; newProdPrice = 0;
    }
  }

  function saveUser() {
    if(newUserName && newUserEmail) {
      users.push({ id: users.length + 1, name: newUserName, role: newUserRole, email: newUserEmail });
      showUserModal = false; newUserName = ''; newUserEmail = ''; newUserRole = 'Cajero';
    }
  }

  function saveOpinion() {
    if(newOpProduct && newOpComment) {
      reviews.push({ id: reviews.length + 1, product: newOpProduct, rating: newOpRating, comment: newOpComment });
      showOpinionModal = false; newOpProduct = ''; newOpComment = ''; newOpRating = 5;
    }
  }

  // --- LÓGICA DE CAJA (Ventas) ---
  function handleScan(event) {
    if (event.key === 'Enter' && searchInput.trim() !== '') {
      let query = searchInput.toLowerCase().trim();
      let found = products.find(p => p.id.toString() === query || p.name.toLowerCase().includes(query));
      if (found) {
        let existing = cart.find(i => i.id === found.id);
        if (existing) existing.qty += 1; 
        else cart.push({ id: found.id, name: found.name, qty: 1, price: found.price });
      } else alert("❌ NO ENCONTRADO");
      searchInput = ''; 
    }
  }
  function checkout() {
    if (cart.length > 0) { alert(`✅ VENTA REGISTRADA\nTotal: $${cartTotal.toFixed(2)}`); cart = []; } 
    else alert("⚠️ CARRITO VACÍO");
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
          <label>USUARIO:</label>
          <input type="text" class="pixel-input" bind:value={loginUser} placeholder="Escribe algo..." />
        </div>
        <div class="form-group">
          <label>CONTRASEÑA:</label>
          <input type="password" class="pixel-input" bind:value={loginPass} placeholder="****" />
        </div>
        <button class="pixel-btn-add w-full" on:click={handleLogin}>ENTRAR (START)</button>
      </div>
    </div>

  {:else}
    <!-- SISTEMA PRINCIPAL -->
    <header class="pixel-header">
      <h1>Super Inventario V3.0</h1>
      <div class="tabs">
        <button class:active={activeTab === 'dashboard'} on:click={() => changeTab('dashboard')}>REPORTES</button>
        <button class:active={activeTab === 'inventory'} on:click={() => changeTab('inventory')}>PRODUCTOS</button>
        <button class:active={activeTab === 'categories'} on:click={() => changeTab('categories')}>CATEGORÍAS</button>
        <button class:active={activeTab === 'purchases'} on:click={() => changeTab('purchases')}>COMPRAS</button>
        <button class:active={activeTab === 'pos'} on:click={() => changeTab('pos')}>VENTAS (CAJA)</button>
        <button class:active={activeTab === 'opinions'} on:click={() => changeTab('opinions')}>OPINIONES</button>
        <button class:active={activeTab === 'users'} on:click={() => changeTab('users')}>USUARIOS</button>
        <button class="btn-logout" on:click={handleLogout}>SALIR</button>
      </div>
    </header>

    <main class="pixel-content">
      
      <!-- REPORTES -->
      {#if activeTab === 'dashboard'}
        <div class="pixel-panel">
          <h2>Dashboard y Métricas</h2>
          <div class="dashboard-grid">
            <div class="retro-card"><h3>TOTAL PRODUCTOS</h3><p class="metric text-blue">{products.length}</p></div>
            <div class="retro-card"><h3>TOTAL USUARIOS</h3><p class="metric text-green">{users.length}</p></div>
            <div class="retro-card"><h3>ALERTAS STOCK</h3><p class="metric text-red">{products.filter(p => p.stock <= 5).length}</p></div>
          </div>
        </div>
      {/if}

      <!-- PRODUCTOS -->
      {#if activeTab === 'inventory'}
        <div class="pixel-panel">
          <h2>Catálogo de Productos</h2>
          <button class="pixel-btn-add mb-4" on:click={() => showProductModal = true}>+ NUEVO PRODUCTO</button>
          <table class="pixel-table">
            <thead><tr><th>ID</th><th>PRODUCTO</th><th>STOCK</th><th>PRECIO</th></tr></thead>
            <tbody>
              {#each products as p} <tr><td>#{p.id}</td><td>{p.name}</td><td class={p.stock<=5?'text-red font-bold':''}>{p.stock}</td><td>${p.price.toFixed(2)}</td></tr> {/each}
            </tbody>
          </table>
        </div>
      {/if}

      <!-- CATEGORÍAS -->
      {#if activeTab === 'categories'}
        <div class="pixel-panel">
          <h2>Gestión de Categorías</h2>
          <button class="pixel-btn-add mb-4" on:click={() => showCatModal = true}>+ NUEVA CATEGORÍA</button>
          <table class="pixel-table">
            <thead><tr><th>ID</th><th>NOMBRE</th><th>DESCRIPCIÓN</th></tr></thead>
            <tbody>
              {#each categories as c} <tr><td>#{c.id}</td><td>{c.name}</td><td>{c.desc}</td></tr> {/each}
            </tbody>
          </table>
        </div>
      {/if}

      <!-- COMPRAS -->
      {#if activeTab === 'purchases'}
        <div class="pixel-panel">
          <h2>Entradas de Mercancía</h2>
          <button class="pixel-btn-add mb-4" on:click={() => showPurchaseModal = true}>+ REGISTRAR COMPRA</button>
          <table class="pixel-table">
            <thead><tr><th>ID</th><th>PRODUCTO</th><th>CANTIDAD</th><th>COSTO UNIT.</th><th>FECHA</th></tr></thead>
            <tbody>
              {#each purchases as c} <tr><td>#{c.id}</td><td>{c.product}</td><td>{c.qty} un.</td><td>${c.cost.toFixed(2)}</td><td>{c.date}</td></tr> {/each}
            </tbody>
          </table>
        </div>
      {/if}

      <!-- OPINIONES -->
      {#if activeTab === 'opinions'}
        <div class="pixel-panel">
          <h2>Opiniones de Productos</h2>
          <button class="pixel-btn-add mb-4" on:click={() => showOpinionModal = true}>+ NUEVA OPINIÓN</button>
          <table class="pixel-table">
            <thead><tr><th>ID</th><th>PRODUCTO</th><th>CALIFICACIÓN</th><th>COMENTARIO</th></tr></thead>
            <tbody>
              {#each reviews as r} <tr><td>#{r.id}</td><td>{r.product}</td><td class="text-blue">{'⭐'.repeat(r.rating)}</td><td>{r.comment}</td></tr> {/each}
            </tbody>
          </table>
        </div>
      {/if}

      <!-- USUARIOS -->
      {#if activeTab === 'users'}
        <div class="pixel-panel">
          <h2>Usuarios del Sistema</h2>
          <button class="pixel-btn-add mb-4" on:click={() => showUserModal = true}>+ NUEVO USUARIO</button>
          <table class="pixel-table">
            <thead><tr><th>ID</th><th>NOMBRE</th><th>ROL</th><th>EMAIL</th></tr></thead>
            <tbody>
              {#each users as u} <tr><td>#{u.id}</td><td>{u.name}</td><td>{u.role}</td><td>{u.email}</td></tr> {/each}
            </tbody>
          </table>
        </div>
      {/if}

      <!-- VENTAS (CAJA) -->
      {#if activeTab === 'pos'}
        <div class="pixel-panel pos-layout">
          <div class="pos-left">
            <h2>Terminal de Ventas</h2>
            <input type="text" placeholder="ESCANEAR Y DAR ENTER..." class="pixel-input" bind:value={searchInput} on:keydown={handleScan}/>
            <table class="pixel-table mt-4">
              <thead><tr><th>CANT</th><th>PRODUCTO</th><th>SUBTOTAL</th></tr></thead>
              <tbody>
                {#each cart as item} <tr><td>{item.qty}x</td><td>{item.name}</td><td>${(item.qty * item.price).toFixed(2)}</td></tr> {/each}
                {#if cart.length === 0} <tr><td colspan="3" style="text-align:center; color:gray;">🛒 Esperando productos...</td></tr> {/if}
              </tbody>
            </table>
          </div>
          <div class="pos-right">
            <div class="total-box"><h3>TOTAL</h3><p class="total-amount">${cartTotal.toFixed(2)}</p></div>
            <button class="pixel-btn-add w-full mt-4 bg-green-cobrar" on:click={checkout}>COBRAR</button>
            <button class="pixel-btn-secondary w-full mt-2" on:click={() => cart = []}>CANCELAR</button>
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
          <div class="form-group"><label>NOMBRE:</label><input type="text" class="pixel-input" bind:value={tempName}/></div>
          <div class="form-group"><label>DESCRIPCIÓN:</label><input type="text" class="pixel-input" bind:value={tempDesc}/></div>
          <div class="modal-actions"><button class="pixel-btn-add" on:click={saveCategory}>GUARDAR</button><button class="pixel-btn-secondary" on:click={() => showCatModal=false}>CERRAR</button></div>
        </div>
      </div>
    {/if}

    <!-- Modal: Compras -->
    {#if showPurchaseModal}
      <div class="pixel-modal-overlay">
        <div class="pixel-modal">
          <h2>REGISTRAR COMPRA</h2>
          <div class="form-group"><label>PRODUCTO:</label><input type="text" class="pixel-input" bind:value={tempName}/></div>
          <div class="form-group"><label>CANTIDAD COMPRADA:</label><input type="number" class="pixel-input" bind:value={tempQty}/></div>
          <div class="form-group"><label>COSTO PROVEEDOR ($):</label><input type="number" class="pixel-input" bind:value={tempCost}/></div>
          <div class="modal-actions"><button class="pixel-btn-add" on:click={savePurchase}>GUARDAR</button><button class="pixel-btn-secondary" on:click={() => showPurchaseModal=false}>CERRAR</button></div>
        </div>
      </div>
    {/if}

    <!-- Modal: Productos -->
    {#if showProductModal}
      <div class="pixel-modal-overlay">
        <div class="pixel-modal">
          <h2>NUEVO PRODUCTO</h2>
          <div class="form-group"><label>NOMBRE DEL PRODUCTO:</label><input type="text" class="pixel-input" bind:value={newProdName} placeholder="Ej. Refresco"/></div>
          <div style="display: flex; gap: 15px;">
            <div class="form-group" style="flex: 1;"><label>STOCK INICIAL:</label><input type="number" class="pixel-input" bind:value={newProdStock} min="0"/></div>
            <div class="form-group" style="flex: 1;"><label>PRECIO ($):</label><input type="number" class="pixel-input" bind:value={newProdPrice} step="0.5" min="0"/></div>
          </div>
          <div class="modal-actions"><button class="pixel-btn-add" on:click={saveProduct}>GUARDAR</button><button class="pixel-btn-secondary" on:click={() => showProductModal=false}>CERRAR</button></div>
        </div>
      </div>
    {/if}

    <!-- Modal: Usuarios -->
    {#if showUserModal}
      <div class="pixel-modal-overlay">
        <div class="pixel-modal">
          <h2>CREAR USUARIO</h2>
          <div class="form-group"><label>NOMBRE:</label><input type="text" class="pixel-input" bind:value={newUserName}/></div>
          <div class="form-group"><label>ROL:</label><select class="pixel-input" bind:value={newUserRole}><option value="Cajero">Cajero</option><option value="Administrador">Administrador</option></select></div>
          <div class="form-group"><label>EMAIL:</label><input type="email" class="pixel-input" bind:value={newUserEmail}/></div>
          <div class="modal-actions"><button class="pixel-btn-add" on:click={saveUser}>GUARDAR</button><button class="pixel-btn-secondary" on:click={() => showUserModal=false}>CERRAR</button></div>
        </div>
      </div>
    {/if}

    <!-- Modal: Opiniones -->
    {#if showOpinionModal}
      <div class="pixel-modal-overlay">
        <div class="pixel-modal">
          <h2>NUEVA OPINIÓN</h2>
          <div class="form-group"><label>PRODUCTO:</label><input type="text" class="pixel-input" bind:value={newOpProduct} placeholder="Ej. Chili Dogs"/></div>
          <div class="form-group"><label>CALIFICACIÓN (1 a 5):</label><input type="number" class="pixel-input" bind:value={newOpRating} min="1" max="5"/></div>
          <div class="form-group"><label>COMENTARIO:</label><input type="text" class="pixel-input" bind:value={newOpComment}/></div>
          <div class="modal-actions"><button class="pixel-btn-add" on:click={saveOpinion}>GUARDAR</button><button class="pixel-btn-secondary" on:click={() => showOpinionModal=false}>CERRAR</button></div>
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
  
  .pixel-header { background-color: #0044cc; color: white; padding: 20px; border: 6px solid #000; box-shadow: 8px 8px 0px #000; margin-bottom: 30px; text-align: center; }
  .pixel-header h1 { font-size: 24px; text-shadow: 3px 3px 0px #000; margin-bottom: 25px; }
  
  .tabs { display: flex; justify-content: center; flex-wrap: wrap; gap: 8px; }
  .tabs button { background-color: #ffcc00; border: 4px solid #000; padding: 10px 12px; font-family: inherit; font-size: 9px; cursor: pointer; box-shadow: 4px 4px 0px #000; }
  .tabs button:active, .tabs button.active { background-color: #ff9900; transform: translate(4px, 4px); box-shadow: 0px 0px 0px #000; }
  .btn-logout { background-color: #ff0000 !important; color: white; }
  
  .pixel-content { background-color: #f0f0f0; padding: 30px; border: 6px solid #000; box-shadow: 8px 8px 0px #000; }
  .pixel-panel h2 { font-size: 16px; border-bottom: 4px dashed #0044cc; padding-bottom: 15px; margin-bottom: 25px; color: #0044cc; }
  
  .pixel-btn-add, .pixel-btn-secondary { border: 4px solid #000; padding: 12px 15px; font-family: inherit; font-size: 10px; cursor: pointer; box-shadow: 4px 4px 0px #000; text-shadow: 1px 1px 0px #000; color: white; }
  .pixel-btn-add { background-color: #00cc00; } .pixel-btn-secondary { background-color: #666; }
  .pixel-btn-add:active, .pixel-btn-secondary:active { transform: translate(4px, 4px); box-shadow: 0px 0px 0px #000; }
  .bg-green-cobrar { background-color: #00ff00; color: black; text-shadow: none; font-size: 14px; padding: 20px;}
  .w-full { width: 100%; } .mb-4 { margin-bottom: 20px; } .mt-4 { margin-top: 15px; } .mt-2 { margin-top: 10px; }
  
  .pixel-table { width: 100%; border-collapse: collapse; background-color: white; }
  .pixel-table th, .pixel-table td { border: 4px solid #000; padding: 12px; text-align: left; font-size: 9px; line-height: 1.5; }
  .pixel-table th { background-color: #ff0000; color: white; text-shadow: 2px 2px 0px #000; }
  
  .pixel-input { width: 100%; padding: 15px; border: 4px solid #000; font-family: inherit; font-size: 10px; background-color: #fff; box-sizing: border-box; }
  
  .pos-layout { display: flex; gap: 30px; } .pos-left { flex: 2; } .pos-right { flex: 1; display: flex; flex-direction: column; justify-content: flex-start; }
  .total-box { background-color: #000; padding: 20px; border: 6px solid #555; text-align: center; }
  .total-box h3 { margin: 0 0 10px 0; font-size: 14px; color: white; } .total-amount { font-size: 24px; margin: 0; color: #00ff00; text-shadow: 0 0 5px #00ff00; }
  
  .dashboard-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
  .retro-card { background-color: white; border: 4px solid #000; padding: 20px; text-align: center; box-shadow: 6px 6px 0px #000; }
  .retro-card h3 { font-size: 10px; margin-top: 0; color: #555; }
  .metric { font-size: 20px; margin: 15px 0 0 0; text-shadow: 1px 1px 0px #000; }
  .text-blue { color: #0044cc; } .text-red { color: #ff0000; } .text-green { color: #00cc00; }
  
  .pixel-modal-overlay { position: fixed; top: 0; left: 0; width: 100%; height: 100%; background-color: rgba(0, 17, 51, 0.8); display: flex; justify-content: center; align-items: center; z-index: 1000; }
  .pixel-modal { background-color: #f0f0f0; padding: 30px; border: 6px solid #000; box-shadow: 12px 12px 0px #000; width: 500px; max-width: 90%; }
  .form-group { margin-bottom: 20px; text-align: left; } .form-group label { display: block; margin-bottom: 10px; font-size: 10px; color: #0044cc; }
  .modal-actions { display: flex; gap: 15px; margin-top: 30px; }
</style>