package com.example.restaurante.infraestructura;

import com.example.restaurante.entidades.Pedido;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface RepositorioPedido extends JpaRepository<Pedido,Long> {
    Page<Pedido> findAll(Pageable pageable);
}
