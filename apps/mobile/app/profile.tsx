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
      className={`mx-4.5 min-h-[58px] flex-row items-center border-line active:opacity-60 ${first ? "" : "border-t"}`}
    >
      <T className="flex-1">{label}</T>
      <Icon name="forward" tint="gray" size={18} />
    </Pressable>
  );
}
export default function Profile() {
  const user = useUser();
  const email = useAccount().data?.accountantEmail;
  return (
    <Screen>
      <RoundButton icon="back" label="Volver a Hoy" onPress={() => router.back()} />
      <View className="my-1.5 px-1.5">
        <Title size="h1">Perfil</Title>
        <T size="sub" tint="muted">
          Entras con Google como {user?.email}
        </T>
      </View>
      <Card>
        <Row
          first
          icon="mail"
          look="blue"
          title="Correo de tu contador"
          detail={email ?? "Agregar"}
          inviting={!email}
          onPress={() => router.push("/accountant-email")}
        />
      </Card>
      <Card>
        <Legal first label="Términos" onPress={openTerms} />
        <Legal label="Privacidad" onPress={openPrivacy} />
      </Card>
      <View className="mt-auto gap-1.5">
        <Button tone="light" onPress={() => void authClient.signOut()}>
          Cerrar sesión
        </Button>
        <View className="items-center">
          <Link
            quiet
            onPress={() => router.push({ pathname: "/notice", params: { kind: "deleteAccount" } })}
          >
            Borrar mi cuenta
          </Link>
        </View>
      </View>
    </Screen>
  );
}
