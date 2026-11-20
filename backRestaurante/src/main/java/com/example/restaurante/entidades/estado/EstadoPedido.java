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
            // Ya no avanza más o pasa a Entregado
            throw new RuntimeException("El pedido ya está listo");
        }
    };

    // Método abstracto que obliga a cada estado a definir su comportamiento
    public abstract void siguiente(Pedido p);
}
