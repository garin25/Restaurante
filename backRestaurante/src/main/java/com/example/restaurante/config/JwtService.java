package com.example.restaurante.config;
import com.example.restaurante.entidades.Usuario;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.util.Date;
import java.util.HashMap;
import java.util.Map;
import java.util.function.Function;

@Service
public class JwtService {


    @Value("${jwt.secret.key}")
    private String SECRET_KEY;
    // 1. FABRICAR EL TOKEN
    public String getToken(UserDetails userDetails) {
        Map<String, Object> extraClaims = new HashMap<>();
        if (userDetails instanceof Usuario usuario && usuario.getRestaurante() != null) {
            extraClaims.put("restauranteId", usuario.getRestaurante().getId());
        }
        return getToken(extraClaims, userDetails);
    }

    // 2. EXTRAER RESTAURANTE ID DEL TOKEN
    public Long getRestauranteIdFromToken(String token) {
        return getClaim(token, claims -> claims.get("restauranteId", Long.class));
    }

    private String getToken(Map<String, Object> extraClaims, UserDetails usuario) {
        return Jwts.builder()
                .claims(extraClaims) // Por si quieres guardar datos extra en el token (ej: el ID del usuario)
                .subject(usuario.getUsername()) // El "dueño" del token
                .issuedAt(new Date(System.currentTimeMillis())) // Fecha de creación
                .expiration(new Date(System.currentTimeMillis() + 1000 * 60 * 60 * 24)) // Expira en 24 horas
                .signWith(getKey()) // Lo firmamos con nuestra llave secreta
                .compact();
    }



    // 2. LEER EL TOKEN (Obtener el usuario)
    public String getUsernameFromToken(String token) {
        return getClaim(token, Claims::getSubject);
    }

    // 3. VALIDAR EL TOKEN
    public boolean isTokenValid(String token, UserDetails userDetails) {
        final String username = getUsernameFromToken(token);
        // Es válido si el usuario coincide y si no está vencido
        return (username.equals(userDetails.getUsername()) && !isTokenExpired(token));
    }

    // --- MÉTODOS INTERNOS DE AYUDA ---

    private Date getExpiration(String token) {
        return getClaim(token, Claims::getExpiration);
    }

    private boolean isTokenExpired(String token) {
        return getExpiration(token).before(new Date());
    }

    private <T> T getClaim(String token, Function<Claims, T> claimsResolver) {
        final Claims claims = getAllClaims(token);
        return claimsResolver.apply(claims);
    }

    private Claims getAllClaims(String token) {
        return Jwts.parser()
                .verifyWith(getKey()) // Verificamos que la firma sea nuestra
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    private SecretKey getKey() {
        byte[] keyBytes = Decoders.BASE64.decode(SECRET_KEY);
        return Keys.hmacShaKeyFor(keyBytes);
    }
}