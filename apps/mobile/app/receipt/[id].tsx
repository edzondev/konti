import { monthInLima, type DocumentRow, type Failure } from "@repo/receipt";
import { router, useLocalSearchParams } from "expo-router";
import { useState, type ComponentProps } from "react";
import { View } from "react-native";
import { Notice, Heading, type Action } from "../../components/Notice";
import { Button, Link } from "../../components/Button";
import { Card, Fact } from "../../components/Card";
import { ReceiptForm } from "../../components/ReceiptForm";
import { Amount } from "../../components/Amount";
import { Sheet } from "../../components/Sheet";
import { T, Title } from "../../components/Text";
import { useCorrect, useDocument, useRemove, useRetry } from "../../core/documents";
import type { ReceiptParams } from "../../core/open-receipt";
import { money, monthName, nextMonthName, shortDate, slashed, title, typeName } from "../../format";

type Mode = NonNullable<ReceiptParams["mode"]>;
type Props = { row: DocumentRow; setMode: (mode: Mode) => void };

/** A receipt just taken opens over the camera; any other, over Today or Month. */
function useClose(row: DocumentRow) {
  const { justTaken } = useLocalSearchParams<ReceiptParams>();
  const month = row.issueDate?.slice(0, 7);
  return () =>
    justTaken ? router.dismissTo({ pathname: "/month", params: { month } }) : router.back();
}
const anotherPhoto = (id: string) =>
  router.dismissTo({ pathname: "/camera", params: { replaces: id } });

function Remove({ row, setMode }: Props) {
  const remove = useRemove(row.id);
  const close = useClose(row);
  return (
    <Notice
      pose="doubt"
      title="¿Eliminar este comprobante?"
      text={
        remove.isError
          ? "No se pudo eliminar. Revisa tu conexión y prueba otra vez."
          : "Se borra con su foto y deja de contar en el mes."
      }
      busy={remove.isPending}
      main={["Conservarlo", () => setMode("view")]}
      other={["Eliminar", () => remove.mutate(undefined, { onSuccess: close })]}
    />
  );
}

/** It could not be read. The reason is only known right after trying. */
function Unread({ row, setMode }: Props) {
  const params = useLocalSearchParams<ReceiptParams>();
  const retry = useRetry();
  if (retry.isPending)
    return (
      <Heading
        pose="reading"
        size={132}
        title="Leyendo tu comprobante"
        text="Tarda unos segundos"
      />
    );
  const byHand: Action = ["Llenar a mano", () => setMode("correct")];
  const photo: Action = ["Tomar otra foto", () => anotherPhoto(row.id)];
  const views: Record<Failure, ComponentProps<typeof Notice>> = {
    unreadable: {
      pose: "blurry",
      title: "No se lee la boleta",
      text: "Ponla sobre una mesa, con buena luz y sin dobleces.",
      main: photo,
      other: byHand,
    },
    not_receipt: {
      pose: "doubt",
      title: "No parece una boleta",
      text: "Konti guarda boletas y facturas electrónicas. Si es una, tómale otra foto.",
      main: photo,
      other: ["Eliminar", () => setMode("remove")],
    },
    limit: {
      pose: "limit",
      title: `Se acabaron las lecturas de ${monthName()}`,
      text: `Vuelven el 1 de ${nextMonthName()}. Mientras tanto, Konti sigue leyendo las boletas con código QR.`,
      main: [
        "Acercar al QR",
        () => router.dismissTo({ pathname: "/camera", params: { qr: row.id } }),
      ],
      other: byHand,
    },
    unavailable: {
      pose: "crooked",
      title: "Konti no pudo leerla",
      text: retry.isError
        ? "Revisa tu conexión y prueba otra vez. Tu foto ya está guardada."
        : "Tu foto está bien y ya quedó guardada. Prueba otra vez en un momento.",
      main: ["Reintentar", () => retry.mutate({ id: row.id })],
      other: byHand,
    },
  };
  const failure = retry.data?.failure ?? params.failure ?? "unavailable";
  return <Notice {...views[failure]} />;
}

function Duplicate({ row, setMode }: Props) {
  const correct = useCorrect(row.id);
  const facts = [title(row), shortDate(row.issueDate!), money(row.totalCents!, row.currency)];
  return (
    <Notice
      pose="doubt"
      title="Esta ya la tienes"
      text={
        correct.isError
          ? "No se pudo guardar. Revisa tu conexión y prueba otra vez."
          : `${facts.join(", ")}. Coincide con otra del mismo RUC y número, así que no se suma dos veces.`
      }
      busy={correct.isPending}
      main={["Eliminar la copia", () => setMode("remove")]}
      other={["Guardar igual", () => correct.mutate({ allowDuplicate: true })]}
    />
  );
}

function Detail({ row, setMode, corrected }: Props & { corrected: boolean }) {
  const { justTaken } = useLocalSearchParams<ReceiptParams>();
  const close = useClose(row);
  const month = monthName(row.issueDate!);
  const invoice = row.documentType === "factura";
  const check = justTaken && !corrected && row.extractionSource === "ai";
  return (
    <>
      <Heading
        pose="read"
        title={typeName(row) + " guardada"}
        text={
          check ? (
            <>
              {/* Helps to notice a month or a year that was read wrong. */}
              {!row.issueDate!.startsWith(monthInLima()) && (
                <T weight="strong" size="body">{`Es de ${month}. `}</T>
              )}
              {`Revisa que coincida con tu ${row.documentType}.`}
            </>
          ) : (
            `Cuenta en ${month}.`
          )
        }
      >
        <Amount cents={row.totalCents!} currency={row.currency} />
      </Heading>
      <Card className="mt-5.5 pt-1.5">
        <Title size="h3" className="mx-5 py-3">
          {row.issuerName ?? "Sin nombre del comercio"}
        </Title>
        <Fact label="Tipo" value={typeName(row)} />
        <Fact label="RUC" value={row.issuerRuc!} />
        {invoice && <Fact label="RUC del cliente" value={row.buyerDoc!} />}
        <Fact label="Serie y número" value={row.documentNumber!} />
        <Fact label="Fecha" value={slashed(row.issueDate!)} />
        {invoice ? (
          <Fact label="IGV" value={money(row.igvCents!, row.currency)} />
        ) : (
          <Fact label="DNI en la boleta" value={row.buyerDoc ?? "No aparece"} />
        )}
        <View className="items-center border-t border-line py-1">
          <Link onPress={() => setMode("correct")}>Corregir datos</Link>
        </View>
      </Card>
      <View className="mt-2 items-center">
        <Link quiet onPress={() => setMode("remove")}>
          Eliminar comprobante
        </Link>
      </View>
      <View className="flex-row gap-3">
        {justTaken && (
          <Button tone="light" icon="camera" className="flex-1" onPress={() => router.back()}>
            Otra foto
          </Button>
        )}
        <Button className="flex-1" onPress={close}>
          Listo
        </Button>
      </View>
    </>
  );
}

function Receipt({ row }: { row: DocumentRow }) {
  const params = useLocalSearchParams<ReceiptParams>();
  const [mode, setMode] = useState<Mode>(params.mode ?? "view");
  const [corrected, setCorrected] = useState(false);
  const close = useClose(row);
  if (mode === "remove") return <Remove row={row} setMode={setMode} />;
  if (mode === "correct" || (row.status === "ready" && row.missing.length))
    return (
      <ReceiptForm
        row={row}
        saved={(next) => {
          if (next.missing.length) return close();
          setCorrected(true);
          setMode("view");
        }}
      />
    );
  if (row.status === "failed") return <Unread row={row} setMode={setMode} />;
  if (row.duplicateOfId) return <Duplicate row={row} setMode={setMode} />;
  return <Detail row={row} setMode={setMode} corrected={corrected} />;
}

export default function ReceiptScreen() {
  const { id } = useLocalSearchParams<ReceiptParams>();
  const { data: row, isError, refetch, isFetching } = useDocument(id);
  return (
    <Sheet>
      {row ? (
        <Receipt row={row} />
      ) : isError ? (
        <Notice
          pose="error"
          title="No pudimos abrirla"
          text="Sigue guardada. Inténtalo otra vez en un momento."
          busy={isFetching}
          main={["Intentar de nuevo", () => void refetch()]}
        />
      ) : (
        <Heading pose="reading" size={132} title="Buscando tu comprobante" />
      )}
    </Sheet>
  );
}
