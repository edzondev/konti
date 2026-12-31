import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { useAccount, useUser } from "../core/account";
import { authClient } from "../core/auth-client";
import { openPrivacy, openTerms } from "../legal";
import { Button, Icon, Link, RoundButton, Row, Screen, T, color, styles } from "../ui";

function Legal({ label, first, onPress }: { label: string; first?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={[styles.row, { minHeight: 58, marginHorizontal: 18 }, !first && styles.line]}
    >
      <T style={{ flex: 1 }}>{label}</T>
      <Icon name="sigue" tint={color.gris} size={18} />
    </Pressable>
  );
}
export default function Perfil() {
  const user = useUser();
  const email = useAccount().data?.accountantEmail;
  return (
    <Screen>
      <RoundButton icon="atras" label="Volver a Hoy" onPress={() => router.back()} />
      <View style={{ paddingHorizontal: 6, marginVertical: 6 }}>
        <T accessibilityRole="header" style={styles.h1}>
          Perfil
        </T>
        <T style={styles.sub} tint={color.suave}>
          Entras con Google como {user?.email}
        </T>
      </View>
      <View style={styles.card}>
        <Row
          first
          icon="correo"
          bg={color.azulClaro}
          tint={color.azul}
          title="Correo de tu contador"
          detail={email ?? "Agregar"}
          detailTint={email ? color.suave : color.azul}
          onPress={() => router.push("/correo")}
        />
      </View>
      <View style={styles.card}>
        <Legal first label="Términos" onPress={openTerms} />
        <Legal label="Privacidad" onPress={openPrivacy} />
      </View>
      <View style={{ marginTop: "auto", gap: 6, alignItems: "center" }}>
        <View style={[styles.row, { alignSelf: "stretch" }]}>
          <Button tone="claro" onPress={() => void authClient.signOut()}>
            Cerrar sesión
          </Button>
        </View>
        <Link
          tint={color.suave}
          style={styles.sub}
          onPress={() => router.push({ pathname: "/aviso", params: { tipo: "borrar" } })}
        >
          Borrar mi cuenta
        </Link>
      </View>
    </Screen>
  );
}
