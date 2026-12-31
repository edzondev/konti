import type { DocumentRow } from "@repo/receipt";
import { router } from "expo-router";
import { View } from "react-native";
import { Standing } from "../../Aviso";
import { totals, useMonth } from "../../core/documents";
import { capital, count, money, monthName, shortDate, title, typeName } from "../../format";
import { LoadError, openReceipt, Skeleton } from "../../Tarjetas";
import { Button, Monto, Row, Screen, SectionTitle, T, color, styles } from "../../ui";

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
      bg={ready ? undefined : color.aviso}
      tint={ready ? undefined : color.textoAviso}
      title={row.status === "failed" ? "Boleta sin leer" : title(row)}
      detail={status(row)}
      detailTint={ready ? undefined : color.textoAviso}
      onPress={() => openReceipt(row)}
      right={
        <View style={{ alignItems: "flex-end", gap: 1 }}>
          <T weight="fuerte">{totalCents === null ? "S/\u00a0?" : money(totalCents, currency)}</T>
          <T style={styles.sub} tint={color.suave}>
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
      <View style={{ alignItems: "center", gap: 8, paddingTop: 30, paddingBottom: 18 }}>
        <T weight="medio" tint={color.suave}>
          Gastaste este mes
        </T>
        <Monto
          size={58}
          cents={onlyDollars ? dollars : soles}
          currency={onlyDollars ? "USD" : "PEN"}
        />
        {!!soles && !!dollars && <T weight="fuerte">y {money(dollars, "USD")} en dólares</T>}
        <T
          weight="medio"
          style={[
            styles.sub,
            {
              paddingHorizontal: 14,
              paddingVertical: 6,
              borderRadius: 16,
              overflow: "hidden",
              backgroundColor: "#DFE5F4",
            },
          ]}
        >
          {count(ready.length, "comprobante", "comprobantes")}
        </T>
      </View>
      <View style={styles.row}>
        <Button
          tone="noche"
          icon="enviar"
          disabled={!ready.length}
          onPress={() => router.push("/enviar")}
        >
          Enviar a mi contador
        </Button>
      </View>
      <SectionTitle>Comprobantes</SectionTitle>
      <View style={styles.card}>
        {rows.map((row, i) => (
          <Item key={row.id} row={row} first={!i} />
        ))}
      </View>
    </>
  );
}
export default function Mes() {
  return (
    <Screen bar>
      <T accessibilityRole="header" style={[styles.h1, { marginHorizontal: 6 }]}>
        {capital(monthName())}
      </T>
      <Content />
    </Screen>
  );
}
