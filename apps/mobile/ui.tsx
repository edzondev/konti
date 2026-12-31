import { router } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import {
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { split } from "./format";

export const color = {
  // Los seis colores del rediseño.
  fondo: "#EEF1F8",
  tarjeta: "#FFFFFF",
  azul: "#2F5BE0",
  noche: "#121A33",
  listo: "#DDF1E4",
  aviso: "#FFF0CB",
  // Texto y tonos de apoyo.
  texto: "#10162B",
  suave: "#5B6277",
  gris: "#7A8195",
  textoListo: "#17683A",
  textoAviso: "#7A4E00",
  azulClaro: "#E4EAFB",
  neutro: "#F3F5FA",
  linea: "#EBEDF4",
  hueco: "#E3E8F3",
  apagado: "#D5DBEA",
};

const icons = {
  atras: "M14.500 5.5L8 12l6.500 6.500",
  sigue: "M9.500 6l6 6l-6 6",
  ok: "M5 12.500l4.500 4.500L19 7.500",
  ojo: "M12 6.500v7M12 17.300v.2",
  hoy: "M7 5.500h10a2.500 2.500 0 0 1 2.500 2.500v9.500a2.500 2.500 0 0 1-2.500 2.500H7a2.500 2.500 0 0 1-2.500-2.500V8A2.500 2.500 0 0 1 7 5.500zM8.500 3.500v3.500M15.500 3.500v3.500M9 13.300l2.200 2.200l4-4.300",
  recibo:
    "M6 3.800v16.700l2-1.400l2 1.400l2-1.400l2 1.400l2-1.400l2 1.400V3.800zM9 8.500h6M9 12.500h6",
  camara:
    "M5.500 7.500H8L9.300 5.500h5.400L16 7.500h2.500a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V9.500a2 2 0 0 1 2-2zM12 9.800a3.400 3.400 0 1 0 0 6.800a3.400 3.400 0 0 0 0-6.800z",
  galeria:
    "M6.500 5h11A2.500 2.500 0 0 1 20 7.500v9a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 16.500v-9A2.500 2.500 0 0 1 6.500 5zM4.500 16l4.500-4.500l4 4l2.500-2.500l4 4",
  persona:
    "M12 4.500a3.700 3.700 0 1 0 0 7.400a3.700 3.700 0 0 0 0-7.400zM5 19.500c.6-3.200 3.400-4.800 7-4.800s6.400 1.600 7 4.800",
  correo:
    "M6 5.500h12a2.500 2.500 0 0 1 2.500 2.500v8a2.500 2.500 0 0 1-2.500 2.500H6A2.500 2.500 0 0 1 3.500 16V8A2.500 2.500 0 0 1 6 5.500zM4.200 7.500l7.800 5.700l7.800-5.700",
  excel:
    "M8 3.500h6l5 5V18a2.500 2.500 0 0 1-2.500 2.500H8A2.500 2.500 0 0 1 5.500 18V6A2.500 2.500 0 0 1 8 3.500zM14 3.500v5h5M9 13h6M9 16.500h4",
  enviar:
    "M12 14.500V4M8 7.800L12 4l4 3.800M5 13v4.500A2.500 2.500 0 0 0 7.500 20h9a2.500 2.500 0 0 0 2.500-2.500V13",
  subir:
    "M7.500 18.500a4 4 0 0 1-.6-7.950a5.500 5.500 0 0 1 10.600 1.100a3.500 3.500 0 0 1-.5 6.850M12 20v-7.500M9.200 15l2.800-2.800l2.800 2.800",
};
export type IconName = keyof typeof icons;
export function Icon({
  name,
  tint = color.texto,
  size = 23,
}: {
  name: IconName;
  tint?: string;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={icons[name]}
        stroke={tint}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const fonts = { normal: "Inter", medio: "InterMedium", fuerte: "InterSemiBold" };
export const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  card: { backgroundColor: color.tarjeta, borderRadius: 28 },
  line: { borderTopWidth: 1, borderColor: color.linea },
  round: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: color.tarjeta,
    alignItems: "center",
    justifyContent: "center",
  },
  h1: { fontSize: 32, lineHeight: 38, fontFamily: fonts.fuerte, letterSpacing: -0.9 },
  h2: { fontSize: 26, lineHeight: 32, fontFamily: fonts.fuerte, letterSpacing: -0.6 },
  h3: { fontSize: 18, lineHeight: 24, fontFamily: fonts.fuerte, letterSpacing: -0.2 },
  sub: { fontSize: 15, lineHeight: 20 },
});
export function T({
  weight = "normal",
  tint = color.texto,
  style,
  ...props
}: TextProps & { weight?: keyof typeof fonts; tint?: string }) {
  return (
    <Text
      {...props}
      style={[
        {
          fontFamily: fonts[weight],
          fontSize: 17,
          lineHeight: 23,
          letterSpacing: -0.2,
          color: tint,
          fontVariant: ["tabular-nums"],
        },
        style,
      ]}
    />
  );
}

const tones = {
  azul: { bg: color.azul, fg: color.tarjeta },
  noche: { bg: color.noche, fg: color.tarjeta },
  claro: { bg: color.tarjeta, fg: color.texto },
};
export function Button({
  children,
  onPress,
  tone = "azul",
  icon,
  disabled,
  small,
  style,
}: {
  children: string;
  onPress: () => void;
  tone?: keyof typeof tones;
  icon?: IconName;
  disabled?: boolean;
  /** El de las tarjetas de Hoy: ocupa solo lo que mide su texto. */
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { bg, fg } = disabled ? { bg: color.apagado, fg: color.suave } : tones[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          justifyContent: "center",
          gap: 10,
          minHeight: small ? 48 : 58,
          borderRadius: small ? 24 : 29,
          paddingHorizontal: small ? 20 : 16,
          backgroundColor: bg,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
        !small && { flexGrow: 1, flexBasis: 0 },
        style,
      ]}
    >
      {icon && <Icon name={icon} tint={fg} size={22} />}
      <T weight="fuerte" tint={fg} style={{ textAlign: "center", flexShrink: 1 }}>
        {children}
      </T>
    </Pressable>
  );
}
/** Acción secundaria, solo texto. */
export function Link({
  children,
  onPress,
  disabled,
  tint = color.azul,
  style,
}: {
  children: string;
  onPress: () => void;
  disabled?: boolean;
  tint?: string;
  style?: StyleProp<TextStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        paddingHorizontal: 6,
        justifyContent: "center",
        opacity: pressed || disabled ? 0.6 : 1,
      })}
    >
      <T weight="fuerte" tint={tint} style={style}>
        {children}
      </T>
    </Pressable>
  );
}
export function RoundButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.round}
    >
      <Icon name={icon} />
    </Pressable>
  );
}

/** Una cifra grande, con el símbolo y los céntimos en gris. */
export function Monto({
  cents,
  currency,
  size = 52,
}: {
  cents: number;
  currency?: "PEN" | "USD";
  size?: number;
}) {
  const [symbol, whole, rest] = split(cents, currency);
  return (
    <T
      weight="fuerte"
      numberOfLines={1}
      adjustsFontSizeToFit
      style={{ fontSize: size, lineHeight: size * 1.15, letterSpacing: size * -0.045 }}
    >
      <Text style={{ color: color.gris, fontFamily: fonts.medio }}>{symbol}</Text>
      {whole}
      <Text style={{ color: color.gris }}>{rest}</Text>
    </T>
  );
}

/** Fila de tarjeta con ícono, título, detalle y algo a la derecha. */
export function Row({
  icon,
  bg = color.neutro,
  tint = color.texto,
  title,
  detail,
  detailTint = color.suave,
  right,
  first,
  onPress,
}: {
  icon: IconName;
  bg?: string;
  tint?: string;
  title: string;
  detail: string;
  detailTint?: string;
  right?: ReactNode;
  first?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={onPress && "button"}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { paddingHorizontal: 18, gap: 14, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <View
        style={{
          width: 46,
          height: 46,
          borderRadius: 16,
          backgroundColor: bg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} tint={tint} />
      </View>
      <View
        style={[
          styles.row,
          { flex: 1, minHeight: 76, paddingVertical: 10, gap: 10 },
          !first && styles.line,
        ]}
      >
        <View style={{ flex: 1, gap: 1 }}>
          <T weight="fuerte" numberOfLines={1}>
            {title}
          </T>
          <T style={styles.sub} tint={detailTint}>
            {detail}
          </T>
        </View>
        {right ?? (onPress && <Icon name="sigue" tint={color.gris} size={18} />)}
      </View>
    </Pressable>
  );
}
/** Dato de solo lectura: nombre a la izquierda y valor a la derecha. */
export function Fact({ label, value, first }: { label: string; value: string; first?: boolean }) {
  return (
    <View
      style={[
        styles.row,
        { minHeight: 50, marginHorizontal: 20, paddingVertical: 8, gap: 12 },
        !first && styles.line,
      ]}
    >
      <T tint={color.suave}>{label}</T>
      <T weight="fuerte" style={{ flex: 1, textAlign: "right" }}>
        {value}
      </T>
    </View>
  );
}
export function SectionTitle({ children }: { children: string }) {
  return (
    <T
      accessibilityRole="header"
      weight="medio"
      tint={color.suave}
      style={{ fontSize: 16, lineHeight: 22, marginTop: 10, marginHorizontal: 6, marginBottom: -2 }}
    >
      {children}
    </T>
  );
}

/** Pantalla con desplazamiento. `bar` deja libre el espacio de la barra flotante. */
export function Screen({ children, bar }: { children: ReactNode; bar?: boolean }) {
  const { top, bottom } = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: color.fondo }}
      contentContainerStyle={{
        flexGrow: 1,
        gap: 14,
        paddingHorizontal: 18,
        paddingTop: top + 18,
        paddingBottom: bottom + (bar ? 108 : 24),
      }}
    >
      {children}
    </ScrollView>
  );
}
/** Alto del teclado en Android. En iOS lo ajusta el propio ScrollView. */
function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const listeners = [
      Keyboard.addListener("keyboardDidShow", (e) => setHeight(e.endCoordinates.height)),
      Keyboard.addListener("keyboardDidHide", () => setHeight(0)),
    ];
    return () => listeners.forEach((listener) => listener.remove());
  }, []);
  return height;
}
/** Contenido de una ruta `formSheet`. La hoja mide lo que mide su contenido, así que no usa flex. */
export function Sheet({ children }: { children: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const keyboard = useKeyboardHeight();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // Al abrirse el teclado la hoja se achica: el campo activo tiene que seguir a la vista.
  function showFocused() {
    const content = scroll.current?.getInnerViewRef();
    if (keyboard && content)
      TextInput.State.currentlyFocusedInput()?.measureLayout(content, (_x, y) =>
        scroll.current?.scrollTo({ y: y - 80 }),
      );
  }
  return (
    <ScrollView
      ref={scroll}
      nestedScrollEnabled
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      onLayout={showFocused}
      style={{ backgroundColor: color.fondo, maxHeight: height - top - keyboard - 24 }}
      contentContainerStyle={{
        paddingHorizontal: 18,
        paddingTop: 10,
        paddingBottom: (keyboard ? 0 : bottom) + 18,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cerrar"
        hitSlop={10}
        onPress={() => router.back()}
        style={{ alignSelf: "center", width: 88, height: 28, alignItems: "center", paddingTop: 4 }}
      >
        <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: "#B4BBCD" }} />
      </Pressable>
      {children}
    </ScrollView>
  );
}
