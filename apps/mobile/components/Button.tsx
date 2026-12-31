import { Pressable } from "react-native";
import { Icon, type IconName } from "./Icon";
import { T } from "./Text";

const tones = {
  azul: { box: "bg-azul", content: "claro" },
  noche: { box: "bg-noche", content: "claro" },
  claro: { box: "bg-tarjeta", content: "texto" },
  apagado: { box: "bg-apagado", content: "suave" },
} as const;
export function Button({
  children,
  onPress,
  tone = "azul",
  icon,
  disabled,
  small,
  className = "",
}: {
  children: string;
  onPress: () => void;
  tone?: "azul" | "noche" | "claro";
  icon?: IconName;
  disabled?: boolean;
  /** El de las tarjetas de Hoy: más bajo y del ancho de su texto. */
  small?: boolean;
  className?: string;
}) {
  const { box, content } = tones[disabled ? "apagado" : tone];
  const size = small ? "min-h-12 px-5" : "min-h-[58px] px-4";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`flex-row items-center justify-center gap-2.5 rounded-full active:scale-[0.97] ${size} ${box} ${className}`}
    >
      {icon && <Icon name={icon} tint={content} size={22} />}
      <T weight="fuerte" tint={content} className="shrink text-center">
        {children}
      </T>
    </Pressable>
  );
}
/** Acción secundaria, solo texto. `quiet` es la que no conviene destacar, como eliminar. */
export function Link({
  children,
  onPress,
  disabled,
  quiet,
}: {
  children: string;
  onPress: () => void;
  disabled?: boolean;
  quiet?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      className="min-h-12 justify-center px-1.5 active:opacity-60 disabled:opacity-60"
    >
      <T weight="fuerte" size={quiet ? "sub" : "base"} tint={quiet ? "suave" : "azul"}>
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
      className="size-12 items-center justify-center rounded-full bg-tarjeta active:opacity-60"
    >
      <Icon name={icon} />
    </Pressable>
  );
}
