import type { ReactNode } from "react";
import { View } from "react-native";
import { Button } from "./Button";
import { Card } from "./Card";
import type { Gesto } from "./gestos";
import { Mascota } from "./Mascota";
import { T, Title } from "./Text";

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
  text?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <View className="items-center gap-1.5 px-2 pt-2.5">
      <Mascota gesto={gesto} size={size} />
      <Title accessibilityLiveRegion="polite" className="mt-2.5 text-center">
        {title}
      </Title>
      {children}
      {text && (
        <T size="parrafo" tint="suave" className="max-w-[330px] text-center">
          {text}
        </T>
      )}
    </View>
  );
}

export type Action = [label: string, onPress: () => void];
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
      <View className="mt-7 flex-row gap-3">
        {other && (
          <Button tone="claro" className="flex-1" disabled={busy} onPress={other[1]}>
            {other[0]}
          </Button>
        )}
        <Button className="flex-1" disabled={busy} onPress={main[1]}>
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
    <View className="mt-2.5 items-center">
      <Mascota plain gesto={gesto} size={210} />
      <Card className="gap-2.5 self-stretch px-6 pt-7 pb-6">
        <Title className="text-center">{title}</Title>
        <T size="parrafo" tint="suave" className="text-center">
          {text}
        </T>
        {children}
      </Card>
    </View>
  );
}
/** Lo que muestran Hoy y Mes si no se pudo consultar la API. */
export function LoadError({ retry }: { retry: () => void }) {
  return (
    <Standing
      gesto="error"
      title="No pudimos cargar tus boletas"
      text="Siguen guardadas. Inténtalo otra vez en un momento."
    >
      <Button className="mt-3" onPress={retry}>
        Intentar de nuevo
      </Button>
    </Standing>
  );
}
