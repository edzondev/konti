import { Text } from "react-native";
import { split } from "../format";
import { T } from "./Text";

/** A large figure, with the symbol and the cents in gray. */
export function Amount({
  cents,
  currency,
  size = "amount",
}: {
  cents: number;
  currency?: "PEN" | "USD";
  size?: "amount" | "month";
}) {
  const [symbol, whole, rest] = split(cents, currency);
  return (
    <T weight="strong" size={size} numberOfLines={1} adjustsFontSizeToFit>
      <Text className="font-sans-medium text-gray">{symbol}</Text>
      {whole}
      <Text className="text-gray">{rest}</Text>
    </T>
  );
}
