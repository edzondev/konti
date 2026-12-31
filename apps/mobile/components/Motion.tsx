import type { ReactNode } from "react";
import Animated, { cubicBezier, useReducedMotion } from "react-native-reanimated";

const easeOut = cubicBezier(0.23, 1, 0.32, 1);
/** The movements of the design ("Cómo se mueve Konti"). */
const motions = {
  /** The pose of a result, without bouncing. */
  appear: {
    animationName: { from: { opacity: 0, transform: [{ scale: 0.9 }] } },
    animationDuration: 200,
    animationDelay: 180,
    animationTimingFunction: easeOut,
    animationFillMode: "backwards",
  },
  /** Konti peeking in on the welcome screen. */
  rise: {
    animationName: { from: { transform: [{ translateY: "100%" }] } },
    animationDuration: 520,
    animationTimingFunction: cubicBezier(0.32, 0.72, 0, 1),
  },
  /** While loading. */
  pulse: {
    animationName: { to: { opacity: 0.55 } },
    animationDuration: 1400,
    animationTimingFunction: "ease-in-out",
    animationIterationCount: "infinite",
    animationDirection: "alternate",
  },
  /** Travels its own height, for as long as the reading takes. */
  scan: {
    animationName: { to: { transform: [{ translateY: "100%" }] } },
    animationDuration: 1100,
    animationTimingFunction: cubicBezier(0.77, 0, 0.175, 1),
    animationIterationCount: "infinite",
    animationDirection: "alternate",
  },
} as const;
const fade = {
  animationName: { from: { opacity: 0 } },
  animationDuration: 200,
  animationTimingFunction: easeOut,
} as const;

/** Moves its content. With reduced motion, entrances become a fade and loops stay still. */
export function Motion({
  name,
  className,
  children,
}: {
  name: keyof typeof motions;
  className?: string;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const loops = "animationIterationCount" in motions[name];
  const style = !reduced ? motions[name] : loops ? undefined : fade;
  return (
    <Animated.View pointerEvents="box-none" className={className} style={style}>
      {children}
    </Animated.View>
  );
}
