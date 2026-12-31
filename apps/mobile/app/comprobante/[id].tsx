import type { DocumentRow, Failure } from "@repo/receipt";
import { router, useLocalSearchParams } from "expo-router";
import { useState, type ComponentProps } from "react";
import { View } from "react-native";
import { Aviso, Heading } from "../../Aviso";
import { useCorrect, useDocument, useRemove, useRetry } from "../../core/documents";
import { Formulario } from "../../Formulario";
import { money, monthName, nextMonthName, shortDate, slashed, title, typeName } from "../../format";
import { Button, Fact, Link, Monto, Sheet, T, color, styles } from "../../ui";

type Params = { id: string; nueva?: string; failure?: Failure; modo?: Mode };
type Mode = "ver" | "corregir" | "eliminar";
type Props = { row: DocumentRow; setMode: (mode: Mode) => void };

/** Recién tomado se abre sobre la cámara; si no, sobre Hoy o Mes. */
function useClose() {
  const { nueva } = useLocalSearchParams<Params>();
  return () => (nueva ? router.dismissTo("/mes") : router.back());
}
const anotherPhoto = (id: string) =>
  router.dismissTo({ pathname: "/camara", params: { reemplaza: id } });

function Remove({ row, setMode }: Props) {
  const remove = useRemove(row.id);
  const close = useClose();
  return (
    <Aviso
      gesto="duda"
      title="¿Eliminar este comprobante?"
      text={
        remove.isError
          ? "No se pudo eliminar. Revisa tu conexión y prueba otra vez."
          : "Se borra con su foto y deja de contar en el mes."
      }
      busy={remove.isPending}
      main={["Conservarlo", () => setMode("ver")]}
      other={["Eliminar", () => remove.mutate(undefined, { onSuccess: close })]}
    />
  );
}

/** No se pudo leer. El motivo solo se conoce justo después de intentarlo. */
function Unread({ row, setMode }: Props) {
  const params = useLocalSearchParams<Params>();
  const retry = useRetry();
  if (retry.isPending)
    return (
      <Heading gesto="leer" size={132} title="Leyendo tu comprobante" text="Tarda unos segundos" />
    );
  const byHand = ["Llenar a mano", () => setMode("corregir")] as [string, () => void];
  const photo = ["Tomar otra foto", () => anotherPhoto(row.id)] as [string, () => void];
  const views: Record<Failure, ComponentProps<typeof Aviso>> = {
    unreadable: {
      gesto: "borrosa",
      title: "No se lee la boleta",
      text: "Ponla sobre una mesa, con buena luz y sin dobleces.",
      main: photo,
      other: byHand,
    },
    not_receipt: {
      gesto: "duda",
      title: "No parece una boleta",
      text: "Konti guarda boletas y facturas electrónicas. Si es una, tómale otra foto.",
      main: photo,
      other: ["Eliminar", () => setMode("eliminar")],
    },
    limit: {
      gesto: "tope",
      title: `Se acabaron las lecturas de ${monthName()}`,
      text: `Vuelven el 1 de ${nextMonthName()}. Mientras tanto, Konti sigue leyendo las boletas con código QR.`,
      main: [
        "Acercar al QR",
        () => router.dismissTo({ pathname: "/camara", params: { qr: row.id } }),
      ],
      other: byHand,
    },
    unavailable: {
      gesto: "chueco",
      title: "Konti no pudo leerla",
      text: retry.isError
        ? "Revisa tu conexión y prueba otra vez. Tu foto ya está guardada."
        : "Tu foto está bien y ya quedó guardada. Prueba otra vez en un momento.",
      main: ["Reintentar", () => retry.mutate({ id: row.id })],
      other: byHand,
    },
  };
  const failure = retry.data?.failure ?? params.failure ?? "unavailable";
  return <Aviso {...views[failure]} />;
}

function Duplicate({ row, setMode }: Props) {
  const correct = useCorrect(row.id);
  const facts = [title(row), shortDate(row.issueDate!), money(row.totalCents!, row.currency)];
  return (
    <Aviso
      gesto="duda"
      title="Esta ya la tienes"
      text={
        correct.isError
          ? "No se pudo guardar. Revisa tu conexión y prueba otra vez."
          : `${facts.join(", ")}. Coincide con otra del mismo RUC y número, así que no se suma dos veces.`
      }
      busy={correct.isPending}
      main={["Eliminar la copia", () => setMode("eliminar")]}
      other={["Guardar igual", () => correct.mutate({ allowDuplicate: true })]}
    />
  );
}

function Detail({ row, setMode, corrected }: Props & { corrected: boolean }) {
  const { nueva } = useLocalSearchParams<Params>();
  const close = useClose();
  const invoice = row.documentType === "factura";
  const check = nueva && !corrected && row.extractionSource === "ai";
  return (
    <>
      <Heading
        gesto="leida"
        title={typeName(row) + " guardada"}
        text={
          check
            ? `Revisa que coincida con tu ${row.documentType}.`
            : `Cuenta en ${monthName(row.issueDate!)}.`
        }
      >
        <Monto cents={row.totalCents!} currency={row.currency} />
      </Heading>
      <View style={[styles.card, { marginTop: 22, paddingTop: 6 }]}>
        <T style={[styles.h3, { marginHorizontal: 20, paddingVertical: 12 }]}>
          {row.issuerName ?? "Sin nombre del comercio"}
        </T>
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
        <View style={[styles.line, { alignItems: "center", paddingVertical: 4 }]}>
          <Link onPress={() => setMode("corregir")}>Corregir datos</Link>
        </View>
      </View>
      <View style={{ alignItems: "center", marginTop: 8 }}>
        <Link tint={color.suave} style={styles.sub} onPress={() => setMode("eliminar")}>
          Eliminar comprobante
        </Link>
      </View>
      <View style={[styles.row, { gap: 12 }]}>
        {nueva && (
          <Button tone="claro" icon="camara" onPress={() => router.back()}>
            Otra foto
          </Button>
        )}
        <Button onPress={close}>Listo</Button>
      </View>
    </>
  );
}

function Receipt({ row }: { row: DocumentRow }) {
  const { modo } = useLocalSearchParams<Params>();
  const [mode, setMode] = useState<Mode>(modo ?? "ver");
  const [corrected, setCorrected] = useState(false);
  const close = useClose();
  if (mode === "eliminar") return <Remove row={row} setMode={setMode} />;
  if (mode === "corregir" || (row.status === "ready" && row.missing.length))
    return (
      <Formulario
        row={row}
        saved={(next) => {
          if (next.missing.length) return close();
          setCorrected(true);
          setMode("ver");
        }}
      />
    );
  if (row.status === "failed") return <Unread row={row} setMode={setMode} />;
  if (row.duplicateOfId) return <Duplicate row={row} setMode={setMode} />;
  return <Detail row={row} setMode={setMode} corrected={corrected} />;
}

export default function Comprobante() {
  const { id } = useLocalSearchParams<Params>();
  const { data: row, isError, refetch, isFetching } = useDocument(id);
  return (
    <Sheet>
      {row ? (
        <Receipt row={row} />
      ) : isError ? (
        <Aviso
          gesto="error"
          title="No pudimos abrirla"
          text="Sigue guardada. Inténtalo otra vez en un momento."
          busy={isFetching}
          main={["Intentar de nuevo", () => void refetch()]}
        />
      ) : (
        <Heading gesto="leer" size={132} title="Buscando tu comprobante" />
      )}
    </Sheet>
  );
}
