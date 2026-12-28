package com.example.restaurante.presentacion;

import com.example.restaurante.config.JwtService;
import com.example.restaurante.config.SecurityConfig;
import com.example.restaurante.dominio.MercadoPagoService;
import com.example.restaurante.dominio.ServicioLoginImpl;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(
        controllers = MercadoPagoController.class,
        properties = "mercadopago.frontend-url=http://localhost:5173"
)
@Import(SecurityConfig.class)
class MercadoPagoPaymentSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private MercadoPagoService mercadoPagoService;
    @MockitoBean
    private ServicioLoginImpl servicioLogin;
    @MockitoBean
    private JwtService jwtService;
    @MockitoBean
    private UserDetailsService userDetailsService;

    @Test
    void crearPreferenciaDePedidoEsPublicoSinJwt() throws Exception {
        when(mercadoPagoService.crearPreferencia(18L))
                .thenReturn("https://checkout.mercadopago.example/preference");

        mockMvc.perform(post("/api/rest/pedidos/18/pagar"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.initPoint")
                        .value("https://checkout.mercadopago.example/preference"));
    }
}
