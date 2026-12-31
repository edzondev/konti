import { useMutation } from "@tanstack/react-query";
import { router } from "expo-router";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { Button } from "../../components/Button";
import { Mascota } from "../../components/Mascota";
import { T, Title } from "../../components/Text";
import { signIn } from "../../core/account";
import { openPrivacy, openTerms } from "../../legal";

const LegalLink = ({ children, onPress }: { children: string; onPress: () => void }) => (
  <T accessibilityRole="link" size="nota" tint="suave" className="underline" onPress={onPress}>
    {children}
  </T>
);
export default function SignIn() {
  const { width, height } = useWindowDimensions();
  const login = useMutation({
    mutationFn: signIn,
    onError: () => router.push("/noentra"),
  });
  const size = Math.min(width - 12, height * 0.44);
  return (
    <ScrollView className="bg-fondo" contentContainerClassName="grow pb-safe-offset-5">
      <View className="items-center overflow-hidden rounded-b-[40px] bg-cielo pt-safe-offset-6">
        <View
          className="absolute bottom-0 rounded-full bg-cielo-fuerte"
          style={{ width: size * 0.9, height: size * 0.9 }}
        />
        <Mascota plain gesto="bienvenida" size={size} />
      </View>
      <View className="gap-3 px-6.5 pt-8 pb-6.5">
        <Title size="portada">Toma una foto a tu boleta. Konti saca la cuenta.</Title>
        <T size="parrafo" tint="suave">
          Guarda tus boletas y facturas, y ten todo listo para tu contador.
        </T>
      </View>
      <View className="mt-auto gap-3.5 px-5">
        <T size="nota" tint="suave" className="text-center">
          Al continuar aceptas los <LegalLink onPress={openTerms}>términos</LegalLink> y la{" "}
          <LegalLink onPress={openPrivacy}>privacidad</LegalLink>.
        </T>
        <Button tone="noche" disabled={login.isPending} onPress={() => login.mutate()}>
          Continuar con Google
        </Button>
      </View>
    </ScrollView>
  );
}
