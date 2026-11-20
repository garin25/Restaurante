package com.example.restaurante.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    @Override
    public void configureMessageBroker(MessageBrokerRegistry config) {
        // Habilitamos un canal público llamado "/topic"
        // Todo lo que el servidor envíe a "/topic/..." llegará a los clientes suscritos
        config.enableSimpleBroker("/topic");
        config.setApplicationDestinationPrefixes("/app");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        // Este es el punto de conexión inicial para React
        // Usamos setAllowedOriginPatterns para evitar problemas de CORS
        registry.addEndpoint("/ws-restaurante")
                .setAllowedOriginPatterns("*")
                .withSockJS(); // Soporte para navegadores más antiguos
    }
}
