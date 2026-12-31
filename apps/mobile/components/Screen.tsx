import type { ReactNode } from "react";
import { ScrollView } from "react-native";

/** Scrollable screen. `bar` leaves room for the floating bar. */
export function Screen({ children, bar }: { children: ReactNode; bar?: boolean }) {
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName={`grow gap-3.5 px-4.5 pt-safe-offset-[18px] ${bar ? "pb-safe-offset-27" : "pb-safe-offset-6"}`}
    >
      {children}
    </ScrollView>
  );
}
