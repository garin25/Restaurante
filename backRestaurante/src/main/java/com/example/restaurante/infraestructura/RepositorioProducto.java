package com.example.restaurante.infraestructura;

import com.example.restaurante.entidades.Producto;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface RepositorioProducto extends JpaRepository<Producto,Long> {


    // Fíjate que el SELECT pide la entidad "p" entera, no campos sueltos.
// Y usamos el objeto "DetallePedido" para hacer el JOIN hacia su producto.
    @Query("SELECT p " +
            "FROM DetallePedido dp JOIN dp.producto p " +
            "GROUP BY p " +
            "ORDER BY SUM(dp.cantidad) DESC")
    List<Producto> encontrarProductosMasVendidos(Pageable pageable);
    @Query("SELECT p " +
            "FROM DetallePedido dp JOIN dp.producto p " +
            "GROUP BY p " +
            "ORDER BY SUM(dp.cantidad)")
    List<Producto> encontrarProductosMenosVendidos(Pageable pageable);
}
