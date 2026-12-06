package com.example.restaurante.entidades;

import com.example.restaurante.entidades.enums.RolNombre;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.Data;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.HashSet;
import java.util.Set;
import java.util.stream.Collectors;

@Entity
@Data
public class Usuario implements UserDetails {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String username;
    @JsonIgnore
    private String password;

    @ElementCollection(fetch = FetchType.EAGER) // EAGER es vital para que Spring cargue los roles al hacer login
    @CollectionTable(name = "usuario_roles", joinColumns = @JoinColumn(name = "usuario_id"))
    @Enumerated(EnumType.STRING)
    @Column(name = "rol")
    private Set<RolNombre> roles = new HashSet<>();


    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "restaurante_id", nullable = true)
    @JsonIgnore
    private Restaurante restaurante;


    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        // Recorremos tu Set de roles y los convertimos al formato de Spring
        return roles.stream()
                .map(rol -> new SimpleGrantedAuthority(rol.name())) // Usamos name() porque ya trae el "ROLE_"
                .collect(Collectors.toList());
    }
    // Estos 4 métodos los ponemos en 'true' para decirle a Spring que la cuenta está activa
    @Override
    public boolean isAccountNonExpired() { return true; }

    @Override
    public boolean isAccountNonLocked() { return true; }

    @Override
    public boolean isCredentialsNonExpired() { return true; }

    @Override
    public boolean isEnabled() { return true; }
}