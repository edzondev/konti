import { View } from "react-native";
import { SvgXml } from "react-native-svg";
import { poses, type Pose } from "./poses";

const backgrounds: Partial<Record<Pose, string>> = {
  sent: "bg-success",
  read: "bg-success",
  missing: "bg-warning",
  doubt: "bg-warning",
  blurry: "bg-warning",
  error: "bg-warning",
  crooked: "bg-warning",
  covered: "bg-well",
  offline: "bg-well",
  limit: "bg-well",
};
/** Konti in a pose. Without `plain` it is cropped over a colored background. It is decorative. */
export function Mascot({ pose, size, plain }: { pose: Pose; size: number; plain?: boolean }) {
  const width = plain ? size : size * 1.16;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={`items-center justify-end ${plain ? "" : `overflow-hidden ${backgrounds[pose] ?? "bg-sky"}`}`}
      style={plain ? { width: size } : { width: size, height: size, borderRadius: size * 0.34 }}
    >
      <SvgXml xml={poses[pose]} width={width} height={(width * 222) / 228} />
    </View>
  );
}
