import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Icon, type IconName } from "./Icon";
import { T } from "./Text";

export function Card({
  children,
  tone = "claro",
  className = "",
}: {
  children: ReactNode;
  tone?: keyof typeof tones;
  className?: string;
}) {
  return <View className={`rounded-card ${tones[tone]} ${className}`}>{children}</View>;
}
const tones = { claro: "bg-tarjeta", aviso: "bg-aviso", azul: "bg-azul" };

const looks = {
  normal: { box: "bg-neutro", icon: "texto", detail: "suave" },
  azul: { box: "bg-azul-claro", icon: "azul", detail: "suave" },
  aviso: { box: "bg-aviso", icon: "aviso", detail: "aviso" },
  /** Dentro de una tarjeta de aviso. */
  resalta: { box: "bg-tarjeta", icon: "aviso", detail: "aviso" },
} as const;
/** Fila de tarjeta con ícono, título, detalle y algo a la derecha. */
export function Row({
  icon,
  look = "normal",
  title,
  detail,
  inviting,
  right,
  first,
  onPress,
}: {
  icon: IconName;
  look?: keyof typeof looks;
  title: string;
  detail: string;
  /** El detalle invita a tocar la fila, como "Agregar". */
  inviting?: boolean;
  right?: ReactNode;
  first?: boolean;
  onPress?: () => void;
}) {
  const { box, icon: tint, detail: detailTint } = looks[look];
  return (
    <Pressable
      accessibilityRole={onPress && "button"}
      disabled={!onPress}
      onPress={onPress}
      className="flex-row items-center gap-3.5 px-4.5 active:opacity-60"
    >
      <View className={`size-[46px] items-center justify-center rounded-2xl ${box}`}>
        <Icon name={icon} tint={tint} />
      </View>
      <View
        className={`min-h-[76px] flex-1 flex-row items-center gap-2.5 border-linea py-2.5 ${first ? "" : "border-t"}`}
      >
        <View className="flex-1 gap-px">
          <T weight="fuerte" numberOfLines={1}>
            {title}
          </T>
          <T size="sub" tint={inviting ? "azul" : detailTint}>
            {detail}
          </T>
        </View>
        {right ?? (onPress && <Icon name="sigue" tint="gris" size={18} />)}
      </View>
    </Pressable>
  );
}
/** Dato de solo lectura: nombre a la izquierda y valor a la derecha. */
export function Fact({ label, value, first }: { label: string; value: string; first?: boolean }) {
  return (
    <View
      className={`mx-5 min-h-[50px] flex-row items-center gap-3 border-linea py-2 ${first ? "" : "border-t"}`}
    >
      <T tint="suave">{label}</T>
      <T weight="fuerte" className="flex-1 text-right">
        {value}
      </T>
    </View>
  );
}
