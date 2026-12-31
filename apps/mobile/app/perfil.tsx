import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { Button, Link, RoundButton } from "../components/Button";
import { Card, Row } from "../components/Card";
import { Icon } from "../components/Icon";
import { Screen } from "../components/Screen";
import { T, Title } from "../components/Text";
import { useAccount, useUser } from "../core/account";
import { authClient } from "../core/auth-client";
import { openPrivacy, openTerms } from "../legal";

function Legal({ label, first, onPress }: { label: string; first?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      className={`mx-4.5 min-h-[58px] flex-row items-center border-linea active:opacity-60 ${first ? "" : "border-t"}`}
    >
      <T className="flex-1">{label}</T>
      <Icon name="sigue" tint="gris" size={18} />
    </Pressable>
  );
}
export default function Perfil() {
  const user = useUser();
  const email = useAccount().data?.accountantEmail;
  return (
    <Screen>
      <RoundButton icon="atras" label="Volver a Hoy" onPress={() => router.back()} />
      <View className="my-1.5 px-1.5">
        <Title size="h1">Perfil</Title>
        <T size="sub" tint="suave">
          Entras con Google como {user?.email}
        </T>
      </View>
      <Card>
        <Row
          first
          icon="correo"
          look="azul"
          title="Correo de tu contador"
          detail={email ?? "Agregar"}
          inviting={!email}
          onPress={() => router.push("/correo")}
        />
      </Card>
      <Card>
        <Legal first label="Términos" onPress={openTerms} />
        <Legal label="Privacidad" onPress={openPrivacy} />
      </Card>
      <View className="mt-auto gap-1.5">
        <Button tone="claro" onPress={() => void authClient.signOut()}>
          Cerrar sesión
        </Button>
        <View className="items-center">
          <Link
            quiet
            onPress={() => router.push({ pathname: "/aviso", params: { tipo: "borrar" } })}
          >
            Borrar mi cuenta
          </Link>
        </View>
      </View>
    </Screen>
  );
}
