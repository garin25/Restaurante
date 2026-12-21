import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import type { Producto } from '../interfaces/producto.interface';
import type { ItemCarrito } from '../interfaces/carta.interface';

export const useCarrito = () => {
    const [carrito, setCarrito] = useState<ItemCarrito[]>([]);

    const agregarAlCarrito = (producto: Producto) => {
        setCarrito((prev) => {
            const existente = prev.find((item) => item.producto.id === producto.id);
            if (existente) {
                return prev.map((item) =>
                    item.producto.id === producto.id
                        ? { ...item, cantidad: item.cantidad + 1 }
                        : item
                );
            }
            return [...prev, { producto, cantidad: 1, observaciones: '' }];
        });
        toast.success(`${producto.nombre} agregado`, { duration: 1500 });
    };

    const actualizarCantidad = (productoId: number, delta: number) => {
        setCarrito((prev) =>
            prev
                .map((item) =>
                    item.producto.id === productoId
                        ? { ...item, cantidad: item.cantidad + delta }
                        : item
                )
                .filter((item) => item.cantidad > 0)
        );
    };

    const quitarDelCarrito = (productoId: number) => actualizarCantidad(productoId, -1);

    const actualizarObservaciones = (productoId: number, observaciones: string) => {
        setCarrito((prev) =>
            prev.map((item) =>
                item.producto.id === productoId ? { ...item, observaciones } : item
            )
        );
    };

    const limpiarCarrito = () => setCarrito([]);

    const totalItems = useMemo(
        () => carrito.reduce((total, item) => total + item.cantidad, 0),
        [carrito]
    );
    const totalPrecio = useMemo(
        () => carrito.reduce((total, item) => total + item.cantidad * item.producto.precio, 0),
        [carrito]
    );
    const cantidadDe = (productoId: number) =>
        carrito.find((item) => item.producto.id === productoId)?.cantidad ?? 0;

    return {
        carrito,
        agregarAlCarrito,
        quitarDelCarrito,
        actualizarCantidad,
        actualizarObservaciones,
        limpiarCarrito,
        cantidadDe,
        totalItems,
        totalPrecio,
    };
};
