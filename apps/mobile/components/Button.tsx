import { Pressable } from "react-native";
import { Icon, type IconName } from "./Icon";
import { T } from "./Text";

const tones = {
  blue: { box: "bg-blue", content: "light" },
  night: { box: "bg-night", content: "light" },
  light: { box: "bg-card", content: "ink" },
  disabled: { box: "bg-disabled", content: "muted" },
} as const;
export function Button({
  children,
  onPress,
  tone = "blue",
  icon,
  disabled,
  small,
  className = "",
}: {
  children: string;
  onPress: () => void;
  tone?: "blue" | "night" | "light";
  icon?: IconName;
  disabled?: boolean;
  /** The one on Today's cards: shorter and as wide as its text. */
  small?: boolean;
  className?: string;
}) {
  const { box, content } = tones[disabled ? "disabled" : tone];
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
      <T weight="strong" tint={content} className="shrink text-center">
        {children}
      </T>
    </Pressable>
  );
}
/** Text-only secondary action. `quiet` is for one that should not stand out, such as deleting. */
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
      <T weight="strong" size={quiet ? "sub" : "base"} tint={quiet ? "muted" : "blue"}>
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
      className="size-12 items-center justify-center rounded-full bg-card active:opacity-60"
    >
      <Icon name={icon} />
    </Pressable>
  );
}
