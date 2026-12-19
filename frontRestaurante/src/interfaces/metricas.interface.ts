export interface VentaDiaria {
  fecha: string;
  total: number;
  cantidadPedidos: number;
}

export interface ProductoMasVendido {
  nombreProducto: string;
  cantidadVendida: number;
}

export interface MetricasRestaurante {
  totalVendidoHoy: number;
  cantidadPedidosHoy: number;
  ventasUltimos7Dias: VentaDiaria[];
  topProductos: ProductoMasVendido[];
}