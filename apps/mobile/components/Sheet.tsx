import { BottomSheet, RNHostView, ScrollView } from "@expo/ui";
import { imePadding } from "@expo/ui/jetpack-compose/modifiers";
import { router, usePreventRemove } from "expo-router";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { Platform, View } from "react-native";
import { useResolveClassNames } from "uniwind";

const android = Platform.OS === "android";
// En Android la hoja es una ventana aparte: solo Compose sabe cuánto espacio deja el teclado.
const keyboard = android ? [imePadding()] : undefined;
const Scroll = Platform.OS === "ios" ? Fragment : ScrollView;
const matchHeight = { vertical: true };
const closingTime = 250;

/** Contenido de una ruta que se abre como hoja. Mide lo que mide su contenido y, si no cabe, se desplaza. */
export function Sheet({ children }: { children: ReactNode }) {
  const { backgroundColor } = useResolveClassNames("bg-fondo");
  const [leave, setLeave] = useState<() => void>();
  // La ruta espera a que la hoja termine de bajar, sin importar quién navegue.
  usePreventRemove(true, ({ repeat }) => setLeave(() => repeat));
  useEffect(() => {
    if (!leave) return;
    const timer = setTimeout(leave, closingTime);
    return () => clearTimeout(timer);
  }, [leave]);
  return (
    <BottomSheet
      isPresented={!leave}
      onDismiss={() => router.back()}
      containerColor={backgroundColor}
      contentPadding={0}
      modifiers={keyboard}
    >
      <Scroll>
        <RNHostView matchContents={matchHeight}>
          {/* Mientras baja sigue a la vista: un segundo toque repetiría la acción. */}
          <View pointerEvents={leave ? "none" : "auto"} className="bg-fondo px-4.5 pt-1 pb-4.5">
            {children}
          </View>
        </RNHostView>
      </Scroll>
    </BottomSheet>
  );
}
