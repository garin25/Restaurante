package com.example.restaurante.excepciones;

public class RecursoNoEncontradoException extends RuntimeException {
    public RecursoNoEncontradoException(String nombreEntidad, Long id) {
        super(String.format("El recurso %s con ID %d no existe en nuestra base de datos.", nombreEntidad, id));
    }
}