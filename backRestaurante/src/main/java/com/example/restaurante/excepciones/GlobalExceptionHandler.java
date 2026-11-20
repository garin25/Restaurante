package com.example.restaurante.excepciones;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import java.util.HashMap;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    // Le decimos: "Atrapa todas las RecursoNoEncontradoException que ocurran en el proyecto"
    @ExceptionHandler(RecursoNoEncontradoException.class)
    public ResponseEntity<Map<String, String>> manejarRecursoNoEncontrado(RecursoNoEncontradoException ex) {

        // Armamos un JSON personalizado para tu frontend
        Map<String, String> respuesta = new HashMap<>();
        respuesta.put("error", "No Encontrado");
        respuesta.put("mensaje", ex.getMessage());

        // Devolvemos el JSON con el código 404 explícitamente
        return new ResponseEntity<>(respuesta, HttpStatus.NOT_FOUND);
    }

    // EXTRA: Puedes agregar otro manejador para las reglas de negocio (ej. 400 Bad Request)
    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<Map<String, String>> manejarReglaDeNegocio(IllegalStateException ex) {
        Map<String, String> respuesta = new HashMap<>();
        respuesta.put("error", "Operación no permitida");
        respuesta.put("mensaje", ex.getMessage());
        return new ResponseEntity<>(respuesta, HttpStatus.BAD_REQUEST);
    }
}