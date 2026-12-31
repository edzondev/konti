import "../global.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, type NativeStackNavigationOptions } from "expo-router";
import { useFonts } from "expo-font";
import { useState } from "react";
import { ActivityIndicator } from "react-native";
import { SafeAreaListener } from "react-native-safe-area-context";
import { Uniwind, useResolveClassNames } from "uniwind";
import { authClient } from "../core/auth-client";
import { useResume } from "../core/documents";
export { ErrorBoundary } from "expo-router";

/** La ruta es transparente: la hoja la dibuja `Sheet`. */
const sheet: NativeStackNavigationOptions = {
  presentation: "transparentModal",
  animation: "none",
  contentStyle: { backgroundColor: "transparent" },
};
function Routes({ signedIn }: { signedIn: boolean }) {
  useResume();
  const contentStyle = useResolveClassNames("bg-fondo");
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="perfil" />
        <Stack.Screen name="camara" options={{ presentation: "fullScreenModal" }} />
        <Stack.Screen name="comprobante/[id]" options={sheet} />
        <Stack.Screen name="meses" options={sheet} />
        <Stack.Screen name="enviar" options={sheet} />
        <Stack.Screen name="correo" options={sheet} />
        <Stack.Screen name="aviso" options={sheet} />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)/sign-in" />
        <Stack.Screen name="(auth)/noentra" options={sheet} />
      </Stack.Protected>
    </Stack>
  );
}
export default function RootLayout() {
  const [loaded, error] = useFonts({
    Inter: require("../assets/fonts/Inter_400Regular.ttf"),
    InterMedium: require("../assets/fonts/Inter_500Medium.ttf"),
    InterSemiBold: require("../assets/fonts/Inter_600SemiBold.ttf"),
  });
  const { data, isPending } = authClient.useSession();
  if ((!loaded && !error) || isPending) return <ActivityIndicator colorClassName="accent-azul" />;
  return (
    <SafeAreaListener onChange={({ insets }) => Uniwind.updateInsets(insets)}>
      <Session key={data?.user.id} signedIn={!!data} />
    </SafeAreaListener>
  );
}
/** Cada usuario empieza con una caché vacía. */
function Session({ signedIn }: { signedIn: boolean }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1 } } }));
  return (
    <QueryClientProvider client={client}>
      <Routes signedIn={signedIn} />
    </QueryClientProvider>
  );
}
