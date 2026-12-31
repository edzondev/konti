import { useRef, useState, type ComponentRef } from "react";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";
import { T } from "./Text";

/** Fila de un formulario: el nombre a la izquierda y lo que se escribe a la derecha. */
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
  /** Falta llenarlo. */
  highlight?: boolean;
  first?: boolean;
  onBlur: () => void;
}) {
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const warn = !!error || highlight;
  const box = warn ? "bg-campo-aviso" : focused ? "bg-campo-activo" : "";
  return (
    <>
      {!first && <View className="mx-5 h-px bg-linea" />}
      <Pressable
        accessible={false}
        onPress={() => field.current?.focus()}
        className={`mx-2 rounded-[20px] px-3 ${box}`}
      >
        <View className="flex-row items-center gap-3">
          <T tint={warn ? "aviso" : focused ? "azul" : "suave"}>{label}</T>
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
            placeholderTextColorClassName={warn ? "accent-texto-aviso" : "accent-pista"}
            className="min-h-[54px] min-w-0 flex-1 p-0 text-right font-sans-semibold text-[17px] text-texto tabular-nums"
          />
        </View>
        {error && (
          <T
            accessibilityRole="alert"
            weight="medio"
            size="nota"
            tint="aviso"
            className="-mt-2 pb-3"
          >
            {error}
          </T>
        )}
      </Pressable>
    </>
  );
}
