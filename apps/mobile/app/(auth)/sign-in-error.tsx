import { useMutation } from "@tanstack/react-query";
import { Notice } from "../../components/Notice";
import { Sheet } from "../../components/Sheet";
import { signIn } from "../../core/account";

export default function SignInError() {
  const login = useMutation({ mutationFn: signIn });
  return (
    <Sheet>
      <Notice
        pose="error"
        title="No se pudo entrar"
        text="Google no respondió. Prueba otra vez."
        busy={login.isPending}
        main={["Intentar de nuevo", () => login.mutate()]}
      />
    </Sheet>
  );
}
