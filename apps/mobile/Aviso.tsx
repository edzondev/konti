import type { ReactNode } from "react";
import { View } from "react-native";
import { Mascota } from "./Mascota";
import type { Gesto } from "./gestos";
import { Button, T, color, styles } from "./ui";

/** El gesto, el título y la frase que abren una hoja. */
export function Heading({
  gesto,
  size = 96,
  title,
  text,
  children,
}: {
  gesto: Gesto;
  size?: number;
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <View style={{ alignItems: "center", paddingTop: 10, paddingHorizontal: 8, gap: 6 }}>
      <Mascota gesto={gesto} size={size} />
      <T
        accessibilityRole="header"
        accessibilityLiveRegion="polite"
        style={[styles.h2, { textAlign: "center", marginTop: 10 }]}
      >
        {title}
      </T>
      {children}
      {text && (
        <T tint={color.suave} style={{ textAlign: "center", maxWidth: 330, lineHeight: 24 }}>
          {text}
        </T>
      )}
    </View>
  );
}

type Action = [label: string, onPress: () => void];
/** La hoja de aviso o error: cambia el gesto, el texto y los botones. */
export function Aviso({
  main,
  other,
  busy,
  ...heading
}: {
  gesto: Gesto;
  title: string;
  text: string;
  main: Action;
  other?: Action;
  busy?: boolean;
}) {
  return (
    <>
      <Heading size={132} {...heading} />
      <View style={[styles.row, { gap: 12, marginTop: 28 }]}>
        {other && (
          <Button tone="claro" disabled={busy} onPress={other[1]}>
            {other[0]}
          </Button>
        )}
        <Button disabled={busy} onPress={main[1]}>
          {main[0]}
        </Button>
      </View>
    </>
  );
}
/** Konti de pie sobre una tarjeta: estados vacíos y errores de una pantalla. */
export function Standing({
  gesto,
  title,
  text,
  children,
}: {
  gesto: Gesto;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <View style={{ alignItems: "center", marginTop: 10 }}>
      <Mascota plain gesto={gesto} size={210} />
      <View
        style={[
          styles.card,
          { alignSelf: "stretch", alignItems: "center", padding: 24, paddingTop: 28, gap: 10 },
        ]}
      >
        <T accessibilityRole="header" style={[styles.h2, { textAlign: "center" }]}>
          {title}
        </T>
        <T tint={color.suave} style={{ textAlign: "center", lineHeight: 25 }}>
          {text}
        </T>
        {children && (
          <View style={[styles.row, { alignSelf: "stretch", marginTop: 12 }]}>{children}</View>
        )}
      </View>
    </View>
  );
}
