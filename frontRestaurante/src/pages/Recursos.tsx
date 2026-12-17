import FormIngrediente from "../components/FormIngrediente";
import FormPlato from "../components/FormPlato";
import GestorCategorias from "../components/GestorCategorias";

const Recursos = () => {
    return (
        <div>
            <h1 className="text-3xl font-bold mb-6 text-center">Recursos</h1>
            <GestorCategorias />
            <FormPlato />
            <FormIngrediente />
        </div>
    );
};

export default Recursos;
