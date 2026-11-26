/**
 * SISTEMA DE GESTIÓN TECLAB - CONTROLADOR FRONTEND
 * Arquitectura modular, asíncrona y sincronizada con Spring Boot REST API
 */

const API_BASE = '/api';

// Estado global de la aplicación
let carrito = JSON.parse(localStorage.getItem('techlab_cart') || '[]');
let productosCache = [];
let filtroCategoriaActual = '';
let modoPedidos = 'usuario'; // 'usuario' | 'todos'
let modoFiltroStock = 'todos'; // 'todos' | 'bajo' | 'agotado'

// Diccionario de configuración de vistas
const TITULOS_TABS = {
    productos: {
        title: 'Catálogo de Productos',
        subtitle: 'Administrá el inventario, precios y disponibilidad del catálogo',
        breadcrumb: 'Panel / Productos'
    },
    categorias: {
        title: 'Gestión de Categorías',
        subtitle: 'Familias de productos y agrupación general del catálogo',
        breadcrumb: 'Panel / Categorías'
    },
    carrito: {
        title: 'Carrito de Compras',
        subtitle: 'Revisá los artículos seleccionados antes de emitir tu pedido',
        breadcrumb: 'Tienda / Carrito'
    },
    pedidos: {
        title: 'Historial de Pedidos',
        subtitle: 'Consultá las órdenes de compra emitidas y su detalle',
        breadcrumb: 'Gestión / Pedidos'
    },
    stock: {
        title: 'Control de Stock & Existencias',
        subtitle: 'Monitoreo de inventario y ajustes rápidos en tiempo real',
        breadcrumb: 'Inventario / Control de Stock'
    }
};

// ==========================================================================
// INICIALIZACIÓN
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    inicializarNavegacion();
    actualizarBadgeCarrito();
    cambiarUsuarioActivo();
    cargarProductos();

    // Tecla Escape para cerrar modal
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') cerrarModalProducto();
    });
});

// ==========================================================================
// NAVEGACIÓN ENTRE SECCIONES
// ==========================================================================
function inicializarNavegacion() {
    document.querySelectorAll('.nav-item').forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;
            irATab(tab);
        });
    });
}

function irATab(tab) {
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-section').forEach(s => s.classList.remove('active'));

    const navBtn = document.querySelector(`.nav-item[data-tab="${tab}"]`);
    if (navBtn) navBtn.classList.add('active');

    const targetSection = document.getElementById(`tab-${tab}`);
    if (targetSection) targetSection.classList.add('active');

    // Actualizar encabezados
    const info = TITULOS_TABS[tab] || TITULOS_TABS.productos;
    document.getElementById('page-title').textContent = info.title;
    document.getElementById('page-subtitle').textContent = info.subtitle;
    document.getElementById('page-breadcrumb').textContent = info.breadcrumb;

    // Cargar datos correspondientes
    if (tab === 'productos') cargarProductos();
    if (tab === 'categorias') cargarCategorias();
    if (tab === 'carrito') renderizarCarrito();
    if (tab === 'pedidos') cargarPedidos();
    if (tab === 'stock') cargarStock();

    // En móviles, cerrar barra lateral al navegar
    toggleMobileSidebar(false);
}

function toggleMobileSidebar(forzar) {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    const abrir = forzar !== undefined ? forzar : !sidebar.classList.contains('open');

    if (abrir) {
        sidebar.classList.add('open');
        backdrop.classList.add('active');
    } else {
        sidebar.classList.remove('open');
        backdrop.classList.remove('active');
    }
}

function cambiarUsuarioActivo() {
    const input = document.getElementById('usuario-id');
    let uid = parseInt(input.value, 10);
    if (isNaN(uid) || uid < 1) {
        uid = 1;
        input.value = 1;
    }
    const avatar = document.getElementById('user-avatar-initials');
    if (avatar) avatar.textContent = `U${uid}`;

    const summaryUser = document.getElementById('summary-usuario-id');
    if (summaryUser) summaryUser.textContent = `Usuario #${uid}`;

    // Si está en la pestaña pedidos, refrescar
    const activeSection = document.querySelector('.tab-section.active');
    if (activeSection && activeSection.id === 'tab-pedidos' && modoPedidos === 'usuario') {
        cargarPedidos();
    }
}

// ==========================================================================
// TOAST NOTIFICATIONS (MENSAJES FLOTANTES CON ICONOS SVG)
// ==========================================================================
function showToast(mensaje, tipo = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${tipo}`;

    const icons = {
        success: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="text-success"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`,
        error: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="text-danger"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`,
        warning: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="text-warning"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`
    };

    toast.innerHTML = `
        ${icons[tipo] || icons.success}
        <span>${mensaje}</span>
    `;

    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px)';
        toast.style.transition = 'all 0.25s ease';
        setTimeout(() => toast.remove(), 250);
    }, 3800);
}

// ==========================================================================
// MÓDULO: PRODUCTOS & CATÁLOGO
// ==========================================================================
async function cargarProductos() {
    try {
        const res = await fetch(`${API_BASE}/productos`);
        if (!res.ok) throw new Error('Error al cargar la lista de productos');
        productosCache = await res.json();
        
        actualizarSelectoresCategorias();
        actualizarMetricas(productosCache);
        renderizarProductos(productosCache);
    } catch (e) {
        showToast('No se pudieron cargar los productos: ' + e.message, 'error');
        renderizarProductos([]);
    }
}

function actualizarMetricas(productos) {
    const total = productos.length;
    const bajoStock = productos.filter(p => p.stock <= 5).length;
    const categorias = new Set(productos.map(p => p.categoria).filter(Boolean)).size;

    const elTotal = document.getElementById('kpi-total-productos');
    const elBajo = document.getElementById('kpi-stock-bajo');
    const elCat = document.getElementById('kpi-total-categorias');

    if (elTotal) elTotal.textContent = total;
    if (elBajo) elBajo.textContent = bajoStock;
    if (elCat) elCat.textContent = categorias;
}

function actualizarSelectoresCategorias() {
    const categorias = Array.from(new Set(productosCache.map(p => p.categoria).filter(Boolean))).sort();
    
    // Select de filtro en toolbar
    const selectFiltro = document.getElementById('filter-categoria');
    if (selectFiltro) {
        const valorPrevio = selectFiltro.value;
        selectFiltro.innerHTML = '<option value="">Todas las categorías</option>' +
            categorias.map(c => `<option value="${c}" ${c === valorPrevio ? 'selected' : ''}>${c}</option>`).join('');
    }

    // Datalist del modal
    const datalist = document.getElementById('categorias-datalist');
    if (datalist) {
        datalist.innerHTML = categorias.map(c => `<option value="${c}">`).join('');
    }
}

async function buscarProductos() {
    const input = document.getElementById('search-producto');
    const q = input.value.trim();
    const btnClear = document.getElementById('btn-clear-search');
    if (btnClear) btnClear.style.display = q ? 'flex' : 'none';

    if (!q) return cargarProductos();

    try {
        let url;
        if (/^\d+$/.test(q)) {
            // Búsqueda por ID directo
            url = `${API_BASE}/productos/${q}`;
            const res = await fetch(url);
            if (!res.ok) throw new Error(`Producto con ID #${q} no encontrado`);
            const p = await res.json();
            renderizarProductos(p ? [p] : []);
        } else {
            // Búsqueda por nombre en endpoint oficial de ProductoController
            url = `${API_BASE}/productos?nombre=${encodeURIComponent(q)}`;
            const res = await fetch(url);
            if (!res.ok) throw new Error('Error al filtrar productos');
            const lista = await res.json();
            renderizarProductos(lista);
        }
    } catch (e) {
        showToast(e.message, 'error');
        renderizarProductos([]);
    }
}

function limpiarBusqueda() {
    const input = document.getElementById('search-producto');
    input.value = '';
    const btnClear = document.getElementById('btn-clear-search');
    if (btnClear) btnClear.style.display = 'none';
    cargarProductos();
}

function filtrarPorCategoria() {
    const cat = document.getElementById('filter-categoria').value;
    filtroCategoriaActual = cat;
    if (!cat) {
        renderizarProductos(productosCache);
    } else {
        const filtrados = productosCache.filter(p => p.categoria && p.categoria.toLowerCase() === cat.toLowerCase());
        renderizarProductos(filtrados);
    }
}

function renderizarProductos(productos) {
    const grid = document.getElementById('productos-grid');
    if (!productos || !productos.length) {
        grid.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1">
                <div class="empty-icon">
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                </div>
                <h3>No se encontraron productos</h3>
                <p>Verificá los filtros de búsqueda o registrá un nuevo producto en el catálogo.</p>
                <button class="btn btn-secondary btn-sm" onclick="cargarProductos()">Restablecer Catálogo</button>
            </div>
        `;
        return;
    }

    grid.innerHTML = productos.map(p => {
        const stockClass = p.stock === 0 ? 'pill-out' : p.stock <= 5 ? 'pill-low' : 'pill-ok';
        const stockText = p.stock === 0 ? 'Sin stock' : p.stock <= 5 ? `${p.stock} disponibles (Bajo)` : `${p.stock} disponibles`;

        const imgHtml = p.imagenUrl
            ? `<img src="${p.imagenUrl}" alt="${p.nombre}" class="product-img" onerror="this.onerror=null;this.parentElement.innerHTML='<div class=\\'product-img-fallback\\'>📦<span>Sin vista previa</span></div>';">`
            : `<div class="product-img-fallback">
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <path d="m7.5 4.27 9 5.15"></path>
                    <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"></path>
                </svg>
                <span>Sin imagen</span>
               </div>`;

        // Datos JSON seguros para botones
        const pJson = JSON.stringify(p).replace(/'/g, '&#39;');

        return `
            <div class="product-card">
                <div class="product-img-box">
                    ${imgHtml}
                </div>
                <div class="product-body">
                    <div class="product-meta-row">
                        <span class="product-category-tag">${p.categoria || 'General'}</span>
                        <span class="pill ${stockClass}">${stockText}</span>
                    </div>

                    <h4 class="product-title" title="${p.nombre}">${p.nombre}</h4>
                    <p class="product-desc" title="${p.descripcion || ''}">${p.descripcion || 'Sin descripción detallada disponible.'}</p>
                    
                    <div class="product-price-row">
                        <span style="font-size:0.75rem;color:var(--text-muted)">Precio</span>
                        <div class="product-price">$${Number(p.precio).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                    </div>

                    <div class="product-actions">
                        <button class="btn btn-primary" style="flex:1" ${p.stock === 0 ? 'disabled title="Producto agotado"' : ''}
                            onclick='agregarAlCarrito(${pJson})'>
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                                <line x1="12" y1="5" x2="12" y2="19"></line>
                                <line x1="5" y1="12" x2="19" y2="12"></line>
                            </svg>
                            <span>Agregar</span>
                        </button>
                        <button class="btn btn-secondary btn-sm" title="Editar producto" onclick='abrirModalProducto(${pJson})'>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
                            </svg>
                        </button>
                        <button class="btn btn-danger btn-sm" title="Eliminar producto" onclick="eliminarProducto(${p.id}, '${p.nombre.replace(/'/g, "\\'")}')">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="3 6 5 6 21 6"></polyline>
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            </svg>
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// ==========================================================================
// MODAL: ALTA Y EDICIÓN DE PRODUCTOS
// ==========================================================================
function abrirModalProducto(prod = null) {
    const modal = document.getElementById('modal-producto');
    const title = document.getElementById('modal-producto-title');
    const form = document.getElementById('form-producto');
    form.reset();

    if (prod) {
        title.textContent = `Editar Producto #${prod.id}`;
        document.getElementById('prod-id').value = prod.id;
        document.getElementById('prod-nombre').value = prod.nombre;
        document.getElementById('prod-precio').value = prod.precio;
        document.getElementById('prod-stock').value = prod.stock;
        document.getElementById('prod-categoria').value = prod.categoria || '';
        document.getElementById('prod-descripcion').value = prod.descripcion || '';
        document.getElementById('prod-imagen').value = prod.imagenUrl || '';
    } else {
        title.textContent = 'Nuevo Producto';
        document.getElementById('prod-id').value = '';
    }

    modal.classList.remove('hidden');
    document.getElementById('prod-nombre').focus();
}

function cerrarModalProducto() {
    const modal = document.getElementById('modal-producto');
    modal.classList.add('hidden');
}

function cerrarModalProductoSiBackdrop(e) {
    if (e.target && e.target.id === 'modal-producto') {
        cerrarModalProducto();
    }
}

async function guardarProducto(e) {
    e.preventDefault();
    const id = document.getElementById('prod-id').value;
    const btnSubmit = document.getElementById('btn-guardar-producto');
    btnSubmit.disabled = true;

    const payload = {
        nombre: document.getElementById('prod-nombre').value.trim(),
        precio: parseFloat(document.getElementById('prod-precio').value),
        stock: parseInt(document.getElementById('prod-stock').value, 10),
        categoria: document.getElementById('prod-categoria').value.trim() || 'General',
        descripcion: document.getElementById('prod-descripcion').value.trim(),
        imagenUrl: document.getElementById('prod-imagen').value.trim()
    };

    try {
        const url = id ? `${API_BASE}/productos/${id}` : `${API_BASE}/productos`;
        const method = id ? 'PUT' : 'POST';

        const res = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.message || 'Error al persistir el producto');
        }

        showToast(id ? 'Producto actualizado correctamente' : '¡Producto creado exitosamente!');
        cerrarModalProducto();
        cargarProductos();
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        btnSubmit.disabled = false;
    }
}

async function eliminarProducto(id, nombre) {
    if (!confirm(`¿Estás seguro de eliminar el producto #${id} ("${nombre}")?`)) return;

    try {
        const res = await fetch(`${API_BASE}/productos/${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('No se pudo eliminar el producto (puede tener pedidos vinculados).');
        showToast('Producto eliminado del catálogo');
        
        // Quitarlo del carrito si estuviera agregado
        carrito = carrito.filter(item => item.productoId !== id);
        guardarCarritoLocal();

        cargarProductos();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ==========================================================================
// MÓDULO: CATEGORÍAS
// ==========================================================================
async function cargarCategorias() {
    if (!productosCache.length) {
        await cargarProductos();
    }

    // Calcular distribución de categorías a partir de los productos en base de datos
    const conteo = {};
    productosCache.forEach(p => {
        const cat = p.categoria || 'General';
        conteo[cat] = (conteo[cat] || 0) + 1;
    });

    const categoriasArray = Object.keys(conteo).map(nombre => ({
        nombre,
        total: conteo[nombre]
    })).sort((a, b) => b.total - a.total);

    const badgeTotal = document.getElementById('badge-total-categorias');
    if (badgeTotal) badgeTotal.textContent = `${categoriasArray.length} Categorías`;

    const tbody = document.getElementById('categorias-tbody');
    if (!categoriasArray.length) {
        tbody.innerHTML = `<tr><td colspan="4" class="text-center" style="color:var(--text-muted);padding:2rem">No hay categorías registradas en el catálogo.</td></tr>`;
        return;
    }

    tbody.innerHTML = categoriasArray.map(c => `
        <tr>
            <td>
                <div style="display:flex;align-items:center;gap:0.6rem">
                    <span class="product-category-tag">${c.nombre}</span>
                </div>
            </td>
            <td style="color:var(--text-secondary)">Familia de artículos clasificados</td>
            <td>
                <span class="pill pill-ok">${c.total} producto${c.total > 1 ? 's' : ''}</span>
            </td>
            <td class="text-right">
                <button class="btn btn-secondary btn-sm" onclick="verProductosDeCategoria('${c.nombre}')">
                    <span>Ver Productos</span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="9 18 15 12 9 6"></polyline>
                    </svg>
                </button>
            </td>
        </tr>
    `).join('');
}

function verProductosDeCategoria(catNombre) {
    irATab('productos');
    const select = document.getElementById('filter-categoria');
    if (select) {
        select.value = catNombre;
        filtrarPorCategoria();
    }
}

function crearCategoria(e) {
    e.preventDefault();
    const nombre = document.getElementById('cat-nombre').value.trim();
    if (!nombre) return;

    // Abrir modal con esa categoría pre-seleccionada
    abrirModalProducto();
    document.getElementById('prod-categoria').value = nombre;
    showToast(`Categoría "${nombre}" preparada. Creá un producto con este rubro.`);
    document.getElementById('form-categoria').reset();
}

// ==========================================================================
// MÓDULO: CARRITO DE COMPRAS & EMISIÓN DE PEDIDOS
// ==========================================================================
function agregarAlCarrito(prod) {
    const existente = carrito.find(item => item.productoId === prod.id);

    if (existente) {
        if (existente.cantidad + 1 > prod.stock) {
            return showToast(`Stock límite alcanzado para "${prod.nombre}" (${prod.stock} u.)`, 'warning');
        }
        existente.cantidad++;
    } else {
        if (prod.stock < 1) {
            return showToast(`El producto "${prod.nombre}" no tiene stock disponible`, 'error');
        }
        carrito.push({
            productoId: prod.id,
            nombre: prod.nombre,
            precio: prod.precio,
            categoria: prod.categoria || 'General',
            cantidad: 1,
            stock: prod.stock
        });
    }

    guardarCarritoLocal();
    showToast(`"${prod.nombre}" añadido al carrito`);
}

function guardarCarritoLocal() {
    localStorage.setItem('techlab_cart', JSON.stringify(carrito));
    actualizarBadgeCarrito();
}

function actualizarBadgeCarrito() {
    const totalItems = carrito.reduce((acc, item) => acc + item.cantidad, 0);
    const badge = document.getElementById('cart-badge');
    const mobileBadge = document.getElementById('mobile-cart-badge');
    const kpiBadge = document.getElementById('kpi-items-carrito');

    if (badge) badge.textContent = totalItems;
    if (mobileBadge) mobileBadge.textContent = totalItems;
    if (kpiBadge) kpiBadge.textContent = totalItems;
}

function renderizarCarrito() {
    const emptyState = document.getElementById('carrito-empty-state');
    const cartContent = document.getElementById('cart-content');
    const tbody = document.getElementById('carrito-tbody');

    if (!carrito.length) {
        if (cartContent) cartContent.classList.add('hidden');
        if (emptyState) emptyState.classList.remove('hidden');
        return;
    }

    if (cartContent) cartContent.classList.remove('hidden');
    if (emptyState) emptyState.classList.add('hidden');

    let total = 0;
    let totalItems = 0;

    tbody.innerHTML = carrito.map((item, idx) => {
        const subtotal = item.precio * item.cantidad;
        total += subtotal;
        totalItems += item.cantidad;

        return `
            <tr>
                <td>
                    <strong style="color:var(--text-white)">${item.nombre}</strong>
                    <div style="font-size:0.75rem;color:var(--text-muted);margin-top:0.15rem">
                        #${item.productoId} · ${item.categoria} (Stock: ${item.stock})
                    </div>
                </td>
                <td style="font-weight:600">$${Number(item.precio).toFixed(2)}</td>
                <td class="text-center">
                    <div class="qty-stepper">
                        <button class="qty-btn" onclick="cambiarCantidad(${idx}, -1)" title="Disminuir">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                        </button>
                        <span class="qty-value">${item.cantidad}</span>
                        <button class="qty-btn" onclick="cambiarCantidad(${idx}, 1)" title="Aumentar">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                        </button>
                    </div>
                </td>
                <td style="font-weight:700;color:var(--text-white)">$${subtotal.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                <td class="text-right">
                    <button class="btn btn-ghost btn-sm text-danger" onclick="quitarDelCarrito(${idx})" title="Eliminar del carrito">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"></line>
                            <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                    </button>
                </td>
            </tr>
        `;
    }).join('');

    // Actualizar resumen
    document.getElementById('summary-total-items').textContent = `${totalItems} unidad${totalItems > 1 ? 'es' : ''}`;
    document.getElementById('summary-subtotal').textContent = `$${total.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    document.getElementById('carrito-total').textContent = `$${total.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function cambiarCantidad(idx, delta) {
    const item = carrito[idx];
    if (item.cantidad + delta <= 0) return quitarDelCarrito(idx);
    if (item.cantidad + delta > item.stock) {
        return showToast(`Stock máximo disponible alcanzado (${item.stock} u.)`, 'warning');
    }
    item.cantidad += delta;
    guardarCarritoLocal();
    renderizarCarrito();
}

function quitarDelCarrito(idx) {
    const item = carrito[idx];
    carrito.splice(idx, 1);
    guardarCarritoLocal();
    renderizarCarrito();
    showToast(`"${item.nombre}" quitado del carrito`, 'warning');
}

function vaciarCarrito() {
    if (!carrito.length) return;
    if (!confirm('¿Deseás vaciar todos los artículos del carrito?')) return;
    carrito = [];
    guardarCarritoLocal();
    renderizarCarrito();
    showToast('Carrito vaciado');
}

/**
 * Confirmación de pedido:
 * Sincronizado con PedidoController y PedidoServiceImpl (espera 'lineas' con 'producto: { id }' y 'cantidad')
 */
async function confirmarPedido() {
    if (!carrito.length) return showToast('El carrito está vacío', 'warning');

    const usuarioId = parseInt(document.getElementById('usuario-id').value, 10) || 1;
    const btnConfirm = document.getElementById('btn-confirmar-pedido');
    btnConfirm.disabled = true;

    // Contrato estricto con la entidad Pedido / LineaPedido de Spring Boot
    const payload = {
        usuarioId: usuarioId,
        lineas: carrito.map(item => ({
            producto: { id: item.productoId },
            cantidad: item.cantidad
        }))
    };

    try {
        const res = await fetch(`${API_BASE}/pedidos`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.message || 'Error al emitir el pedido. Verificá stock o conexión.');
        }

        const nuevoPedido = await res.json();
        carrito = [];
        guardarCarritoLocal();
        showToast(`¡Pedido #${nuevoPedido.id} generado exitosamente!`);
        
        // Redirigir a vista de pedidos
        irATab('pedidos');
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        btnConfirm.disabled = false;
    }
}

// ==========================================================================
// MÓDULO: HISTORIAL DE PEDIDOS
// ==========================================================================
function cambiarModoPedidos(modo) {
    modoPedidos = modo;
    const btnUser = document.getElementById('btn-pedidos-usuario');
    const btnAll = document.getElementById('btn-pedidos-todos');

    if (modo === 'usuario') {
        btnUser.classList.add('active');
        btnAll.classList.remove('active');
    } else {
        btnAll.classList.add('active');
        btnUser.classList.remove('active');
    }
    cargarPedidos();
}

async function cargarPedidos() {
    const container = document.getElementById('pedidos-list');
    const usuarioId = parseInt(document.getElementById('usuario-id').value, 10) || 1;

    try {
        // Enrutamiento respetando PedidoController de Spring Boot:
        // /api/usuarios/{usuarioId}/pedidos para usuario específico
        // /api/pedidos para listar todos
        const url = modoPedidos === 'usuario'
            ? `${API_BASE}/usuarios/${usuarioId}/pedidos`
            : `${API_BASE}/pedidos`;

        const res = await fetch(url);
        if (!res.ok) throw new Error('No se pudo consultar el historial de órdenes.');
        const pedidos = await res.json();

        if (!pedidos || !pedidos.length) {
            const msj = modoPedidos === 'usuario'
                ? `El Usuario #${usuarioId} aún no tiene pedidos registrados.`
                : 'No se encontraron pedidos en el historial general del sistema.';
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">
                        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                            <polyline points="14 2 14 8 20 8"></polyline>
                            <line x1="16" y1="13" x2="8" y2="13"></line>
                            <line x1="16" y1="17" x2="8" y2="17"></line>
                        </svg>
                    </div>
                    <h3>Sin pedidos registrados</h3>
                    <p>${msj}</p>
                    <button class="btn btn-primary btn-sm" onclick="irATab('productos')">Ir al Catálogo</button>
                </div>
            `;
            return;
        }

        container.innerHTML = pedidos.map(ped => {
            const fechaStr = ped.fecha ? new Date(ped.fecha).toLocaleString('es-AR') : 'Fecha no registrada';
            const estado = (ped.estado || 'CONFIRMADO').toUpperCase();
            const badgeClass = estado === 'PENDIENTE' ? 'pill-low' : estado === 'CANCELADO' ? 'pill-out' : 'pill-ok';
            const lineas = ped.lineas || ped.items || [];

            return `
                <div class="order-card">
                    <div class="order-header">
                        <div class="order-id-block">
                            <div class="brand-logo sm" style="font-size:0.75rem">#${ped.id}</div>
                            <div>
                                <span class="order-id-badge">Pedido #${ped.id} · Usuario #${ped.usuarioId}</span>
                                <div class="order-date">${fechaStr}</div>
                            </div>
                        </div>
                        <div class="order-status-block">
                            <span class="pill ${badgeClass}">${estado}</span>
                            <div class="order-total-badge">$${Number(ped.total || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                        </div>
                    </div>
                    <div class="order-body">
                        <ul class="order-items-list">
                            ${lineas.map(l => {
                                const prodNom = l.producto ? l.producto.nombre : 'Artículo';
                                const sub = Number((l.precioUnitario || 0) * l.cantidad).toFixed(2);
                                return `
                                    <li class="order-item-row">
                                        <div>
                                            <strong style="color:var(--text-white)">${prodNom}</strong>
                                            <span style="color:var(--text-muted);font-size:0.8rem;margin-left:0.5rem">× ${l.cantidad} unidad${l.cantidad > 1 ? 'es' : ''}</span>
                                        </div>
                                        <div style="font-weight:600;color:var(--text-secondary)">$${sub} ($${Number(l.precioUnitario || 0).toFixed(2)} c/u)</div>
                                    </li>
                                `;
                            }).join('')}
                        </ul>
                    </div>
                </div>
            `;
        }).join('');
    } catch (e) {
        container.innerHTML = `
            <div class="card" style="text-align:center;color:var(--danger)">
                <p>Error al cargar pedidos: ${e.message}</p>
                <button class="btn btn-secondary btn-sm mt-4" onclick="cargarPedidos()">Reintentar</button>
            </div>
        `;
    }
}

// ==========================================================================
// MÓDULO: CONTROL DE STOCK & EXISTENCIAS
// ==========================================================================
function filtrarStockVista(modo) {
    modoFiltroStock = modo;
    ['btn-stock-all', 'btn-stock-low', 'btn-stock-out'].forEach(id => {
        const btn = document.getElementById(id);
        if (btn) btn.classList.remove('active');
    });

    if (modo === 'todos') document.getElementById('btn-stock-all').classList.add('active');
    if (modo === 'bajo') document.getElementById('btn-stock-low').classList.add('active');
    if (modo === 'agotado') document.getElementById('btn-stock-out').classList.add('active');

    cargarStock();
}

async function cargarStock() {
    try {
        let productos;
        if (modoFiltroStock === 'bajo') {
            // Usa el endpoint nativo de alerta de stock en Spring Boot
            const res = await fetch(`${API_BASE}/productos/alerta-stock?umbral=5`);
            productos = await res.json();
        } else {
            const res = await fetch(`${API_BASE}/productos`);
            productos = await res.json();
            if (modoFiltroStock === 'agotado') {
                productos = productos.filter(p => p.stock === 0);
            }
        }

        const tbody = document.getElementById('stock-tbody');
        if (!productos.length) {
            tbody.innerHTML = `<tr><td colspan="6" class="text-center" style="padding:2.5rem;color:var(--text-muted)">No hay registros bajo este criterio de filtro.</td></tr>`;
            return;
        }

        tbody.innerHTML = productos.map(p => {
            const maxRef = 20; // Referencia visual para barra 100%
            const pct = Math.min(100, Math.round((p.stock / maxRef) * 100));
            const fillClass = p.stock === 0 ? 'out' : p.stock <= 5 ? 'low' : 'ok';
            const pillBadge = p.stock === 0
                ? '<span class="pill pill-out">Agotado</span>'
                : p.stock <= 5
                    ? '<span class="pill pill-low">Stock Crítico</span>'
                    : '<span class="pill pill-ok">Óptimo</span>';

            const pJson = JSON.stringify(p).replace(/'/g, '&#39;');

            return `
                <tr>
                    <td style="font-weight:700;color:var(--text-muted)">#${p.id}</td>
                    <td><strong style="color:var(--text-white)">${p.nombre}</strong></td>
                    <td><span class="product-category-tag">${p.categoria || 'General'}</span></td>
                    <td>
                        <div class="stock-meter-cell">
                            ${pillBadge}
                            <div class="stock-meter-bar">
                                <div class="stock-meter-fill ${fillClass}" style="width: ${p.stock === 0 ? 5 : pct}%"></div>
                            </div>
                        </div>
                    </td>
                    <td>
                        <strong style="font-size:1.1rem;color:var(--text-white)">${p.stock}</strong> <span style="font-size:0.8rem;color:var(--text-muted)">unidades</span>
                    </td>
                    <td>
                        <div class="stock-adjust-form">
                            <input type="number" id="stock-input-${p.id}" value="${p.stock}" min="0" class="stock-adjust-input" title="Ajustar unidades">
                            <button class="btn btn-primary btn-sm" onclick='actualizarStockProducto(${pJson})'>
                                <span>Guardar</span>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    } catch (e) {
        showToast('Error al cargar inventario: ' + e.message, 'error');
    }
}

async function actualizarStockProducto(p) {
    const input = document.getElementById(`stock-input-${p.id}`);
    const nuevoStock = parseInt(input.value, 10);
    if (isNaN(nuevoStock) || nuevoStock < 0) {
        return showToast('El valor de stock debe ser un número entero mayor o igual a 0', 'warning');
    }

    try {
        const payload = {
            ...p,
            stock: nuevoStock
        };

        const res = await fetch(`${API_BASE}/productos/${p.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!res.ok) throw new Error('Error al actualizar inventario en el servidor');

        showToast(`Stock de "${p.nombre}" actualizado a ${nuevoStock} unidades`);
        cargarStock();
        // Si hay productos en caché, actualizar
        cargarProductos();
    } catch (err) {
        showToast(err.message, 'error');
    }
}
