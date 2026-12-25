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
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.support.TransactionTemplate;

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

        Categoria entradas = crearCategoria("Entrantes", "Para arrancar y picar", 1, restaurante);
        Categoria principales = crearCategoria("Principales", "Platos clásicos argentinos", 2, restaurante);
        Categoria postres = crearCategoria("Postres", "Para cerrar la comida", 3, restaurante);
        Categoria bebidas = crearCategoria("Bebidas", "Sin alcohol, cervezas y vinos", 4, restaurante);
        categoriaRepository.saveAll(List.of(entradas, principales, postres, bebidas));

        Map<String, Ingrediente> ing = crearIngredientes(restaurante);
        List<Producto> productos = crearProductos(restaurante, entradas, principales, postres, bebidas, ing);
        productos = productoRepository.saveAll(productos);

        LocalDateTime ahora = LocalDateTime.now();
        List<Pedido> pedidos = new ArrayList<>();
        for (int i = 0; i < 14; i++) {
            List<Producto> seleccion = List.of(
                    productos.get(i % productos.size()),
                    productos.get((i + 3) % productos.size())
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
                List.of(productos.get(0), productos.get(4)), 14
        ));
        pedidos.add(crearPedido(
                camarero, restaurante, EstadoPedido.EN_COCINA, 6,
                "demo-mesa-6-activo-2",
                List.of(productos.get(5), productos.get(12)), 15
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
                // Carnes y pescados (g)
                crearIngrediente("Carne picada (g)", TipoIngrediente.CARNE, 5000, 1000, restaurante),
                crearIngrediente("Nalga para milanesa (g)", TipoIngrediente.CARNE, 6000, 1500, restaurante),
                crearIngrediente("Bife de chorizo (g)", TipoIngrediente.CARNE, 8000, 2000, restaurante),
                crearIngrediente("Carne para hamburguesa (g)", TipoIngrediente.CARNE, 5000, 1000, restaurante),
                crearIngrediente("Bondiola de cerdo (g)", TipoIngrediente.CARNE, 5000, 1000, restaurante),
                crearIngrediente("Jamón cocido (g)", TipoIngrediente.CARNE, 3000, 500, restaurante),
                crearIngrediente("Anillos de calamar (g)", TipoIngrediente.ANIMAL, 4000, 800, restaurante),

                // Panificados y pastas (u / g)
                crearIngrediente("Tapas de empanada (u)", TipoIngrediente.PANIFICADO, 200, 40, restaurante),
                crearIngrediente("Pan de hamburguesa (u)", TipoIngrediente.PANIFICADO, 80, 15, restaurante),
                crearIngrediente("Pan rallado (g)", TipoIngrediente.PANIFICADO, 4000, 800, restaurante),
                crearIngrediente("Harina 0000 (g)", TipoIngrediente.GRANO, 4000, 800, restaurante),
                crearIngrediente("Tallarines (g)", TipoIngrediente.GRANO, 5000, 1000, restaurante),
                crearIngrediente("Sorrentinos de jamón y queso (g)", TipoIngrediente.GRANO, 4000, 800, restaurante),
                crearIngrediente("Galletitas de chocolate (g)", TipoIngrediente.PANIFICADO, 3000, 500, restaurante),

                // Lácteos y huevos (g / ml / u)
                crearIngrediente("Muzzarella (g)", TipoIngrediente.LACTEO, 5000, 1000, restaurante),
                crearIngrediente("Queso provolone (g)", TipoIngrediente.LACTEO, 3000, 600, restaurante),
                crearIngrediente("Queso cheddar (g)", TipoIngrediente.LACTEO, 2500, 500, restaurante),
                crearIngrediente("Queso crema (g)", TipoIngrediente.LACTEO, 2500, 500, restaurante),
                crearIngrediente("Dulce de leche (g)", TipoIngrediente.LACTEO, 3000, 600, restaurante),
                crearIngrediente("Leche (ml)", TipoIngrediente.LACTEO, 10000, 2000, restaurante),
                crearIngrediente("Crema de leche (ml)", TipoIngrediente.LACTEO, 4000, 800, restaurante),
                crearIngrediente("Huevo (u)", TipoIngrediente.ANIMAL, 180, 30, restaurante),

                // Verduras, salsas y despensa (g / ml)
                crearIngrediente("Papa (g)", TipoIngrediente.VERDURA, 15000, 3000, restaurante),
                crearIngrediente("Cebolla (g)", TipoIngrediente.VERDURA, 4000, 800, restaurante),
                crearIngrediente("Cebolla de verdeo (g)", TipoIngrediente.VERDURA, 1500, 300, restaurante),
                crearIngrediente("Tomate (g)", TipoIngrediente.VERDURA, 4000, 800, restaurante),
                crearIngrediente("Lechuga (g)", TipoIngrediente.VERDURA, 3000, 500, restaurante),
                crearIngrediente("Limón (g)", TipoIngrediente.FRUTA, 2500, 500, restaurante),
                crearIngrediente("Puré de tomate 520ml (ml)", TipoIngrediente.VERDURA, 10400, 2080, restaurante),
                crearIngrediente("Aceite (ml)", TipoIngrediente.GRANO, 10000, 2000, restaurante),
                crearIngrediente("Azúcar (g)", TipoIngrediente.GRANO, 4000, 800, restaurante),
                crearIngrediente("Sal (g)", TipoIngrediente.GRANO, 2000, 300, restaurante),
                crearIngrediente("Orégano (g)", TipoIngrediente.VERDURA, 500, 100, restaurante),

                // Bebidas (u)
                crearIngrediente("Coca-Cola 1.5L (u)", TipoIngrediente.GRANO, 60, 12, restaurante),
                crearIngrediente("Coca-Cola 500ml (u)", TipoIngrediente.GRANO, 80, 15, restaurante),
                crearIngrediente("Sprite 1.5L (u)", TipoIngrediente.GRANO, 48, 10, restaurante),
                crearIngrediente("Agua mineral 500ml (u)", TipoIngrediente.GRANO, 100, 20, restaurante),
                crearIngrediente("Cerveza Quilmes 1L (u)", TipoIngrediente.GRANO, 48, 10, restaurante),
                crearIngrediente("Cerveza IPA 500ml (u)", TipoIngrediente.GRANO, 60, 12, restaurante),
                crearIngrediente("Vino Malbec 750ml (u)", TipoIngrediente.GRANO, 36, 6, restaurante)
        );
        return ingredienteRepository.saveAll(ingredientes).stream()
                .collect(Collectors.toMap(Ingrediente::getNombre, Function.identity()));
    }

    private Ingrediente crearIngrediente(
            String nombre, TipoIngrediente tipo, long stockActual, long stockMinimo, Restaurante restaurante) {
        Ingrediente ingrediente = new Ingrediente();
        ingrediente.setNombre(nombre);
        ingrediente.setTipo(tipo);
        ingrediente.setStockMinimo(stockMinimo);
        ingrediente.setStockActual(stockActual);
        ingrediente.setRestaurante(restaurante);
        return ingrediente;
    }

    private List<Producto> crearProductos(
            Restaurante restaurante,
            Categoria entradas,
            Categoria principales,
            Categoria postres,
            Categoria bebidas,
            Map<String, Ingrediente> ing) {
        return List.of(
                // Entrantes
                crearProducto("Empanadas criollas (x3)", "Tres empanadas de carne cortada a cuchillo al horno",
                        4500, 12, entradas, restaurante, ing,
                        item("Tapas de empanada (u)", 3),
                        item("Carne picada (g)", 150),
                        item("Cebolla (g)", 60),
                        item("Sal (g)", 3)),
                crearProducto("Provoleta a la parrilla", "Provolone grillado con orégano y aceite",
                        6800, 10, entradas, restaurante, ing,
                        item("Queso provolone (g)", 200),
                        item("Orégano (g)", 5),
                        item("Aceite (ml)", 10)),
                crearProducto("Rabas con limón", "Porción de anillos de calamar fritos con limón",
                        12500, 15, entradas, restaurante, ing,
                        item("Anillos de calamar (g)", 250),
                        item("Harina 0000 (g)", 80),
                        item("Aceite (ml)", 100),
                        item("Limón (g)", 60),
                        item("Sal (g)", 5)),
                crearProducto("Papas con cheddar y verdeo", "Porción abundante de papas fritas con cheddar fundido",
                        7900, 12, entradas, restaurante, ing,
                        item("Papa (g)", 350),
                        item("Queso cheddar (g)", 80),
                        item("Cebolla de verdeo (g)", 20),
                        item("Aceite (ml)", 80),
                        item("Sal (g)", 5)),

                // Principales
                crearProducto("Milanesa napolitana con fritas", "Milanesa de nalga con salsa, muzzarella, jamón y papas",
                        14500, 20, principales, restaurante, ing,
                        item("Nalga para milanesa (g)", 220),
                        item("Pan rallado (g)", 70),
                        item("Huevo (u)", 1),
                        item("Puré de tomate 520ml (ml)", 100),
                        item("Muzzarella (g)", 100),
                        item("Jamón cocido (g)", 50),
                        item("Papa (g)", 250),
                        item("Aceite (ml)", 80),
                        item("Orégano (g)", 3),
                        item("Sal (g)", 5)),
                crearProducto("Bife de chorizo con fritas", "Corte clásico a la plancha con guarnición de papas",
                        19800, 22, principales, restaurante, ing,
                        item("Bife de chorizo (g)", 350),
                        item("Papa (g)", 250),
                        item("Aceite (ml)", 60),
                        item("Sal (g)", 5)),
                crearProducto("Hamburguesa completa con fritas", "Medallón casero, cheddar, lechuga, tomate, huevo y fritas",
                        11500, 15, principales, restaurante, ing,
                        item("Pan de hamburguesa (u)", 1),
                        item("Carne para hamburguesa (g)", 180),
                        item("Queso cheddar (g)", 40),
                        item("Huevo (u)", 1),
                        item("Lechuga (g)", 30),
                        item("Tomate (g)", 40),
                        item("Papa (g)", 200),
                        item("Sal (g)", 4)),
                crearProducto("Bondiola braseada con puré", "Bondiola tierna acompañada de puré de papas cremoso",
                        16200, 25, principales, restaurante, ing,
                        item("Bondiola de cerdo (g)", 280),
                        item("Papa (g)", 250),
                        item("Leche (ml)", 60),
                        item("Sal (g)", 5)),
                crearProducto("Tallarines con tuco", "Pasta fresca con salsa de tomate casera",
                        9800, 15, principales, restaurante, ing,
                        item("Tallarines (g)", 200),
                        item("Puré de tomate 520ml (ml)", 180),
                        item("Cebolla (g)", 40),
                        item("Carne picada (g)", 80),
                        item("Orégano (g)", 3),
                        item("Sal (g)", 4)),
                crearProducto("Sorrentinos con fileto", "Sorrentinos de jamón y queso con salsa fileto",
                        12800, 15, principales, restaurante, ing,
                        item("Sorrentinos de jamón y queso (g)", 250),
                        item("Puré de tomate 520ml (ml)", 150),
                        item("Orégano (g)", 3),
                        item("Sal (g)", 4)),

                // Postres
                crearProducto("Flan casero mixto", "Flan de huevo con dulce de leche y crema",
                        5200, 5, postres, restaurante, ing,
                        item("Huevo (u)", 1),
                        item("Leche (ml)", 120),
                        item("Azúcar (g)", 30),
                        item("Dulce de leche (g)", 40),
                        item("Crema de leche (ml)", 30)),
                crearProducto("Chocotorta", "Porción clásica de chocotorta con dulce de leche y queso crema",
                        5800, 5, postres, restaurante, ing,
                        item("Galletitas de chocolate (g)", 80),
                        item("Dulce de leche (g)", 60),
                        item("Queso crema (g)", 60),
                        item("Leche (ml)", 20)),

                // Bebidas
                crearProducto("Coca-Cola 1.5L", "Botella línea Coca-Cola 1.5 litros",
                        4500, 1, bebidas, restaurante, ing,
                        item("Coca-Cola 1.5L (u)", 1)),
                crearProducto("Coca-Cola 500ml", "Botella individual Coca-Cola 500ml",
                        2500, 1, bebidas, restaurante, ing,
                        item("Coca-Cola 500ml (u)", 1)),
                crearProducto("Sprite 1.5L", "Botella Sprite 1.5 litros",
                        4200, 1, bebidas, restaurante, ing,
                        item("Sprite 1.5L (u)", 1)),
                crearProducto("Agua mineral 500ml", "Botella de agua mineral sin gas 500ml",
                        2000, 1, bebidas, restaurante, ing,
                        item("Agua mineral 500ml (u)", 1)),
                crearProducto("Cerveza Quilmes 1L", "Botella de cerveza rubia Quilmes 1 litro",
                        5500, 1, bebidas, restaurante, ing,
                        item("Cerveza Quilmes 1L (u)", 1)),
                crearProducto("Cerveza IPA 500ml", "Lata/botella de cerveza IPA 500ml",
                        4800, 1, bebidas, restaurante, ing,
                        item("Cerveza IPA 500ml (u)", 1)),
                crearProducto("Vino Malbec 750ml", "Botella de vino tinto Malbec 750ml",
                        11500, 1, bebidas, restaurante, ing,
                        item("Vino Malbec 750ml (u)", 1))
        );
    }

    private record IngredienteReceta(String nombre, long cantidad) {}

    private IngredienteReceta item(String nombre, long cantidad) {
        return new IngredienteReceta(nombre, cantidad);
    }

    private Producto crearProducto(
            String nombre,
            String descripcion,
            double precio,
            double tiempoDeCoccion,
            Categoria categoria,
            Restaurante restaurante,
            Map<String, Ingrediente> ingredientes,
            IngredienteReceta... receta) {
        Producto producto = new Producto();
        producto.setNombre(nombre);
        producto.setDescripcion(descripcion);
        producto.setPrecio(precio);
        producto.setTiempoDeCoccion(tiempoDeCoccion);
        producto.setCategoria(categoria);
        producto.setRestaurante(restaurante);
        List<ProductoIngrediente> relaciones = new ArrayList<>();
        for (IngredienteReceta r : receta) {
            ProductoIngrediente relacion = new ProductoIngrediente();
            relacion.setIngrediente(ingredientes.get(r.nombre()));
            relacion.setCantidad(r.cantidad());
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