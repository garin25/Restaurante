package com.example.restaurante.entidades.estado;

import com.example.restaurante.entidades.Pedido;


public enum EstadoPedido {

    PENDIENTE {
        @Override
        public void siguiente(Pedido p) {
            p.setEstado(EN_COCINA); // De Pendiente pasa a Cocina
        }
    },

    EN_COCINA {
        @Override
        public void siguiente(Pedido p) {
            p.setEstado(LISTO); // De Cocina pasa a Listo
        }
    },

    LISTO {
        @Override
        public void siguiente(Pedido p) {
            throw new IllegalStateException("El pedido ya está listo");
        }
    },

    CANCELADO {
        @Override
        public void siguiente(Pedido p) {
            throw new IllegalStateException("Un pedido cancelado no puede avanzar");
        }
    },

    CERRADO {
        @Override
        public void siguiente(Pedido p) {
            throw new IllegalStateException("Un pedido cerrado no puede avanzar");
        }
    };

    // Método abstracto que obliga a cada estado a definir su comportamiento
    public abstract void siguiente(Pedido p);
}
