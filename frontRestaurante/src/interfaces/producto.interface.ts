export interface Producto {
    id: number;
    nombre: string;
    imagenUrl: string;
    descripcion: string;
    ingredientes: string[]; // necesito solo mostrar el nombres, habria que ver como navego desde el json
    precio: number;
    tiempoDeCoccion: number;
    tipoPlato: string; // Podrías usar un enum aquí si lo deseas
}

/*   private Long id;
    private String nombre;
    private String imagenUrl;
    private String descripcion;
    @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true)
    @JoinColumn(name = "producto_id")
    private List<ProductoIngrediente> ingredientes = new ArrayList<>();
    private Double precio;
    private Double tiempoDeCoccion;
    @Enumerated(EnumType.STRING)
    private TipoPlato tipoPlato; */