import { monthInLima } from "@repo/receipt";
import { router, useLocalSearchParams } from "expo-router";
import { Pressable, View } from "react-native";
import { Card } from "../components/Card";
import { Icon } from "../components/Icon";
import { Sheet } from "../components/Sheet";
import { SectionTitle, T, Title } from "../components/Text";
import { useMonths } from "../core/documents";
import { capital, count, monthOnly } from "../format";

/** `ready` is missing only for the current month, when it has nothing yet. */
type Item = { month: string; ready?: number };

function Month({ month, ready, first, chosen }: Item & { first: boolean; chosen: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: chosen }}
      onPress={() => router.dismissTo({ pathname: "/month", params: { month } })}
      className={`mx-5 min-h-15 flex-row items-center gap-2 border-line active:opacity-60 ${first ? "" : "border-t"}`}
    >
      <T weight="strong" tint={chosen ? "blue" : "ink"}>
        {capital(monthOnly(month))}
      </T>
      {chosen && <Icon name="check" tint="blue" size={20} />}
      <T tint="muted" className="flex-1 text-right">
        {ready
          ? count(ready, "comprobante", "comprobantes")
          : ready === 0
            ? "Por resolver"
            : "Sin comprobantes"}
      </T>
    </Pressable>
  );
}
export default function Months() {
  const { month: chosen } = useLocalSearchParams<{ month: string }>();
  const { data = [] } = useMonths();
  const current = monthInLima();
  const months: Item[] = data.some(({ month }) => month === current)
    ? data
    : [{ month: current }, ...data];
  const years = [...new Set(months.map(({ month }) => month.slice(0, 4)))];
  return (
    <Sheet>
      <Title className="px-1.5 pt-2">Elige el mes</Title>
      {years.map((year) => (
        <View key={year} className="mt-2 gap-2">
          <SectionTitle>{year}</SectionTitle>
          <Card>
            {months
              .filter(({ month }) => month.startsWith(year))
              .map((item, i) => (
                <Month key={item.month} {...item} first={!i} chosen={item.month === chosen} />
              ))}
          </Card>
        </View>
      ))}
    </Sheet>
  );
}
