package com.techlab.productos;

import com.techlab.excepciones.RecursoNoEncontradoException;
import org.springframework.stereotype.Service;
import java.util.List;

@Service
public class ProductoServiceImpl implements ProductoService {

    private final ProductoRepository repository;

    public ProductoServiceImpl(ProductoRepository repository) {
        this.repository = repository;
    }

    @Override
    public List<Producto> listarTodos() {
        return repository.findAll();
    }

    @Override
    public Producto obtenerPorId(int id) {
        return repository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Producto no encontrado con ID: " + id));
    }

    @Override
    public List<Producto> buscarPorNombre(String nombre) {
        return repository.findByNombreContainingIgnoreCase(nombre);
    }

    @Override
    public List<Producto> obtenerStockBajo(int umbral) {
        return repository.findByStockLessThanEqual(umbral);
    }

    @Override
    public Producto guardar(Producto producto) {
        validarProducto(producto);
        return repository.save(producto);
    }

    @Override
    public Producto actualizar(int id, Producto datos) {
        Producto existente = obtenerPorId(id);
        validarProducto(datos);

        existente.setNombre(datos.getNombre());
        existente.setDescripcion(datos.getDescripcion());
        existente.setPrecio(datos.getPrecio());
        existente.setCategoria(datos.getCategoria());
        existente.setImagenUrl(datos.getImagenUrl());
        existente.setStock(datos.getStock());

        return repository.save(existente);
    }

    @Override
    public void eliminar(int id) {
        Producto existente = obtenerPorId(id);
        repository.delete(existente);
    }

    private void validarProducto(Producto p) {
        if (p.getNombre() == null || p.getNombre().isBlank()) {
            throw new IllegalArgumentException("El nombre del producto es obligatorio.");
        }
        if (p.getPrecio() < 0) {
            throw new IllegalArgumentException("El precio no puede ser negativo.");
        }
        if (p.getStock() < 0) {
            throw new IllegalArgumentException("El stock no puede ser negativo.");
        }
    }
}
