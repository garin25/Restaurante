package com.example.restaurante.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record PushSubscribeRequest(
        @NotBlank @Size(max = 4096) String endpoint,
        @NotNull @Valid Keys keys) {

    public record Keys(
            @NotBlank @Size(max = 1024) String p256dh,
            @NotBlank @Size(max = 1024) String auth) {
    }
}
