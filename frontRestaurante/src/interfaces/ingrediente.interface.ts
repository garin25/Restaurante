export interface Ingrediente {
    id: number;
    nombre: string;
    tipo: string;
    stockActual: number;
    stockMinimo: number;
}

export interface RecursosResponse {
    ingredientes: Ingrediente[];
    tiposIngrediente: string[];
}