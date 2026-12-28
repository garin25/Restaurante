export interface PersonalizacionRestaurante {
  logoUrl: string | null;
  colorPrimario: string | null;
  colorSecundario: string | null;
  tipografia: string | null;
}

export interface MiRestauranteResponse extends PersonalizacionRestaurante {
  id: number;
  nombre: string;
  slug: string;
  codigoInvitacion: string;
  pagoAlPedir: boolean;
}
