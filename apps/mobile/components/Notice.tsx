import type { ReactNode } from "react";
import { View } from "react-native";
import { Button } from "./Button";
import { Card } from "./Card";
import type { Pose } from "./poses";
import { Mascot } from "./Mascot";
import { Motion } from "./Motion";
import { T, Title } from "./Text";

/** The pose, title and sentence at the top of a sheet. */
export function Heading({
  pose,
  size = 96,
  title,
  text,
  children,
}: {
  pose: Pose;
  size?: number;
  title: string;
  text?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <View className="items-center gap-1.5 px-2 pt-2.5">
      <Motion key={pose} name="appear">
        <Mascot pose={pose} size={size} />
      </Motion>
      <Title accessibilityLiveRegion="polite" className="mt-2.5 text-center">
        {title}
      </Title>
      {children}
      {text && (
        <T size="body" tint="muted" className="max-w-[330px] text-center">
          {text}
        </T>
      )}
    </View>
  );
}

export type Action = [label: string, onPress: () => void];
/** The notice or error sheet: only the pose, the text and the buttons change. */
export function Notice({
  main,
  other,
  busy,
  ...heading
}: {
  pose: Pose;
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
          <Button tone="light" className="flex-1" disabled={busy} onPress={other[1]}>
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
/** Konti standing on a card: a screen's empty states and errors. */
export function Standing({
  pose,
  title,
  text,
  children,
}: {
  pose: Pose;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <View className="mt-2.5 items-center">
      <Mascot plain pose={pose} size={210} />
      <Card className="gap-2.5 self-stretch px-6 pt-7 pb-6">
        <Title className="text-center">{title}</Title>
        <T size="body" tint="muted" className="text-center">
          {text}
        </T>
        {children}
      </Card>
    </View>
  );
}
/** What Today and Month show when the API could not be reached. */
export function LoadError({ retry }: { retry: () => void }) {
  return (
    <Standing
      pose="error"
      title="No pudimos cargar tus boletas"
      text="Siguen guardadas. Inténtalo otra vez en un momento."
    >
      <Button className="mt-3" onPress={retry}>
        Intentar de nuevo
      </Button>
    </Standing>
  );
}
