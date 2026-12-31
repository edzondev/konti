import { router } from "expo-router";
import { useState } from "react";
import { TextInput, View } from "react-native";
import { useAccount, useSaveEmail } from "../core/account";
import { Button, Sheet, T, color, styles } from "../ui";

export default function Correo() {
  const { data: account } = useAccount();
  const current = account?.accountantEmail ?? "";
  const [draft, setDraft] = useState<string>();
  const email = draft ?? current;
  const save = useSaveEmail();
  const value = email.trim();
  // Vacío borra el correo guardado.
  const valid = value !== current && (!value || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value));
  return (
    <Sheet>
      <T accessibilityRole="header" style={[styles.h2, { paddingHorizontal: 6, paddingTop: 8 }]}>
        Correo de tu contador
      </T>
      <T tint={color.suave} style={{ marginHorizontal: 6, marginTop: 6 }}>
        Konti te lo recuerda cuando envías el mes.
      </T>
      <TextInput
        accessibilityLabel="Correo de tu contador"
        autoCapitalize="none"
        autoComplete="off"
        keyboardType="email-address"
        placeholder="nombre@estudio.com"
        placeholderTextColor={color.gris}
        value={email}
        onChangeText={setDraft}
        style={{
          height: 64,
          marginTop: 18,
          paddingHorizontal: 20,
          borderRadius: 22,
          backgroundColor: color.tarjeta,
          fontFamily: "InterSemiBold",
          fontSize: 19,
          color: color.texto,
        }}
      />
      {save.isError && (
        <T accessibilityRole="alert" tint={color.textoAviso} style={{ margin: 6 }}>
          No se pudo guardar. Revisa tu conexión y prueba otra vez.
        </T>
      )}
      <View style={[styles.row, { marginTop: 14 }]}>
        <Button
          disabled={!account || !valid || save.isPending}
          onPress={() => save.mutate(value || null, { onSuccess: () => router.back() })}
        >
          Guardar
        </Button>
      </View>
    </Sheet>
  );
}
