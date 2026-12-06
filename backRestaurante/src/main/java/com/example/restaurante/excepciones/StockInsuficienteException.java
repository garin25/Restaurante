package com.example.restaurante.excepciones;

public class StockInsuficienteException extends RuntimeException {
    public StockInsuficienteException() {
        super("No hay suficiente en stock para cocinar el pedido.");
    }

    public StockInsuficienteException(String mensaje) {
        super(mensaje);
    }
}
