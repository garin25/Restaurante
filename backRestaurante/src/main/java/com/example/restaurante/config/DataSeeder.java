package com.example.restaurante.config;

import com.example.restaurante.entidades.Categoria;
import com.example.restaurante.entidades.DetallePedido;
import com.example.restaurante.entidades.Ingrediente;
import com.example.restaurante.entidades.Pedido;
import com.example.restaurante.entidades.Producto;
import com.example.restaurante.entidades.ProductoIngrediente;
import com.example.restaurante.entidades.Restaurante;
import com.example.restaurante.entidades.Usuario;
import com.example.restaurante.entidades.enums.RolNombre;
import com.example.restaurante.entidades.enums.TipoIngrediente;
import com.example.restaurante.entidades.estado.EstadoPedido;
import com.example.restaurante.infraestructura.RepositorioCategoria;
import com.example.restaurante.infraestructura.RepositorioIngrediente;
import com.example.restaurante.infraestructura.RepositorioPedido;
import com.example.restaurante.infraestructura.RepositorioProducto;
import com.example.restaurante.infraestructura.RepositorioRestaurante;
import com.example.restaurante.infraestructura.RepositorioUsuario;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.boot.CommandLineRunner;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Configuration
public class DataSeeder {

    private final RepositorioRestaurante restauranteRepository;
    private final RepositorioUsuario usuarioRepository;
    private final RepositorioCategoria categoriaRepository;
    private final RepositorioIngrediente ingredienteRepository;
    private final RepositorioProducto productoRepository;
    private final RepositorioPedido pedidoRepository;
    private final PasswordEncoder passwordEncoder;
    private final TransactionTemplate transactionTemplate;

    public DataSeeder(
            RepositorioRestaurante restauranteRepository,
            RepositorioUsuario usuarioRepository,
            RepositorioCategoria categoriaRepository,
            RepositorioIngrediente ingredienteRepository,
            RepositorioProducto productoRepository,
            RepositorioPedido pedidoRepository,
            PasswordEncoder passwordEncoder,
            TransactionTemplate transactionTemplate) {
        this.restauranteRepository = restauranteRepository;
        this.usuarioRepository = usuarioRepository;
        this.categoriaRepository = categoriaRepository;
        this.ingredienteRepository = ingredienteRepository;
        this.productoRepository = productoRepository;
        this.pedidoRepository = pedidoRepository;
        this.passwordEncoder = passwordEncoder;
        this.transactionTemplate = transactionTemplate;
    }

    @Bean
    public CommandLineRunner seedDemoData() {
        return args -> transactionTemplate.executeWithoutResult(status -> {
            if (restauranteRepository.count() == 0) {
                cargarDatosDemo();
            }
        });
    }

    private void cargarDatosDemo() {
        Restaurante restaurante = new Restaurante();
        restaurante.setNombre("Bistró Puerto");
        restaurante.setSlug("bistro-puerto");
        restaurante = restauranteRepository.saveAndFlush(restaurante);

        Usuario admin = crearUsuario("admin@demo.com", RolNombre.ROLE_ADMIN, restaurante);
        Usuario cocina = crearUsuario("cocina@demo.com", RolNombre.ROLE_COCINERO, restaurante);
        Usuario camarero = crearUsuario("camarero@demo.com", RolNombre.ROLE_CAMARERO, restaurante);
        usuarioRepository.saveAll(List.of(admin, cocina, camarero));

        Categoria entradas = crearCategoria("Entrantes", "Para comenzar", 1, restaurante);
        Categoria principales = crearCategoria("Principales", "Platos de la casa", 2, restaurante);
        Categoria bebidas = crearCategoria("Bebidas", "Bebidas y refrescos", 3, restaurante);
        categoriaRepository.saveAll(List.of(entradas, principales, bebidas));

        Map<String, Ingrediente> ingredientes = crearIngredientes(restaurante);
        List<Producto> productos = crearProductos(restaurante, entradas, principales, bebidas, ingredientes);
        productos = productoRepository.saveAll(productos);

        LocalDateTime ahora = LocalDateTime.now();
        List<Pedido> pedidos = new ArrayList<>();
        for (int i = 0; i < 14; i++) {
            List<Producto> seleccion = List.of(
                    productos.get(i % productos.size()),
                    productos.get((i + 2) % productos.size())
            );
            pedidos.add(crearPedido(
                    camarero,
                    restaurante,
                    EstadoPedido.LISTO,
                    i % 6 + 1,
                    "demo-mesa-" + (i % 6 + 1) + "-hist-" + i,
                    seleccion,
                    i
            ));
        }
        pedidos.add(crearPedido(
                camarero, restaurante, EstadoPedido.PENDIENTE, 5,
                "demo-mesa-5-activo-1",
                List.of(productos.get(1), productos.get(4)), 14
        ));
        pedidos.add(crearPedido(
                camarero, restaurante, EstadoPedido.EN_COCINA, 6,
                "demo-mesa-6-activo-2",
                List.of(productos.get(2), productos.get(5)), 15
        ));

        pedidoRepository.saveAll(pedidos);
        pedidoRepository.flush();
        for (int i = 0; i < 14; i++) {
            pedidos.get(i).setFecha(ahora.minusDays(i % 7).minusSeconds(i * 30L));
        }
        pedidoRepository.flush();
    }

    private Usuario crearUsuario(String username, RolNombre rol, Restaurante restaurante) {
        Usuario usuario = new Usuario();
        usuario.setUsername(username);
        usuario.setPassword(passwordEncoder.encode("demo1234"));
        usuario.setRoles(Set.of(rol));
        usuario.setRestaurante(restaurante);
        return usuario;
    }

    private Categoria crearCategoria(String nombre, String descripcion, int orden, Restaurante restaurante) {
        Categoria categoria = new Categoria();
        categoria.setNombre(nombre);
        categoria.setDescripcion(descripcion);
        categoria.setOrden(orden);
        categoria.setRestaurante(restaurante);
        return categoria;
    }

    private Map<String, Ingrediente> crearIngredientes(Restaurante restaurante) {
        List<Ingrediente> ingredientes = List.of(
                crearIngrediente("Pan", TipoIngrediente.PANIFICADO, 120, restaurante),
                crearIngrediente("Tomate", TipoIngrediente.VERDURA, 100, restaurante),
                crearIngrediente("Queso", TipoIngrediente.LACTEO, 80, restaurante),
                crearIngrediente("Carne", TipoIngrediente.CARNE, 90, restaurante),
                crearIngrediente("Masa", TipoIngrediente.PANIFICADO, 100, restaurante),
                crearIngrediente("Merluza", TipoIngrediente.ANIMAL, 60, restaurante),
                crearIngrediente("Papas", TipoIngrediente.VERDURA, 100, restaurante),
                crearIngrediente("Bife", TipoIngrediente.CARNE, 70, restaurante),
                crearIngrediente("Leche", TipoIngrediente.LACTEO, 70, restaurante),
                crearIngrediente("Huevo", TipoIngrediente.ANIMAL, 80, restaurante),
                crearIngrediente("Limón", TipoIngrediente.FRUTA, 100, restaurante),
                crearIngrediente("Azúcar", TipoIngrediente.GRANO, 100, restaurante)
        );
        return ingredienteRepository.saveAll(ingredientes).stream()
                .collect(Collectors.toMap(Ingrediente::getNombre, Function.identity()));
    }

    private Ingrediente crearIngrediente(
            String nombre, TipoIngrediente tipo, long stock, Restaurante restaurante) {
        Ingrediente ingrediente = new Ingrediente();
        ingrediente.setNombre(nombre);
        ingrediente.setTipo(tipo);
        ingrediente.setStockMinimo(10);
        ingrediente.setStockActual(stock);
        ingrediente.setRestaurante(restaurante);
        return ingrediente;
    }

    private List<Producto> crearProductos(
            Restaurante restaurante,
            Categoria entradas,
            Categoria principales,
            Categoria bebidas,
            Map<String, Ingrediente> ingredientes) {
        return List.of(
                crearProducto("Bruschetta de tomate", "Pan tostado con tomate y queso",
                        8.50, 8, entradas, restaurante, ingredientes, "Pan", "Tomate", "Queso"),
                crearProducto("Empanadas criollas", "Empanadas de carne al horno",
                        12.00, 15, entradas, restaurante, ingredientes, "Carne", "Masa"),
                crearProducto("Merluza con papas", "Merluza acompañada de papas",
                        24.50, 25, principales, restaurante, ingredientes, "Merluza", "Papas"),
                crearProducto("Bife de la casa", "Bife a la plancha con papas",
                        29.00, 25, principales, restaurante, ingredientes, "Bife", "Papas"),
                crearProducto("Flan casero", "Flan de huevo con leche",
                        9.00, 12, principales, restaurante, ingredientes, "Leche", "Huevo", "Azúcar"),
                crearProducto("Limonada", "Limonada fresca de la casa",
                        6.50, 5, bebidas, restaurante, ingredientes, "Limón", "Azúcar")
        );
    }

    private Producto crearProducto(
            String nombre,
            String descripcion,
            double precio,
            double tiempoDeCoccion,
            Categoria categoria,
            Restaurante restaurante,
            Map<String, Ingrediente> ingredientes,
            String... nombresIngredientes) {
        Producto producto = new Producto();
        producto.setNombre(nombre);
        producto.setDescripcion(descripcion);
        producto.setPrecio(precio);
        producto.setTiempoDeCoccion(tiempoDeCoccion);
        producto.setCategoria(categoria);
        producto.setRestaurante(restaurante);
        List<ProductoIngrediente> relaciones = new ArrayList<>();
        for (String nombreIngrediente : nombresIngredientes) {
            ProductoIngrediente relacion = new ProductoIngrediente();
            relacion.setIngrediente(ingredientes.get(nombreIngrediente));
            relacion.setCantidad(1);
            relaciones.add(relacion);
        }
        producto.setIngredientes(relaciones);
        return producto;
    }

    private Pedido crearPedido(
            Usuario usuario,
            Restaurante restaurante,
            EstadoPedido estado,
            int numeroMesa,
            String sesionMesaId,
            List<Producto> productos,
            int indice) {
        Pedido pedido = new Pedido();
        pedido.setEstado(estado);
        pedido.setUsuario(usuario);
        pedido.setRestaurante(restaurante);
        pedido.setNumeroMesa(numeroMesa);
        pedido.setSesionMesaId(sesionMesaId);

        double total = 0;
        for (Producto producto : productos) {
            byte cantidad = (byte) (1 + (indice % 2));
            DetallePedido detalle = new DetallePedido();
            detalle.setProducto(producto);
            detalle.setCantidad(cantidad);
            detalle.setSubtotal(producto.getPrecio() * cantidad);
            pedido.addDetalle(detalle);
            total += detalle.getSubtotal();
        }
        pedido.setPrecioFinal(total);
        return pedido;
    }
}
