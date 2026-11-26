package com.techlab.pedidos;

import com.techlab.excepciones.RecursoNoEncontradoException;
import com.techlab.excepciones.StockInsuficienteException;
import com.techlab.productos.Producto;
import com.techlab.productos.ProductoRepository;
import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class PedidoServiceImpl implements PedidoService {

    private final PedidoRepository pedidoRepository;
    private final ProductoRepository productoRepository;

    public PedidoServiceImpl(PedidoRepository pedidoRepository, ProductoRepository productoRepository) {
        this.pedidoRepository = pedidoRepository;
        this.productoRepository = productoRepository;
    }

    @Override
    @Transactional
    public Pedido crearPedido(Pedido pedidoRequest) {
        if (pedidoRequest.getLineas() == null || pedidoRequest.getLineas().isEmpty()) {
            throw new IllegalArgumentException("El pedido debe contener al menos un producto.");
        }

        Map<Integer, Integer> cantidadesSolicitadas = new HashMap<>();
        for (LineaPedido linea : pedidoRequest.getLineas()) {
            if (linea.getCantidad() <= 0) {
                throw new IllegalArgumentException("La cantidad solicitada debe ser mayor a 0.");
            }
            int prodId = linea.getProducto().getId();
            cantidadesSolicitadas.merge(prodId, linea.getCantidad(), Integer::sum);
        }

        Map<Integer, Producto> productosValidados = new HashMap<>();
        for (Map.Entry<Integer, Integer> entry : cantidadesSolicitadas.entrySet()) {
            int prodId = entry.getKey();
            int cantTotal = entry.getValue();

            Producto prod = productoRepository.findById(prodId)
                    .orElseThrow(() -> new RecursoNoEncontradoException("Producto no encontrado ID: " + prodId));

            if (prod.getStock() < cantTotal) {
                throw new StockInsuficienteException(
                        "Stock insuficiente para '" + prod.getNombre() + "'. Disponible: " + prod.getStock() + ", Solicitado: " + cantTotal
                );
            }
            productosValidados.put(prodId, prod);
        }

        Pedido nuevoPedido = new Pedido();
        nuevoPedido.setUsuarioId(pedidoRequest.getUsuarioId() > 0 ? pedidoRequest.getUsuarioId() : 5);
        nuevoPedido.setFecha(LocalDateTime.now());
        nuevoPedido.setEstado("pendiente");

        for (LineaPedido lineaReq : pedidoRequest.getLineas()) {
            Producto prod = productosValidados.get(lineaReq.getProducto().getId());
            prod.setStock(prod.getStock() - lineaReq.getCantidad());
            productoRepository.save(prod);

            LineaPedido linea = new LineaPedido();
            linea.setProducto(prod);
            linea.setCantidad(lineaReq.getCantidad());
            linea.setPrecioUnitario(prod.getPrecio());
            linea.setPedido(nuevoPedido);
            nuevoPedido.getLineas().add(linea);
        }

        nuevoPedido.calcularTotal();
        return pedidoRepository.save(nuevoPedido);
    }

    @Override
    public List<Pedido> listarTodos() {
        return pedidoRepository.findAll();
    }

    @Override
    public List<Pedido> listarPorUsuario(int usuarioId) {
        return pedidoRepository.findByUsuarioIdOrderByFechaDesc(usuarioId);
    }

    @Override
    @Transactional
    public Pedido actualizarEstado(int pedidoId, String nuevoEstado) {
        List<String> estadosValidos = List.of("pendiente", "confirmado", "enviado", "entregado", "cancelado");
        String estadoNorm = nuevoEstado.toLowerCase().trim();

        if (!estadosValidos.contains(estadoNorm)) {
            throw new IllegalArgumentException("Estado inválido. Permitidos: " + estadosValidos);
        }

        Pedido pedido = pedidoRepository.findById(pedidoId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Pedido no encontrado ID: " + pedidoId));

        if ("cancelado".equals(estadoNorm) && !"cancelado".equals(pedido.getEstado())) {
            for (LineaPedido linea : pedido.getLineas()) {
                Producto prod = linea.getProducto();
                prod.setStock(prod.getStock() + linea.getCantidad());
                productoRepository.save(prod);
            }
        }

        pedido.setEstado(estadoNorm);
        return pedidoRepository.save(pedido);
    }
}
