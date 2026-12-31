import { View } from "react-native";
import { SvgXml } from "react-native-svg";
import { gestos, type Gesto } from "./gestos";

const backgrounds: Partial<Record<Gesto, string>> = {
  enviado: "bg-listo",
  leida: "bg-listo",
  falta: "bg-aviso",
  duda: "bg-aviso",
  borrosa: "bg-aviso",
  error: "bg-aviso",
  chueco: "bg-aviso",
  tapado: "bg-hueco",
  sinred: "bg-hueco",
  tope: "bg-hueco",
};
/** Konti con un gesto. Sin `plain` va recortado sobre un fondo de color. Es decorativo. */
export function Mascota({ gesto, size, plain }: { gesto: Gesto; size: number; plain?: boolean }) {
  const width = plain ? size : size * 1.16;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={`items-center justify-end ${plain ? "" : `overflow-hidden ${backgrounds[gesto] ?? "bg-cielo"}`}`}
      style={plain ? { width: size } : { width: size, height: size, borderRadius: size * 0.34 }}
    >
      <SvgXml xml={gestos[gesto]} width={width} height={(width * 222) / 228} />
    </View>
  );
}
