import { monthInLima, type DocumentRow } from "@repo/receipt";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Aviso, Heading } from "../Aviso";
import { useAccount } from "../core/account";
import { totals, useMonth, useOutbox, useShareMonth } from "../core/documents";
import { capital, count, money, monthName, title, whatIsMissing } from "../format";
import { openReceipt } from "../Tarjetas";
import { Button, Fact, Row, Sheet, T, color, styles } from "../ui";

const reason = (row: DocumentRow) =>
  row.status === "failed"
    ? "Una boleta sin leer"
    : `${title(row)}: ${row.missing.length ? whatIsMissing(row) : "parece repetida"}`;

/** Lo que no irá en el paquete: primero lo que el usuario puede resolver ahora. */
function LeftOut({ rows }: { rows: DocumentRow[] }) {
  const { waiting } = useOutbox();
  const pending = rows.filter((row) => !row.ready);
  const first = pending[0];
  if (!first && !waiting) return null;
  return (
    <View style={[styles.card, { marginTop: 12, backgroundColor: color.aviso }]}>
      <Row
        first
        icon={first ? "ojo" : "subir"}
        bg={color.tarjeta}
        tint={color.textoAviso}
        title={
          pending.length > 1
            ? pending.length + " comprobantes por resolver"
            : first
              ? reason(first)
              : count(waiting, "foto por subir", "fotos por subir")
        }
        detail={
          pending.length > 1
            ? "Resuélvelos antes de enviar"
            : first
              ? "Resuélvelo antes de enviar"
              : "No irán en este envío"
        }
        detailTint={color.textoAviso}
        onPress={() => {
          router.back();
          if (pending.length === 1) openReceipt(first!);
          else router.navigate("/");
        }}
      />
    </View>
  );
}
export default function Enviar() {
  // El mes no cambia aunque la hoja siga abierta a medianoche.
  const [month] = useState(() => monthInLima());
  const { data: rows = [] } = useMonth(month);
  const email = useAccount().data?.accountantEmail;
  const share = useShareMonth(month);
  const { ready, soles, dollars } = totals(rows);
  const name = monthName(month);
  const receipts = count(ready.length, "comprobante", "comprobantes");
  if (share.isPending)
    return (
      <Sheet>
        <Heading
          gesto="leer"
          size={132}
          title="Preparando el Excel"
          text={receipts + ", con sus fotos"}
        />
      </Sheet>
    );
  if (share.isError)
    return (
      <Sheet>
        <Aviso
          gesto="error"
          title="No salió el Excel"
          text="Tus comprobantes siguen guardados. Prueba otra vez."
          main={["Reintentar", () => share.mutate()]}
          other={["Ahora no", () => router.back()]}
        />
      </Sheet>
    );
  if (share.isSuccess)
    return (
      <Sheet>
        <Aviso
          gesto="enviado"
          title={capital(name) + " está listo"}
          // Android no avisa si el archivo llegó a salir.
          text="Revisa que haya salido en la app que elegiste. Si agregas otro comprobante este mes, puedes enviarlo de nuevo."
          main={["Listo", () => router.back()]}
          other={["Enviar otra vez", () => share.mutate()]}
        />
      </Sheet>
    );
  return (
    <Sheet>
      <T accessibilityRole="header" style={[styles.h2, { paddingHorizontal: 6, paddingTop: 8 }]}>
        {capital(name)} para tu contador
      </T>
      <View style={[styles.card, { marginTop: 16, paddingVertical: 4 }]}>
        <Fact first label="Comprobantes" value={String(ready.length)} />
        {(!!soles || !dollars) && <Fact label="Total" value={money(soles)} />}
        {!!dollars && <Fact label="Total en dólares" value={money(dollars, "USD")} />}
      </View>
      <View style={[styles.card, { marginTop: 12 }]}>
        <Row first icon="excel" title="Excel" detail="Todos los datos del mes" />
        <Row icon="galeria" title="Fotos" detail="Una por comprobante" />
      </View>
      <LeftOut rows={rows} />
      <T style={[styles.sub, { textAlign: "center", marginVertical: 14 }]} tint={color.suave}>
        {email ? "Al compartir, elige a " + email : "Por WhatsApp, correo o la app que uses"}
      </T>
      <View style={styles.row}>
        <Button icon="enviar" disabled={!ready.length} onPress={() => share.mutate()}>
          Enviar a mi contador
        </Button>
      </View>
    </Sheet>
  );
}
