import { useMutation } from "@tanstack/react-query";
import { router } from "expo-router";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { signIn } from "../../core/account";
import { openPrivacy, openTerms } from "../../legal";
import { Mascota } from "../../Mascota";
import { Button, T, color, styles } from "../../ui";

export default function SignIn() {
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const login = useMutation({
    mutationFn: signIn,
    onError: () => router.push("/noentra"),
  });
  const size = Math.min(width - 12, height * 0.44);
  const legal = { fontSize: 14, lineHeight: 20 };
  const underlined = { textDecorationLine: "underline" } as const;
  return (
    <ScrollView
      style={{ backgroundColor: color.fondo }}
      contentContainerStyle={{ flexGrow: 1, paddingBottom: bottom + 20 }}
    >
      <View
        style={{
          alignItems: "center",
          paddingTop: top + 24,
          overflow: "hidden",
          borderBottomLeftRadius: 40,
          borderBottomRightRadius: 40,
          backgroundColor: "#DCE5FC",
        }}
      >
        <View
          style={{
            position: "absolute",
            bottom: 0,
            width: size * 0.9,
            height: size * 0.9,
            borderRadius: size,
            backgroundColor: "#C6D5FB",
          }}
        />
        <Mascota plain gesto="bienvenida" size={size} />
      </View>
      <View style={{ padding: 26, paddingTop: 32, gap: 12 }}>
        <T accessibilityRole="header" style={[styles.h1, { fontSize: 36, lineHeight: 42 }]}>
          Toma una foto a tu boleta. Konti saca la cuenta.
        </T>
        <T tint={color.suave} style={{ lineHeight: 25 }}>
          Guarda tus boletas y facturas, y ten todo listo para tu contador.
        </T>
      </View>
      <View style={{ marginTop: "auto", paddingHorizontal: 20, gap: 14 }}>
        <T tint={color.suave} style={[legal, { textAlign: "center" }]}>
          Al continuar aceptas los{" "}
          <T
            accessibilityRole="link"
            tint={color.suave}
            style={[legal, underlined]}
            onPress={openTerms}
          >
            términos
          </T>{" "}
          y la{" "}
          <T
            accessibilityRole="link"
            tint={color.suave}
            style={[legal, underlined]}
            onPress={openPrivacy}
          >
            privacidad
          </T>
          .
        </T>
        <View style={styles.row}>
          <Button tone="noche" disabled={login.isPending} onPress={() => login.mutate()}>
            Continuar con Google
          </Button>
        </View>
      </View>
    </ScrollView>
  );
}
