package com.techlab.pedidos;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*")
public class PedidoController {

    private final PedidoService service;

    public PedidoController(PedidoService service) {
        this.service = service;
    }

    @PostMapping("/pedidos")
    public ResponseEntity<Pedido> crearPedido(@RequestBody Pedido pedido) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.crearPedido(pedido));
    }

    @GetMapping("/pedidos")
    public List<Pedido> listarTodos() {
        return service.listarTodos();
    }

    @GetMapping("/usuarios/{usuarioId}/pedidos")
    public List<Pedido> historialPorUsuario(@PathVariable int usuarioId) {
        return service.listarPorUsuario(usuarioId);
    }

    @PatchMapping("/pedidos/{id}/estado")
    public Pedido cambiarEstado(@PathVariable int id, @RequestBody Map<String, String> body) {
        return service.actualizarEstado(id, body.get("estado"));
    }
}
