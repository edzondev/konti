import { View } from "react-native";
import { SvgXml } from "react-native-svg";
import { gestos, type Gesto } from "./gestos";

const blue = "#DCE5FC",
  green = "#DDF1E4",
  amber = "#FFF0CB",
  grey = "#E2E6F0";
const backgrounds: Partial<Record<Gesto, string>> = {
  enviado: green,
  leida: green,
  falta: amber,
  duda: amber,
  borrosa: amber,
  error: amber,
  chueco: amber,
  tapado: grey,
  sinred: grey,
  tope: grey,
};
/** Konti con un gesto. Sin `plain` va recortado sobre un fondo de color. Es decorativo. */
export function Mascota({ gesto, size, plain }: { gesto: Gesto; size: number; plain?: boolean }) {
  const width = plain ? size : size * 1.16;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        { width: size, alignItems: "center", justifyContent: "flex-end" },
        !plain && {
          height: size,
          overflow: "hidden",
          borderRadius: size * 0.34,
          backgroundColor: backgrounds[gesto] ?? blue,
        },
      ]}
    >
      <SvgXml xml={gestos[gesto]} width={width} height={(width * 222) / 228} />
    </View>
  );
}
