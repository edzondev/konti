import { Text, type TextProps } from "react-native";

const sizes = {
  portada: "text-portada",
  mes: "text-mes",
  monto: "text-monto",
  h1: "text-h1",
  h2: "text-h2",
  h3: "text-h3",
  base: "text-base",
  parrafo: "text-parrafo",
  sub: "text-sub",
  nota: "text-nota",
  mini: "text-mini",
};
const weights = {
  normal: "font-sans",
  medio: "font-sans-medium",
  fuerte: "font-sans-semibold",
};
const tints = {
  texto: "text-texto",
  suave: "text-suave",
  gris: "text-gris",
  azul: "text-azul",
  aviso: "text-texto-aviso",
  claro: "text-tarjeta",
  cielo: "text-cielo",
  camara: "text-sobre-camara",
};
type Props = TextProps & {
  size?: keyof typeof sizes;
  weight?: keyof typeof weights;
  tint?: keyof typeof tints;
};
/** Todo el texto de la app. `className` es solo para ubicarlo. */
export function T({
  size = "base",
  weight = "normal",
  tint = "texto",
  className = "",
  ...props
}: Props) {
  return (
    <Text
      {...props}
      className={`tabular-nums ${sizes[size]} ${weights[weight]} ${tints[tint]} ${className}`}
    />
  );
}
export function Title({
  size = "h2",
  ...props
}: Props & { size?: "portada" | "h1" | "h2" | "h3" }) {
  return <T accessibilityRole="header" weight="fuerte" size={size} {...props} />;
}
export function SectionTitle({ children }: { children: string }) {
  return (
    <T
      accessibilityRole="header"
      weight="medio"
      size="sub"
      tint="suave"
      className="mx-1.5 mt-2.5 -mb-0.5"
    >
      {children}
    </T>
  );
}
