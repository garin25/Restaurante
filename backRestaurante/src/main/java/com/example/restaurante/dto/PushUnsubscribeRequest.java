package com.example.restaurante.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PushUnsubscribeRequest(
        @NotBlank @Size(max = 4096) String endpoint) {
}
