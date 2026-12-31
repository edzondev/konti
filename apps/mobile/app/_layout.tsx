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

/** The route is transparent: `Sheet` draws the sheet. */
const sheet: NativeStackNavigationOptions = {
  presentation: "transparentModal",
  animation: "none",
  contentStyle: { backgroundColor: "transparent" },
};
function Routes({ signedIn }: { signedIn: boolean }) {
  useResume();
  const contentStyle = useResolveClassNames("bg-background");
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="camera" options={{ presentation: "fullScreenModal" }} />
        <Stack.Screen name="receipt/[id]" options={sheet} />
        <Stack.Screen name="months" options={sheet} />
        <Stack.Screen name="send" options={sheet} />
        <Stack.Screen name="accountant-email" options={sheet} />
        <Stack.Screen name="notice" options={sheet} />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)/sign-in" />
        <Stack.Screen name="(auth)/sign-in-error" options={sheet} />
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
  if ((!loaded && !error) || isPending) return <ActivityIndicator colorClassName="accent-blue" />;
  return (
    <SafeAreaListener onChange={({ insets }) => Uniwind.updateInsets(insets)}>
      <Session key={data?.user.id} signedIn={!!data} />
    </SafeAreaListener>
  );
}
/** Every user starts with an empty cache. */
function Session({ signedIn }: { signedIn: boolean }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1 } } }));
  return (
    <QueryClientProvider client={client}>
      <Routes signedIn={signedIn} />
    </QueryClientProvider>
  );
}
