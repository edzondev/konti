import { useRef, useState, type ComponentRef } from "react";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";
import { T } from "./Text";

/** Form row: the name on the left and what the user types on the right. */
export function Field({
  label,
  error,
  highlight,
  first,
  onBlur,
  ...input
}: Omit<TextInputProps, "onBlur"> & {
  label: string;
  error?: string;
  /** Still has to be filled in. */
  highlight?: boolean;
  first?: boolean;
  onBlur: () => void;
}) {
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const warn = !!error || highlight;
  const box = warn ? "bg-field-warning" : focused ? "bg-field-active" : "";
  return (
    <>
      {!first && <View className="mx-5 h-px bg-line" />}
      <Pressable
        accessible={false}
        onPress={() => field.current?.focus()}
        className={`mx-2 rounded-[20px] px-3 ${box}`}
      >
        <View className="flex-row items-center gap-3">
          <T tint={warn ? "warning" : focused ? "blue" : "muted"}>{label}</T>
          <TextInput
            {...input}
            ref={field}
            accessibilityLabel={label}
            accessibilityHint={error}
            autoCorrect={false}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              setFocused(false);
              onBlur();
            }}
            placeholderTextColorClassName={warn ? "accent-warning-ink" : "accent-hint"}
            className="min-h-[54px] min-w-0 flex-1 p-0 text-right font-sans-semibold text-[17px] text-ink tabular-nums"
          />
        </View>
        {error && (
          <T
            accessibilityRole="alert"
            weight="medium"
            size="note"
            tint="warning"
            className="-mt-2 pb-3"
          >
            {error}
          </T>
        )}
      </Pressable>
    </>
  );
}
