import { useRef } from 'react';
import PlatoCard from './PlatoCard';
import type { Producto } from '../interfaces/producto.interface';
import type { SendPedido } from '../interfaces/send.pedido.interface';

interface CarruselNativoProps {
    titulo: string;
    productos: Producto[] | undefined;
    haciendoPedido: boolean;
    agregandoAlPedido: boolean;
    agregarProducto: (producto: SendPedido) => void;
}

export const CarruselNativo = ({
    titulo,
    productos,
    haciendoPedido,
    agregandoAlPedido,
    agregarProducto
}: CarruselNativoProps) => {

    const carruselRef = useRef<HTMLDivElement>(null);

    const scrollIzquierda = () => {
        if (carruselRef.current) {
            carruselRef.current.scrollBy({ left: -350, behavior: 'smooth' });
        }
    };

    const scrollDerecha = () => {
        if (carruselRef.current) {
            carruselRef.current.scrollBy({ left: 350, behavior: 'smooth' });
        }
    };

    // Si no hay productos (por ejemplo, aún no cargan o no hay bebidas), no dibujamos nada
    if (!productos || productos.length === 0) return null;

    return (
        // 1. min-w-0 es la clase mágica que evita que el contenedor "estalle" si estás usando Flexbox en el layout principal
        <div className="w-full py-6">
            <h2 className="text-2xl font-bold mb-6 text-slate-800 px-4">{titulo}</h2>

            {/* 2. Envolvemos SOLO el carrusel y las flechas en el relative */}
            <div className="relative w-full max-w-full group">

               {/* BOTÓN IZQUIERDA */}
                <button
                    onClick={scrollIzquierda}
                    // Cambio clave: opacity-90 por defecto, y en escritorio (md:) vuelve al comportamiento hover
                    className="absolute left-2 top-1/2 -translate-y-1/2 z-20 flex items-center justify-center w-10 h-10 md:w-12 md:h-12 bg-white/90 md:bg-white border border-slate-200 rounded-full shadow-lg text-blue-600 hover:bg-blue-50 transition-all opacity-90 md:opacity-0 md:group-hover:opacity-100"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5 md:w-6 md:h-6">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                    </svg>
                </button>

                {/* BOTÓN DERECHA */}
                <button
                    onClick={scrollDerecha}
                    // Mismas clases responsivas aplicadas aquí
                    className="absolute right-2 top-1/2 -translate-y-1/2 z-20 flex items-center justify-center w-10 h-10 md:w-12 md:h-12 bg-white/90 md:bg-white border border-slate-200 rounded-full shadow-lg text-blue-600 hover:bg-blue-50 transition-all opacity-90 md:opacity-0 md:group-hover:opacity-100"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5 md:w-6 md:h-6">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                    </svg>
                </button>

                {/* EL CONTENEDOR DEL SCROLL */}
                {/* 3. Aseguramos que sea w-full para que el desborde ocurra AQUÍ adentro y no en la página */}
                <div
                    ref={carruselRef}
                    className="w-full flex overflow-x-auto gap-6 px-4 pb-8 snap-x snap-mandatory scroll-smooth hide-scrollbar"
                    style={{ scrollbarWidth: 'none' }}
                >
                    {productos.map((producto: Producto) => (
                        <div key={producto.id} className="snap-center shrink-0">
                            <PlatoCard
                                plato={producto}
                                haciendoPedido={haciendoPedido}
                                agregandoAlPedido={agregandoAlPedido}
                                agregarProducto={agregarProducto}
                            />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};