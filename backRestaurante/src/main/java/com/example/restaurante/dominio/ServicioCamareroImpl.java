package com.example.restaurante.dominio;

import com.example.restaurante.dto.DetalleEditDTO;
import com.example.restaurante.dto.PedidoEditDTO;
import com.example.restaurante.entidades.*;
import com.example.restaurante.entidades.estado.EstadoPedido;
import com.example.restaurante.excepciones.RecursoNoEncontradoException;
import com.example.restaurante.excepciones.StockInsuficienteException;
import com.example.restaurante.infraestructura.RepositorioIngrediente;
import com.example.restaurante.infraestructura.RepositorioPedido;
import com.example.restaurante.infraestructura.RepositorioProducto;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional
public class ServicioCamareroImpl implements ServicioCamarero {

    @Autowired
    private RepositorioPedido repositorioPedido;
    @Autowired
    private RepositorioIngrediente repositorioIngrediente;
    @Autowired
    private ServicioRestauranteImpl servicioRestaurante;
    @Autowired
    private SimpMessagingTemplate messagingTemplate;

    @Override
    public Optional<Pedido> getPedidoPorIdYRestaurante(Long pedidoId, Long restauranteId) {
        return repositorioPedido.findByIdAndRestauranteId(pedidoId, restauranteId);
    }

    @Override
    public Pedido entregarPedido(Long pedidoId, Long restauranteId) {
        Pedido pedido = getPedidoPorIdYRestaurante(pedidoId, restauranteId).orElseThrow(
                () -> new RecursoNoEncontradoException("Pedido", pedidoId)
        );

        if (!pedido.getEstado().equals(EstadoPedido.EN_COCINA)) {
            throw new IllegalStateException("El pedido debe estar EN_COCINA para poder entregarse");
        }
        pedido.avanzarPaso();
        Pedido pedidoActualizado = repositorioPedido.save(pedido);

        messagingTemplate.convertAndSend(
                "/topic/restaurante/" + restauranteId + "/pedidos",
                pedidoActualizado
        );
        return pedidoActualizado;
    }

    @Override
    @Transactional
    public Pedido editarPedidoCompleto(Long pedidoId, PedidoEditDTO editDTO, Long restauranteId) {
        // 1. Buscamos el pedido verificando que pertenezca al restaurante del camarero
        Pedido pedido = getPedidoPorIdYRestaurante(pedidoId, restauranteId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Pedido", pedidoId));

        // 2. Devolvemos el stock anterior antes de recalcular
        devolverStock(pedido.getDetalles());

        List<DetallePedido> detallesActuales = pedido.getDetalles();
        List<DetalleEditDTO> detallesNuevos = editDTO.getDetalles();

        // 3. Eliminar los ítems quitados en el front
        detallesActuales.removeIf(detalleActual ->
                detallesNuevos.stream()
                        .filter(dto -> dto.getId() != null)
                        .noneMatch(dto -> dto.getId().equals(detalleActual.getId()))
        );

        // 4. Actualizar existentes o agregar nuevos (verificando que el producto sea del mismo restaurante)
        for (DetalleEditDTO dto : detallesNuevos) {
            Producto producto = servicioRestaurante
                    .getProductoPorIdYRestaurante(dto.getIdProducto(), restauranteId)
                    .orElseThrow(() -> new RecursoNoEncontradoException("Producto", dto.getIdProducto()));

            if (dto.getId() == null) {
                DetallePedido nuevoDetalle = new DetallePedido();
                nuevoDetalle.setProducto(producto);
                nuevoDetalle.setCantidad(dto.getCantidad());
                nuevoDetalle.setSubtotal(dto.getCantidad() * producto.getPrecio());
                nuevoDetalle.setPedido(pedido);
                detallesActuales.add(nuevoDetalle);
            } else {
                DetallePedido detalleAActualizar = detallesActuales.stream()
                        .filter(d -> d.getId().equals(dto.getId()))
                        .findFirst()
                        .orElseThrow(() -> new RuntimeException("El detalle con ID " + dto.getId() + " no pertenece a este pedido"));

                detalleAActualizar.setCantidad(dto.getCantidad());
                detalleAActualizar.setSubtotal(dto.getCantidad() * producto.getPrecio());
            }
        }

        // 5. Descontar stock de la nueva configuración
        descontarStock(pedido.getDetalles());

        // 6. Recalcular total y guardar
        pedido.setPrecioFinal(servicioRestaurante.calcularPrecioFinal(detallesActuales));
        Pedido pedidoEditado = repositorioPedido.save(pedido);

        // 7. Notificar en tiempo real a la cocina de ESTE restaurante que el pedido fue editado
        messagingTemplate.convertAndSend(
                "/topic/restaurante/" + restauranteId + "/pedidos",
                pedidoEditado
        );

        return pedidoEditado;
    }

    @Override
    public void devolverStock(List<DetallePedido> detalles) {
        for (DetallePedido detalle : detalles) {
            List<ProductoIngrediente> productoIngredientes = detalle.getProducto().getIngredientes();
            int cantidadPlatos = detalle.getCantidad();

            for (ProductoIngrediente receta : productoIngredientes) {
                Ingrediente ingredienteBbdd = repositorioIngrediente.findById(receta.getIngrediente().getId())
                        .orElseThrow(() -> new RecursoNoEncontradoException("Ingrediente", receta.getIngrediente().getId()));

                long stockTotalADevolver = receta.getCantidad() * cantidadPlatos;
                ingredienteBbdd.setStockActual(ingredienteBbdd.getStockActual() + stockTotalADevolver);
                repositorioIngrediente.save(ingredienteBbdd);
            }
        }
    }

    @Override
    public void descontarStock(List<DetallePedido> detalles) {
        for (DetallePedido detalle : detalles) {
            List<ProductoIngrediente> productoIngredientes = detalle.getProducto().getIngredientes();
            int cantidadPlatos = detalle.getCantidad();

            for (ProductoIngrediente receta : productoIngredientes) {
                Ingrediente ingredienteBbdd = repositorioIngrediente.findById(receta.getIngrediente().getId())
                        .orElseThrow(() -> new RecursoNoEncontradoException("Ingrediente", receta.getIngrediente().getId()));

                long stockTotalADescontar = receta.getCantidad() * cantidadPlatos;

                if (ingredienteBbdd.getStockActual() < stockTotalADescontar) {
                    throw new StockInsuficienteException();
                }

                ingredienteBbdd.setStockActual(ingredienteBbdd.getStockActual() - stockTotalADescontar);
                repositorioIngrediente.save(ingredienteBbdd);
            }
        }
    }
}