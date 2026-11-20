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
    private RepositorioProducto repositorioProducto;
    @Autowired
    private RepositorioIngrediente repositorioIngrediente;
    @Autowired
    private ServicioRestauranteImpl servicioRestaurante;
    @Autowired
    private SimpMessagingTemplate messagingTemplate;


    public Optional<Pedido> getPedidoPorId(Long pedidoId) {
        return repositorioPedido.findById(pedidoId);
    }


    public Pedido entregarPedido(Long pedidoId) {
        Pedido pedido = getPedidoPorId(pedidoId).orElseThrow(
                () -> new RecursoNoEncontradoException("Pedido",pedidoId)
        );

        if (!pedido.getEstado().equals(EstadoPedido.EN_COCINA)) {
            System.out.println("HACER UNA EXCEPCION");
        }
        pedido.avanzarPaso();
        Pedido pedidoActualizado = repositorioPedido.save(pedido);
        messagingTemplate.convertAndSend("/topic/pedidos", pedidoActualizado);
        return pedidoActualizado;
    }

    @Transactional
    public Pedido editarPedidoCompleto(Long pedidoId, PedidoEditDTO editDTO) {

        // 1. Buscamos el pedido original
        Pedido pedido = repositorioPedido.findById(pedidoId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Pedido", pedidoId));

        // (Opcional pero recomendado) Devolver el stock de todos los detalles actuales
        // antes de borrarlos o cambiarlos, para luego recalcular y descontar el stock final.
         devolverStock(pedido.getDetalles());

        List<DetallePedido> detallesActuales = pedido.getDetalles();
        List<DetalleEditDTO> detallesNuevos = editDTO.getDetalles();

        // 2. ELIMINAR los que el usuario quitó en el frontend
        // Si un detalle actual NO está en la lista que mandó el front, lo removemos.
        detallesActuales.removeIf(detalleActual ->
                detallesNuevos.stream()
                        .filter(dto -> dto.getId() != null) // Solo miramos los que tienen ID
                        .noneMatch(dto -> dto.getId().equals(detalleActual.getId()))
        );

        // 3. ACTUALIZAR existentes o AGREGAR nuevos
        for (DetalleEditDTO dto : detallesNuevos) {

            Producto producto = servicioRestaurante.getProductoPorId(dto.getIdProducto())
                    .orElseThrow(() -> new RecursoNoEncontradoException("Producto", dto.getIdProducto()));

            if (dto.getId() == null) {
                // ESCENARIO A: ES NUEVO (id null)
                DetallePedido nuevoDetalle = new DetallePedido();
                nuevoDetalle.setProducto(producto);
                nuevoDetalle.setCantidad(dto.getCantidad());
                nuevoDetalle.setSubtotal(dto.getCantidad() * producto.getPrecio());
                nuevoDetalle.setPedido(pedido);

                detallesActuales.add(nuevoDetalle);
            } else {
                // ESCENARIO B: YA EXISTE (Actualizamos cantidad y subtotal)
                DetallePedido detalleAActualizar = detallesActuales.stream()
                        .filter(d -> d.getId().equals(dto.getId()))
                        .findFirst()
                        .orElseThrow(() -> new RuntimeException("El detalle con ID " + dto.getId() + " no pertenece a este pedido"));

                detalleAActualizar.setCantidad(dto.getCantidad());
                detalleAActualizar.setSubtotal(dto.getCantidad() * producto.getPrecio());
            }
        }

        // (Opcional) Descontar el stock de esta nueva configuración final
         descontarStock(pedido.getDetalles());

        // 4. Recalcular el total del pedido
        pedido.setPrecioFinal(servicioRestaurante.calcularPrecioFinal(detallesActuales));

        // 5. Guardar
        return repositorioPedido.save(pedido);
    }

    public void devolverStock(List<DetallePedido> detalles){
        for (DetallePedido detalle : detalles) {
            List<ProductoIngrediente> productoIngredientes = detalle.getProducto().getIngredientes();

            // ¿Cuántos platos de este tipo pidió? (Ej: 3 hamburguesas)
            int cantidadPlatos = detalle.getCantidad();

            for (ProductoIngrediente receta : productoIngredientes) {
                Ingrediente ingredienteBbdd = repositorioIngrediente.findById(receta.getIngrediente().getId())
                        .orElseThrow(() -> new RecursoNoEncontradoException("Ingrediente", receta.getIngrediente().getId()));

                // MULTIPLICAMOS la receta por la cantidad de platos
                int stockTotalADevolver = Math.toIntExact(receta.getCantidad() * cantidadPlatos);

                ingredienteBbdd.setStockActual(ingredienteBbdd.getStockActual() + stockTotalADevolver);
                repositorioIngrediente.save(ingredienteBbdd);
            }
        }
    }

    public void descontarStock(List<DetallePedido> detalles){
        for (DetallePedido detalle : detalles) {
            List<ProductoIngrediente> productoIngredientes = detalle.getProducto().getIngredientes();

            // ¿Cuántos platos de este tipo pidió?
            int cantidadPlatos = detalle.getCantidad();

            for (ProductoIngrediente receta : productoIngredientes) {
                Ingrediente ingredienteBbdd = repositorioIngrediente.findById(receta.getIngrediente().getId())
                        .orElseThrow(() -> new RecursoNoEncontradoException("Ingrediente", receta.getIngrediente().getId()));

                // MULTIPLICAMOS la receta por la cantidad de platos
                int stockTotalADescontar = Math.toIntExact(receta.getCantidad() * cantidadPlatos);

                // Podrías poner una validación aquí para que no quede en negativo si quieres
                if(ingredienteBbdd.getStockActual() < stockTotalADescontar) {
                    throw new StockInsuficienteException();
                }

                ingredienteBbdd.setStockActual(ingredienteBbdd.getStockActual() - stockTotalADescontar);
                repositorioIngrediente.save(ingredienteBbdd);
            }
        }
    }

}