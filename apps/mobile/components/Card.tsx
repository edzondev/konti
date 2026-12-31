import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Icon, type IconName } from "./Icon";
import { T } from "./Text";

export function Card({
  children,
  tone = "light",
  className = "",
}: {
  children: ReactNode;
  tone?: keyof typeof tones;
  className?: string;
}) {
  return <View className={`rounded-card ${tones[tone]} ${className}`}>{children}</View>;
}
const tones = { light: "bg-card", warning: "bg-warning", blue: "bg-blue" };

const looks = {
  normal: { box: "bg-neutral", icon: "ink", detail: "muted" },
  blue: { box: "bg-blue-light", icon: "blue", detail: "muted" },
  warning: { box: "bg-warning", icon: "warning", detail: "warning" },
  /** Inside a warning card. */
  highlight: { box: "bg-card", icon: "warning", detail: "warning" },
} as const;
/** Card row with an icon, a title, a detail and something on the right. */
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
  /** The detail invites the user to tap the row, such as "Agregar". */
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
        className={`min-h-[76px] flex-1 flex-row items-center gap-2.5 border-line py-2.5 ${first ? "" : "border-t"}`}
      >
        <View className="flex-1 gap-px">
          <T weight="strong" numberOfLines={1}>
            {title}
          </T>
          <T size="sub" tint={inviting ? "blue" : detailTint}>
            {detail}
          </T>
        </View>
        {right ?? (onPress && <Icon name="forward" tint="gray" size={18} />)}
      </View>
    </Pressable>
  );
}
/** Read-only fact: name on the left and value on the right. */
export function Fact({ label, value, first }: { label: string; value: string; first?: boolean }) {
  return (
    <View
      className={`mx-5 min-h-[50px] flex-row items-center gap-3 border-line py-2 ${first ? "" : "border-t"}`}
    >
      <T tint="muted">{label}</T>
      <T weight="strong" className="flex-1 text-right">
        {value}
      </T>
    </View>
  );
}
