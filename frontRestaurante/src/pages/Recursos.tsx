import FormIngrediente from "../components/FormIngrediente";
import FormPlato from "../components/FormPlato";

const Recursos = () => {
    return (
        <div>
            <h1 className="text-3xl font-bold mb-6">Recursos</h1>
            <FormPlato/>
            <FormIngrediente/>
        </div>
    )
};

export default Recursos;