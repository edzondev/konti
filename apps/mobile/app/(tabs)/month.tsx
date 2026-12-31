import { monthInLima, type DocumentRow } from "@repo/receipt";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { Pressable, View } from "react-native";
import { LoadError, Standing } from "../../components/Notice";
import { Button } from "../../components/Button";
import { Card, Row } from "../../components/Card";
import { Icon } from "../../components/Icon";
import { Amount } from "../../components/Amount";
import { Screen } from "../../components/Screen";
import { Skeleton } from "../../components/Skeleton";
import { SectionTitle, T, Title } from "../../components/Text";
import { totals, useMonth, useMonths } from "../../core/documents";
import { openReceipt } from "../../core/open-receipt";
import { count, money, monthName, monthTitle, shortDate, title, typeName } from "../../format";

const status = (row: DocumentRow) =>
  row.ready
    ? typeName(row)
    : row.status === "failed"
      ? "Toca para resolverla"
      : row.missing.length
        ? "Por completar"
        : "Parece repetida";

function Item({ row, first }: { row: DocumentRow; first: boolean }) {
  const { ready, totalCents, currency, issueDate } = row;
  return (
    <Row
      first={first}
      icon={ready ? "receipt" : "alert"}
      look={ready ? "normal" : "warning"}
      title={row.status === "failed" ? "Boleta sin leer" : title(row)}
      detail={status(row)}
      onPress={() => openReceipt({ id: row.id })}
      right={
        <View className="items-end gap-px">
          <T weight="strong">{totalCents === null ? "S/\u00a0?" : money(totalCents, currency)}</T>
          <T size="sub" tint="muted">
            {issueDate ? shortDate(issueDate) : "Sin fecha"}
          </T>
        </View>
      }
    />
  );
}
function Content({ month }: { month: string }) {
  const { data: rows, isPending, refetch } = useMonth(month);
  const current = month === monthInLima();
  if (isPending) return <Skeleton />;
  if (!rows) return <LoadError retry={() => void refetch()} />;
  // The last receipt of that month was deleted or moved to another date.
  if (!rows.length && !current) return <Redirect href="/month" />;
  if (!rows.length)
    return (
      <Standing
        pose="doubt"
        title="Todavía no hay nada"
        text="Aquí verás lo que gastas en el mes y cada comprobante."
      />
    );
  const { ready, soles, dollars } = totals(rows);
  const onlyDollars = !soles && !!dollars;
  return (
    <>
      <View className="items-center gap-2 pt-7.5 pb-4.5">
        <T weight="medium" tint="muted">
          {current ? "Gastaste este mes" : "Gastaste en " + monthName(month)}
        </T>
        <Amount
          size="month"
          cents={onlyDollars ? dollars : soles}
          currency={onlyDollars ? "USD" : "PEN"}
        />
        {!!soles && !!dollars && <T weight="strong">y {money(dollars, "USD")} en dólares</T>}
        <View className="rounded-full bg-well px-3.5 py-1.5">
          <T weight="medium" size="sub">
            {count(ready.length, "comprobante", "comprobantes")}
          </T>
        </View>
      </View>
      <Button
        tone="night"
        icon="share"
        disabled={!ready.length}
        onPress={() => router.push({ pathname: "/send", params: { month } })}
      >
        Enviar a mi contador
      </Button>
      <SectionTitle>Comprobantes</SectionTitle>
      <Card>
        {rows.map((row, i) => (
          <Item key={row.id} row={row} first={!i} />
        ))}
      </Card>
    </>
  );
}
/** The month on screen. It is tappable only if there is another one to go to. */
function Heading({ month }: { month: string }) {
  const { data: months = [] } = useMonths();
  const name = <Title size="h1">{monthTitle(month)}</Title>;
  if (months.every((item) => item.month === month) && month === monthInLima())
    return <View className="mx-1.5">{name}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Elige otro mes"
      onPress={() => router.push({ pathname: "/months", params: { month } })}
      className="mx-1.5 -my-[5px] min-h-12 flex-row items-center gap-2 self-start active:opacity-60"
    >
      {name}
      <Icon name="expand" size={26} />
    </Pressable>
  );
}
export default function MonthScreen() {
  const { month = monthInLima() } = useLocalSearchParams<{ month?: string }>();
  return (
    <Screen bar>
      <Heading month={month} />
      <Content month={month} />
    </Screen>
  );
}
