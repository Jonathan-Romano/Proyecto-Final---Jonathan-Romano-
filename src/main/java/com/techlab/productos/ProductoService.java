package com.techlab.productos;

import java.util.List;

public interface ProductoService {
    List<Producto> listarTodos();
    Producto obtenerPorId(int id);
    List<Producto> buscarPorNombre(String nombre);
    List<Producto> obtenerStockBajo(int umbral);
    Producto guardar(Producto producto);
    Producto actualizar(int id, Producto producto);
    void eliminar(int id);
}
