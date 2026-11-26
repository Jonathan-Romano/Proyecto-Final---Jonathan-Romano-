const API_URL = "/api";
let carrito = [];
let productosCache = [];

document.addEventListener("DOMContentLoaded", () => {
    cargarProductos();
});

function notificar(mensaje, esError = false) {
    const toast = document.getElementById("notificacion");
    toast.textContent = mensaje;
    toast.className = esError ? "toast error" : "toast";
    setTimeout(() => toast.classList.add("oculto"), 3500);
}

function mostrarSeccion(nombre) {
    document.querySelectorAll(".seccion").forEach(s => s.classList.add("oculto"));
    document.getElementById(`sec-${nombre}`).classList.remove("oculto");

    if (nombre === "productos") cargarProductos();
    if (nombre === "categorias") renderizarCategorias();
    if (nombre === "carrito") renderizarCarrito();
    if (nombre === "historial") cargarHistorial();
    if (nombre === "admin") cargarAlertasStock();
}

async function cargarProductos() {
    const res = await fetch(`${API_URL}/productos`);
    productosCache = await res.json();
    renderizarGridProductos(productosCache, "gridProductos");
}

function renderizarGridProductos(lista, contenedorId) {
    const grid = document.getElementById(contenedorId);
    grid.innerHTML = lista.map(p => `
        <div class="prod-card">
            <div>
                <img src="${p.imagenUrl || 'https://via.placeholder.com/300x150?text=TechLab'}" alt="${p.nombre}">
                <span class="badge">${p.categoria}</span>
                <h3>#${p.id} - ${p.nombre}</h3>
                <p style="color:#94a3b8;font-size:0.9rem">${p.descripcion || ''}</p>
            </div>
            <div>
                <p><strong>$${p.precio.toFixed(2)}</strong> | Stock: <span class="${p.stock <= 5 ? 'stock-bajo' : ''}">${p.stock}</span></p>
                <div style="display:flex;gap:0.4rem;flex-wrap:wrap">
                    <button class="btn-primary" onclick="agregarAlCarrito(${p.id})" ${p.stock === 0 ? 'disabled' : ''}>+ Carrito</button>
                    <button onclick="editarProducto(${p.id})">d) Editar</button>
                    <button class="btn-danger" onclick="eliminarProducto(${p.id})">e) Eliminar</button>
                </div>
            </div>
        </div>
    `).join("");
}

async function buscarProducto() {
    const q = document.getElementById("busquedaInput").value.trim();
    if (!q) return cargarProductos();

    if (!isNaN(q)) {
        const res = await fetch(`${API_URL}/productos/${q}`);
        if (!res.ok) return notificar("Producto no encontrado", true);
        const prod = await res.json();
        renderizarGridProductos([prod], "gridProductos");
    } else {
        const res = await fetch(`${API_URL}/productos?nombre=${encodeURIComponent(q)}`);
        const lista = await res.json();
        renderizarGridProductos(lista, "gridProductos");
    }
}

function abrirModalProducto() {
    document.getElementById("prodId").value = "";
    document.getElementById("tituloFormProducto").textContent = "Agregar Nuevo Producto";
    document.getElementById("formProductoBox").classList.remove("oculto");
}

function cerrarModalProducto() {
    document.getElementById("formProductoBox").classList.add("oculto");
}

function editarProducto(id) {
    const p = productosCache.find(item => item.id === id);
    if (!p) return;
    document.getElementById("prodId").value = p.id;
    document.getElementById("prodNombre").value = p.nombre;
    document.getElementById("prodDescripcion").value = p.descripcion;
    document.getElementById("prodPrecio").value = p.precio;
    document.getElementById("prodCategoria").value = p.categoria;
    document.getElementById("prodImagen").value = p.imagenUrl;
    document.getElementById("prodStock").value = p.stock;
    document.getElementById("tituloFormProducto").textContent = `Actualizar Producto #${p.id}`;
    document.getElementById("formProductoBox").classList.remove("oculto");
}

async function guardarProducto() {
    const id = document.getElementById("prodId").value;
    const payload = {
        nombre: document.getElementById("prodNombre").value,
        descripcion: document.getElementById("prodDescripcion").value,
        precio: parseFloat(document.getElementById("prodPrecio").value),
        categoria: document.getElementById("prodCategoria").value,
        imagenUrl: document.getElementById("prodImagen").value,
        stock: parseInt(document.getElementById("prodStock").value, 10)
    };

    const url = id ? `${API_URL}/productos/${id}` : `${API_URL}/productos`;
    const method = id ? "PUT" : "POST";

    const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (!res.ok) return notificar(data.error || "Error al guardar", true);

    notificar(id ? "Producto actualizado" : "Producto creado");
    cerrarModalProducto();
    cargarProductos();
}

async function eliminarProducto(id) {
    if (!confirm(`¿Seguro que deseas eliminar el producto #${id}?`)) return;
    const res = await fetch(`${API_URL}/productos/${id}`, { method: "DELETE" });
    if (res.ok) {
        notificar("Producto eliminado");
        cargarProductos();
    }
}

function renderizarCategorias() {
    const cats = [...new Set(productosCache.map(p => p.categoria))];
    document.getElementById("listaCategorias").innerHTML = cats.map(c =>
        `<button onclick="filtrarCategoria('${c}')">${c}</button>`
    ).join("");
    renderizarGridProductos(productosCache, "gridProductosCategoria");
}

function filtrarCategoria(cat) {
    renderizarGridProductos(productosCache.filter(p => p.categoria === cat), "gridProductosCategoria");
}

function agregarAlCarrito(id) {
    const prod = productosCache.find(p => p.id === id);
    const item = carrito.find(c => c.producto.id === id);
    if (item) {
        item.cantidad++;
    } else {
        carrito.push({ producto: prod, cantidad: 1 });
    }
    document.getElementById("badgeCarrito").textContent = carrito.reduce((acc, i) => acc + i.cantidad, 0);
    notificar(`${prod.nombre} agregado al carrito`);
}

function renderizarCarrito() {
    const tbody = document.getElementById("tablaCarrito");
    let total = 0;
    tbody.innerHTML = carrito.map((item, idx) => {
        const sub = item.producto.precio * item.cantidad;
        total += sub;
        return `
            <tr>
                <td>${item.producto.nombre}</td>
                <td>$${item.producto.precio.toFixed(2)}</td>
                <td><input type="number" min="1" value="${item.cantidad}" onchange="cambiarCantidad(${idx}, this.value)" style="width:70px"></td>
                <td>$${sub.toFixed(2)}</td>
                <td><button class="btn-danger" onclick="quitarDelCarrito(${idx})">Quitar</button></td>
            </tr>
        `;
    }).join("");
    document.getElementById("totalCarrito").textContent = total.toFixed(2);
}

function cambiarCantidad(idx, val) {
    carrito[idx].cantidad = Math.max(1, parseInt(val, 10) || 1);
    renderizarCarrito();
}

function quitarDelCarrito(idx) {
    carrito.splice(idx, 1);
    document.getElementById("badgeCarrito").textContent = carrito.reduce((acc, i) => acc + i.cantidad, 0);
    renderizarCarrito();
}

async function realizarPedido() {
    if (carrito.length === 0) return notificar("El carrito está vacío", true);

    const usuarioId = parseInt(document.getElementById("usuarioActivoId").value, 10) || 5;
    const payload = {
        usuarioId,
        lineas: carrito.map(i => ({
            producto: { id: i.producto.id },
            cantidad: i.cantidad
        }))
    };

    const res = await fetch(`${API_URL}/pedidos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (!res.ok) return notificar(data.error || "Error al procesar pedido", true);

    notificar(`Pedido #${data.id} confirmado por $${data.total.toFixed(2)}`);
    carrito = [];
    document.getElementById("badgeCarrito").textContent = "0";
    renderizarCarrito();
    cargarProductos();
}

async function cargarHistorial() {
    const usuarioId = parseInt(document.getElementById("usuarioActivoId").value, 10) || 5;
    document.getElementById("lblUsuarioHistorial").textContent = usuarioId;

    const res = await fetch(`${API_URL}/usuarios/${usuarioId}/pedidos`);
    const pedidos = await res.json();

    document.getElementById("listaPedidos").innerHTML = pedidos.map(p => `
        <div class="pedido-card">
            <div style="display:flex;justify-content:space-between;align-items:center">
                <h3>Pedido #${p.id} — Total: $${p.total.toFixed(2)}</h3>
                <div>
                    Estado:
                    <select onchange="cambiarEstadoPedido(${p.id}, this.value)">
                        ${["pendiente", "confirmado", "enviado", "entregado", "cancelado"].map(est =>
                            `<option value="${est}" ${p.estado === est ? 'selected' : ''}>${est.toUpperCase()}</option>`
                        ).join("")}
                    </select>
                </div>
            </div>
            <p style="color:#94a3b8">Fecha: ${new Date(p.fecha).toLocaleString()}</p>
            <ul>
                ${p.lineas.map(l => `<li>${l.cantidad}x ${l.producto.nombre} ($${l.precioUnitario.toFixed(2)} c/u)</li>`).join("")}
            </ul>
        </div>
    `).join("") || "<p>No hay pedidos registrados para este usuario.</p>";
}

async function cambiarEstadoPedido(pedidoId, estado) {
    const res = await fetch(`${API_URL}/pedidos/${pedidoId}/estado`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado })
    });
    if (res.ok) {
        notificar(`Pedido #${pedidoId} actualizado a ${estado.toUpperCase()}`);
        cargarProductos();
    }
}

async function cargarAlertasStock() {
    const res = await fetch(`${API_URL}/productos/alerta-stock?umbral=5`);
    const bajos = await res.json();
    renderizarGridProductos(bajos, "listaStockBajo");
}

function cerrarSesion() {
    carrito = [];
    document.getElementById("badgeCarrito").textContent = "0";
    notificar("Sesión finalizada correctamente. Carrito reiniciado.");
}
