package com.example.restaurante.dominio;

import com.example.restaurante.entidades.DetallePedido;
import com.example.restaurante.entidades.Ingrediente;
import com.example.restaurante.entidades.ProductoIngrediente;
import com.example.restaurante.excepciones.RecursoNoEncontradoException;
import com.example.restaurante.excepciones.StockInsuficienteException;
import com.example.restaurante.infraestructura.RepositorioIngrediente;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@Transactional
public class ServicioStockImpl implements ServicioStock {

    private final RepositorioIngrediente repositorioIngrediente;

    public ServicioStockImpl(RepositorioIngrediente repositorioIngrediente) {
        this.repositorioIngrediente = repositorioIngrediente;
    }

    @Override
    @Transactional(readOnly = true)
    public boolean hayStockPara(List<ProductoIngrediente> ingredientes, int cantidadPlatos, Long restauranteId) {
        if (ingredientes == null || ingredientes.isEmpty() || cantidadPlatos <= 0) {
            return true;
        }
        Map<Long, Long> requeridos = new TreeMap<>();
        for (ProductoIngrediente item : ingredientes) {
            if (item == null || item.getCantidad() < 0) {
                return false;
            }
            Ingrediente ingrediente = item.getIngrediente();
            if (ingrediente == null || ingrediente.getId() == null) {
                return false;
            }
            long totalItem = item.getCantidad() * (long) cantidadPlatos;
            requeridos.merge(ingrediente.getId(), totalItem, Long::sum);
        }

        List<Ingrediente> ingredientesDelRestaurante = repositorioIngrediente
                .findByIdInAndRestauranteId(new ArrayList<>(requeridos.keySet()), restauranteId);
        Map<Long, Ingrediente> ingredientesPorId = ingredientesDelRestaurante.stream()
                .collect(Collectors.toMap(Ingrediente::getId, Function.identity()));

        for (Map.Entry<Long, Long> requerido : requeridos.entrySet()) {
            Ingrediente ingrediente = ingredientesPorId.get(requerido.getKey());
            if (ingrediente == null || ingrediente.getStockActual() < requerido.getValue()) {
                return false;
            }
        }
        return true;
    }

    @Override
    public void descontarStock(List<DetallePedido> detalles, Long restauranteId) {
        Map<Long, Long> consumoPorIngrediente = calcularConsumoPorIngrediente(detalles);
        for (Map.Entry<Long, Long> entry : consumoPorIngrediente.entrySet()) {
            Long ingredienteId = entry.getKey();
            long requerido = entry.getValue();

            Ingrediente ingrediente = obtenerIngredienteBloqueado(ingredienteId, restauranteId);
            if (ingrediente.getStockActual() < requerido) {
                throw new StockInsuficienteException(
                        String.format("Stock insuficiente para '%s' (disponible: %d, requerido: %d).",
                                ingrediente.getNombre(), ingrediente.getStockActual(), requerido)
                );
            }

            ingrediente.setStockActual(ingrediente.getStockActual() - requerido);
            repositorioIngrediente.save(ingrediente);
        }
    }

    @Override
    public void devolverStock(List<DetallePedido> detalles, Long restauranteId) {
        Map<Long, Long> consumoPorIngrediente = calcularConsumoPorIngrediente(detalles);
        for (Map.Entry<Long, Long> entry : consumoPorIngrediente.entrySet()) {
            Long ingredienteId = entry.getKey();
            long aDevolver = entry.getValue();

            Ingrediente ingrediente = obtenerIngredienteBloqueado(ingredienteId, restauranteId);
            ingrediente.setStockActual(ingrediente.getStockActual() + aDevolver);
            repositorioIngrediente.save(ingrediente);
        }
    }

    private Ingrediente obtenerIngredienteBloqueado(Long ingredienteId, Long restauranteId) {
        return repositorioIngrediente.findByIdAndRestauranteIdWithLock(ingredienteId, restauranteId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Ingrediente", ingredienteId));
    }

    /**
     * Agrupa los consumos por ingredienteId en un TreeMap ordenado para validar el total
     * acumulado del pedido y adquirir los locks en orden determinista (evita deadlocks).
     */
    private Map<Long, Long> calcularConsumoPorIngrediente(List<DetallePedido> detalles) {
        Map<Long, Long> consumoPorIngrediente = new TreeMap<>();
        if (detalles == null || detalles.isEmpty()) {
            return consumoPorIngrediente;
        }

        for (DetallePedido detalle : detalles) {
            if (detalle == null || detalle.getProducto() == null || detalle.getCantidad() == null || detalle.getCantidad() <= 0) {
                continue;
            }
            List<ProductoIngrediente> receta = detalle.getProducto().getIngredientes();
            if (receta == null) {
                continue;
            }
            long cantidadPlatos = detalle.getCantidad();
            for (ProductoIngrediente item : receta) {
                if (item.getIngrediente() == null || item.getIngrediente().getId() == null) {
                    continue;
                }
                long cantidadIngrediente = item.getCantidad() * cantidadPlatos;
                if (cantidadIngrediente > 0) {
                    consumoPorIngrediente.merge(item.getIngrediente().getId(), cantidadIngrediente, Long::sum);
                }
            }
        }
        return consumoPorIngrediente;
    }
}
