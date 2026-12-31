import type { ReactNode } from "react";
import { ScrollView } from "react-native";

/** Pantalla con desplazamiento. `bar` deja libre el espacio de la barra flotante. */
export function Screen({ children, bar }: { children: ReactNode; bar?: boolean }) {
  return (
    <ScrollView
      className="flex-1 bg-fondo"
      contentContainerClassName={`grow gap-3.5 px-4.5 pt-safe-offset-[18px] ${bar ? "pb-safe-offset-27" : "pb-safe-offset-6"}`}
    >
      {children}
    </ScrollView>
  );
}
