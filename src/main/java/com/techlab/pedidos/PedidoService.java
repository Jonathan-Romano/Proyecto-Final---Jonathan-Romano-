package com.techlab.pedidos;

import java.util.List;

public interface PedidoService {
    Pedido crearPedido(Pedido pedidoRequest);
    List<Pedido> listarTodos();
    List<Pedido> listarPorUsuario(int usuarioId);
    Pedido actualizarEstado(int pedidoId, String nuevoEstado);
}
