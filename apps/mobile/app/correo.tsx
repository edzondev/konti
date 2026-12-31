import { email } from "@repo/receipt";
import { useForm } from "@tanstack/react-form";
import { router } from "expo-router";
import { TextInput } from "react-native";
import { Button } from "../components/Button";
import { Sheet } from "../components/Sheet";
import { T, Title } from "../components/Text";
import { useAccount, useSaveEmail } from "../core/account";

export default function Correo() {
  const { data: account } = useAccount();
  const save = useSaveEmail();
  const current = account?.accountantEmail ?? "";
  const form = useForm({
    defaultValues: { email: current },
    // Vacío borra el correo guardado.
    onSubmit: ({ value }) =>
      save.mutate(value.email.trim() || null, { onSuccess: () => router.back() }),
  });
  return (
    <Sheet>
      <Title className="px-1.5 pt-2">Correo de tu contador</Title>
      <T tint="suave" className="mx-1.5 mt-1.5">
        Konti te lo recuerda cuando envías el mes.
      </T>
      <form.Field name="email">
        {(field) => {
          const value = field.state.value.trim();
          const valid = value !== current && (!value || email(value));
          return (
            <>
              <TextInput
                accessibilityLabel="Correo de tu contador"
                autoCapitalize="none"
                autoComplete="off"
                keyboardType="email-address"
                placeholder="nombre@estudio.com"
                placeholderTextColorClassName="accent-gris"
                value={field.state.value}
                onChangeText={field.handleChange}
                onBlur={field.handleBlur}
                className="mt-4.5 h-16 rounded-[22px] bg-tarjeta px-5 font-sans-semibold text-[19px] text-texto"
              />
              {save.isError && (
                <T accessibilityRole="alert" tint="aviso" className="m-1.5">
                  No se pudo guardar. Revisa tu conexión y prueba otra vez.
                </T>
              )}
              <Button
                className="mt-3.5"
                disabled={!account || !valid || save.isPending}
                onPress={() => void form.handleSubmit()}
              >
                Guardar
              </Button>
            </>
          );
        }}
      </form.Field>
    </Sheet>
  );
}
