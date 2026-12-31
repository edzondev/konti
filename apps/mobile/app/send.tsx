import { monthInLima, type DocumentRow } from "@repo/receipt";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Notice, Heading } from "../components/Notice";
import { Button } from "../components/Button";
import { Card, Fact, Row } from "../components/Card";
import { Sheet } from "../components/Sheet";
import { T, Title } from "../components/Text";
import { useAccount } from "../core/account";
import { totals, useMonth, useOutbox, useShareMonth } from "../core/documents";
import { count, money, monthTitle, title, whatIsMissing } from "../format";

const reason = (row: DocumentRow) =>
  row.status === "failed"
    ? "Una boleta sin leer"
    : `${title(row)}: ${row.missing.length ? whatIsMissing(row) : "parece repetida"}`;

/** What will be left out of the package, starting with what the user can fix now. */
function LeftOut({ rows }: { rows: DocumentRow[] }) {
  const { waiting } = useOutbox();
  const pending = rows.filter((row) => !row.ready);
  const first = pending[0];
  if (!first && !waiting) return null;
  return (
    <Card tone="warning" className="mt-3">
      <Row
        first
        icon={first ? "alert" : "upload"}
        look="highlight"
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
        onPress={() =>
          pending.length === 1
            ? router.replace({ pathname: "/receipt/[id]", params: { id: first!.id } })
            : router.dismissTo("/")
        }
      />
    </Card>
  );
}
export default function Send() {
  const params = useLocalSearchParams<{ month?: string }>();
  // The month does not change even if the sheet is still open at midnight.
  const [month] = useState(() => params.month ?? monthInLima());
  const { data: rows = [] } = useMonth(month);
  const email = useAccount().data?.accountantEmail;
  const share = useShareMonth(month);
  const { ready, soles, dollars } = totals(rows);
  const name = monthTitle(month);
  const receipts = count(ready.length, "comprobante", "comprobantes");
  if (share.isPending)
    return (
      <Sheet>
        <Heading
          pose="reading"
          size={132}
          title="Preparando el Excel"
          text={receipts + ", con sus fotos"}
        />
      </Sheet>
    );
  if (share.isError)
    return (
      <Sheet>
        <Notice
          pose="error"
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
        <Notice
          pose="sent"
          title={name + " está listo"}
          // Android does not tell whether the file was actually sent.
          text="Revisa que haya salido en la app que elegiste. Si agregas otro comprobante de ese mes, puedes enviarlo de nuevo."
          main={["Listo", () => router.back()]}
          other={["Enviar otra vez", () => share.mutate()]}
        />
      </Sheet>
    );
  return (
    <Sheet>
      <Title className="px-1.5 pt-2">{name} para tu contador</Title>
      <Card className="mt-4 py-1">
        <Fact first label="Comprobantes" value={String(ready.length)} />
        {(!!soles || !dollars) && <Fact label="Total" value={money(soles)} />}
        {!!dollars && <Fact label="Total en dólares" value={money(dollars, "USD")} />}
      </Card>
      <Card className="mt-3">
        <Row first icon="excel" title="Excel" detail="Todos los datos del mes" />
        <Row icon="gallery" title="Fotos" detail="Una por comprobante" />
      </Card>
      <LeftOut rows={rows} />
      <T size="sub" tint="muted" className="my-3.5 text-center">
        {email ? "Al compartir, elige a " + email : "Por WhatsApp, correo o la app que uses"}
      </T>
      <Button icon="share" disabled={!ready.length} onPress={() => share.mutate()}>
        Enviar a mi contador
      </Button>
    </Sheet>
  );
}
