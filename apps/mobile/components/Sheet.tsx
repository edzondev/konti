import { BottomSheet, RNHostView, ScrollView } from "@expo/ui";
import { imePadding } from "@expo/ui/jetpack-compose/modifiers";
import { router, usePreventRemove } from "expo-router";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { Platform, View } from "react-native";
import { useResolveClassNames } from "uniwind";

const android = Platform.OS === "android";
// On Android the sheet is a separate window: only Compose knows how much room the keyboard leaves.
const keyboard = android ? [imePadding()] : undefined;
const Scroll = Platform.OS === "ios" ? Fragment : ScrollView;
const matchHeight = { vertical: true };
const closingTime = 250;

/** Content of a route that opens as a sheet. It is as tall as its content and scrolls if it does not fit. */
export function Sheet({ children }: { children: ReactNode }) {
  const { backgroundColor } = useResolveClassNames("bg-background");
  const [leave, setLeave] = useState<() => void>();
  // The route waits for the sheet to finish closing, no matter who navigates.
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
          {/* It stays visible while closing: a second tap would repeat the action. */}
          <View
            pointerEvents={leave ? "none" : "auto"}
            className="bg-background px-4.5 pt-1 pb-4.5"
          >
            {children}
          </View>
        </RNHostView>
      </Scroll>
    </BottomSheet>
  );
}
