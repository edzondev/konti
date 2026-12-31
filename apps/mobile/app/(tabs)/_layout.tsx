import { router, Tabs, usePathname, type Href } from "expo-router";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, T, color, styles, type IconName } from "../../ui";

function Tab({ href, icon, label }: { href: Href; icon: IconName; label: string }) {
  const active = usePathname() === href;
  const tint = active ? color.azul : color.suave;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={() => router.navigate(href)}
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
        borderRadius: 22,
        backgroundColor: active ? color.azulClaro : "transparent",
      }}
    >
      <Icon name={icon} tint={tint} size={24} />
      <T weight="fuerte" tint={tint} style={{ fontSize: 13, lineHeight: 16 }}>
        {label}
      </T>
    </Pressable>
  );
}
function Bar() {
  const { bottom } = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        paddingTop: 24,
        paddingHorizontal: 22,
        paddingBottom: bottom + 12,
        // El contenido se desvanece al pasar por debajo.
        experimental_backgroundImage: `linear-gradient(${color.fondo}00, ${color.fondo} 62%)`,
      }}
    >
      <View style={[styles.row, { gap: 12 }]}>
        <View
          accessibilityRole="tablist"
          style={{
            flex: 1,
            flexDirection: "row",
            height: 68,
            padding: 6,
            borderRadius: 28,
            backgroundColor: color.tarjeta,
            boxShadow: "0 10px 28px rgba(16,22,43,0.10)",
          }}
        >
          <Tab href="/" icon="hoy" label="Hoy" />
          <Tab href="/mes" icon="recibo" label="Mes" />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tomar foto a un comprobante"
          onPress={() => router.push("/camara")}
          style={({ pressed }) => ({
            width: 68,
            height: 68,
            borderRadius: 28,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: color.azul,
            boxShadow: "0 10px 24px rgba(47,91,224,0.32)",
            transform: [{ scale: pressed ? 0.97 : 1 }],
          })}
        >
          <Icon name="camara" tint={color.tarjeta} size={31} />
        </Pressable>
      </View>
    </View>
  );
}
export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={() => <Bar />}>
      <Tabs.Screen name="index" options={{ title: "Hoy" }} />
      <Tabs.Screen name="mes" options={{ title: "Mes" }} />
    </Tabs>
  );
}
