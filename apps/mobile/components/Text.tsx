import { Text, type TextProps } from "react-native";

const sizes = {
  hero: "text-hero",
  month: "text-month",
  amount: "text-amount",
  h1: "text-h1",
  h2: "text-h2",
  h3: "text-h3",
  base: "text-base",
  body: "text-body",
  sub: "text-sub",
  note: "text-note",
  mini: "text-mini",
};
const weights = {
  normal: "font-sans",
  medium: "font-sans-medium",
  strong: "font-sans-semibold",
};
const tints = {
  ink: "text-ink",
  muted: "text-muted",
  gray: "text-gray",
  blue: "text-blue",
  warning: "text-warning-ink",
  light: "text-card",
  sky: "text-sky",
  camera: "text-on-camera",
};
type Props = TextProps & {
  size?: keyof typeof sizes;
  weight?: keyof typeof weights;
  tint?: keyof typeof tints;
};
/** All the text in the app. `className` is only for positioning it. */
export function T({
  size = "base",
  weight = "normal",
  tint = "ink",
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
export function Title({ size = "h2", ...props }: Props & { size?: "hero" | "h1" | "h2" | "h3" }) {
  return <T accessibilityRole="header" weight="strong" size={size} {...props} />;
}
export function SectionTitle({ children }: { children: string }) {
  return (
    <T
      accessibilityRole="header"
      weight="medium"
      size="sub"
      tint="muted"
      className="mx-1.5 mt-2.5 -mb-0.5"
    >
      {children}
    </T>
  );
}
