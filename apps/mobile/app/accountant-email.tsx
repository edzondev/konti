import { email } from "@repo/receipt";
import { useForm } from "@tanstack/react-form";
import { router } from "expo-router";
import { TextInput } from "react-native";
import { Button } from "../components/Button";
import { Sheet } from "../components/Sheet";
import { T, Title } from "../components/Text";
import { useAccount, useSaveEmail } from "../core/account";

export default function AccountantEmail() {
  const { data: account } = useAccount();
  const save = useSaveEmail();
  const current = account?.accountantEmail ?? "";
  const form = useForm({
    defaultValues: { email: current },
    // An empty value deletes the saved email.
    onSubmit: ({ value }) =>
      save.mutate(value.email.trim() || null, { onSuccess: () => router.back() }),
  });
  return (
    <Sheet>
      <Title className="px-1.5 pt-2">Correo de tu contador</Title>
      <T tint="muted" className="mx-1.5 mt-1.5">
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
                placeholderTextColorClassName="accent-gray"
                value={field.state.value}
                onChangeText={field.handleChange}
                onBlur={field.handleBlur}
                className="mt-4.5 h-16 rounded-[22px] bg-card px-5 font-sans-semibold text-[19px] text-ink"
              />
              {save.isError && (
                <T accessibilityRole="alert" tint="warning" className="m-1.5">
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
