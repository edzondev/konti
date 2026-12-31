import { useState } from "react";
import { Pressable, type PressableProps } from "react-native";
import Animated, { cubicBezier, useReducedMotion } from "react-native-reanimated";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const transition = {
  transitionProperty: "transform",
  transitionDuration: 120,
  transitionTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
} as const;

/** A button that shrinks slightly while pressed. With reduced motion it only dims. */
export function Press(props: Omit<PressableProps, "style" | "onPressIn" | "onPressOut">) {
  const [pressed, setPressed] = useState(false);
  const reduced = useReducedMotion();
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...props}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={
        reduced
          ? { opacity: pressed ? 0.7 : 1 }
          : { ...transition, transform: [{ scale: pressed ? 0.97 : 1 }] }
      }
    />
  );
}
