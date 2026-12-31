import { useMutation } from "@tanstack/react-query";
import { Aviso } from "../../Aviso";
import { signIn } from "../../core/account";
import { Sheet } from "../../ui";

export default function NoEntra() {
  const login = useMutation({ mutationFn: signIn });
  return (
    <Sheet>
      <Aviso
        gesto="error"
        title="No se pudo entrar"
        text="Google no respondió. Prueba otra vez."
        busy={login.isPending}
        main={["Intentar de nuevo", () => login.mutate()]}
      />
    </Sheet>
  );
}
