import type { DocumentRow } from "@repo/receipt";
import { router } from "expo-router";
import { View } from "react-native";
import { LoadError, Standing } from "../../components/Aviso";
import { Button } from "../../components/Button";
import { Card, Row } from "../../components/Card";
import { Monto } from "../../components/Monto";
import { Screen } from "../../components/Screen";
import { Skeleton } from "../../components/Skeleton";
import { SectionTitle, T, Title } from "../../components/Text";
import { totals, useMonth } from "../../core/documents";
import { openReceipt } from "../../core/open-receipt";
import { capital, count, money, monthName, shortDate, title, typeName } from "../../format";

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
      icon={ready ? "recibo" : "ojo"}
      look={ready ? "normal" : "aviso"}
      title={row.status === "failed" ? "Boleta sin leer" : title(row)}
      detail={status(row)}
      onPress={() => openReceipt({ id: row.id })}
      right={
        <View className="items-end gap-px">
          <T weight="fuerte">{totalCents === null ? "S/\u00a0?" : money(totalCents, currency)}</T>
          <T size="sub" tint="suave">
            {issueDate ? shortDate(issueDate) : "Sin fecha"}
          </T>
        </View>
      }
    />
  );
}
function Content() {
  const { data: rows, isPending, refetch } = useMonth();
  if (isPending) return <Skeleton />;
  if (!rows) return <LoadError retry={() => void refetch()} />;
  if (!rows.length)
    return (
      <Standing
        gesto="duda"
        title="Todavía no hay nada"
        text="Aquí verás lo que gastas en el mes y cada comprobante."
      />
    );
  const { ready, soles, dollars } = totals(rows);
  const onlyDollars = !soles && !!dollars;
  return (
    <>
      <View className="items-center gap-2 pt-7.5 pb-4.5">
        <T weight="medio" tint="suave">
          Gastaste este mes
        </T>
        <Monto
          size="mes"
          cents={onlyDollars ? dollars : soles}
          currency={onlyDollars ? "USD" : "PEN"}
        />
        {!!soles && !!dollars && <T weight="fuerte">y {money(dollars, "USD")} en dólares</T>}
        <View className="rounded-full bg-hueco px-3.5 py-1.5">
          <T weight="medio" size="sub">
            {count(ready.length, "comprobante", "comprobantes")}
          </T>
        </View>
      </View>
      <Button
        tone="noche"
        icon="enviar"
        disabled={!ready.length}
        onPress={() => router.push("/enviar")}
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
export default function Mes() {
  return (
    <Screen bar>
      <Title size="h1" className="mx-1.5">
        {capital(monthName())}
      </Title>
      <Content />
    </Screen>
  );
}
