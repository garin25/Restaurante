package com.example.restaurante.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record PedidoPublicoRequest(
        @NotNull(message = "El número de mesa es obligatorio")
        @Min(value = 1, message = "El número de mesa debe ser mayor a 0")
        Integer numeroMesa,

        @NotBlank(message = "El identificador de sesión de mesa es obligatorio")
        String sesionMesaId,

        @NotEmpty(message = "El pedido debe tener al menos un ítem")
        List<@Valid ItemPedidoPublicoRequest> items
) {
    public record ItemPedidoPublicoRequest(
            @NotNull(message = "El productoId es obligatorio")
            Long productoId,

            @NotNull(message = "La cantidad es obligatoria")
            @Min(value = 1, message = "La cantidad mínima es 1")
            Byte cantidad,

            String observaciones
    ) {}
}
