import { Text } from "react-native";
import { split } from "../format";
import { T } from "./Text";

/** Una cifra grande, con el símbolo y los céntimos en gris. */
export function Monto({
  cents,
  currency,
  size = "monto",
}: {
  cents: number;
  currency?: "PEN" | "USD";
  size?: "monto" | "mes";
}) {
  const [symbol, whole, rest] = split(cents, currency);
  return (
    <T weight="fuerte" size={size} numberOfLines={1} adjustsFontSizeToFit>
      <Text className="font-sans-medium text-gris">{symbol}</Text>
      {whole}
      <Text className="text-gris">{rest}</Text>
    </T>
  );
}
