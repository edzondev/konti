import { router, Tabs, usePathname, type Href } from "expo-router";
import { Pressable, View } from "react-native";
import { Icon, type IconName } from "../../components/Icon";
import { T } from "../../components/Text";

function Tab({ href, icon, label }: { href: Href; icon: IconName; label: string }) {
  const active = usePathname() === href;
  const tint = active ? "blue" : "muted";
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={() => router.navigate(href)}
      className={`flex-1 items-center justify-center gap-0.5 rounded-[22px] ${active ? "bg-blue-light" : ""}`}
    >
      <Icon name={icon} tint={tint} size={24} />
      <T weight="strong" size="mini" tint={tint}>
        {label}
      </T>
    </Pressable>
  );
}
function Bar() {
  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-0 bottom-0 bar-fade flex-row items-center gap-3 px-5.5 pt-6 pb-safe-offset-3"
    >
      <View
        accessibilityRole="tablist"
        className="h-17 flex-1 flex-row rounded-card bg-card p-1.5 bar-shadow"
      >
        <Tab href="/" icon="today" label="Hoy" />
        <Tab href="/month" icon="receipt" label="Mes" />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tomar foto a un comprobante"
        onPress={() => router.push("/camera")}
        className="size-17 items-center justify-center rounded-card bg-blue camera-shadow active:scale-[0.97]"
      >
        <Icon name="camera" tint="light" size={31} />
      </Pressable>
    </View>
  );
}
export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={() => <Bar />}>
      <Tabs.Screen name="index" options={{ title: "Hoy" }} />
      <Tabs.Screen name="month" options={{ title: "Mes" }} />
    </Tabs>
  );
}
