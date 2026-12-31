import type { DocumentRow } from "@repo/receipt";
import { router } from "expo-router";
import { View } from "react-native";
import { Standing } from "../../Aviso";
import { useLastSend, useMonth, useOutbox, usePending, useRetry } from "../../core/documents";
import { capital, count, monthName, title, today, whatIsMissing } from "../../format";
import { Mascota } from "../../Mascota";
import { LoadError, openReceipt, Skeleton } from "../../Tarjetas";
import { Button, Link, RoundButton, Row, Screen, SectionTitle, T, color, styles } from "../../ui";

type Action = [label: string, onPress: () => void];
function Task({
  title,
  text,
  main,
  other,
  busy,
}: {
  title: string;
  text: string;
  main: Action;
  other?: Action;
  busy?: boolean;
}) {
  return (
    <View style={[styles.card, { padding: 20, paddingBottom: 14 }]}>
      <T accessibilityRole="header" style={styles.h3}>
        {title}
      </T>
      <T style={[styles.sub, { marginTop: 3 }]} tint={color.suave}>
        {text}
      </T>
      <View style={[styles.row, { gap: 14, marginTop: 14 }]}>
        <Button small disabled={busy} onPress={main[1]}>
          {main[0]}
        </Button>
        {other && (
          <Link disabled={busy} onPress={other[1]}>
            {other[0]}
          </Link>
        )}
      </View>
    </View>
  );
}
function PendingTask({ row }: { row: DocumentRow }) {
  const retry = useRetry();
  if (row.status === "failed")
    return (
      <Task
        title="Una boleta sin leer"
        text={
          retry.isError
            ? "No se pudo reintentar. Revisa tu conexión y prueba otra vez."
            : "La foto está guardada, pero Konti no pudo leerla."
        }
        busy={retry.isPending}
        main={[
          retry.isPending ? "Leyendo…" : "Reintentar",
          () =>
            retry.mutate(
              { id: row.id },
              {
                onSuccess: ({ id, failure }) =>
                  router.push({
                    pathname: "/comprobante/[id]",
                    params: { id, failure: failure ?? undefined },
                  }),
              },
            ),
        ]}
        other={[
          "Llenar a mano",
          () =>
            router.push({
              pathname: "/comprobante/[id]",
              params: { id: row.id, modo: "corregir" },
            }),
        ]}
      />
    );
  if (row.missing.length)
    return (
      <Task
        title={`${title(row)}: ${whatIsMissing(row)}`}
        text="Por completar. Lo demás ya está guardado."
        main={["Completar", () => openReceipt(row)]}
      />
    );
  return (
    <Task
      title={`${title(row)}: parece repetida`}
      text="Coincide con otra que ya tienes. No se suma dos veces."
      main={["Revisar", () => openReceipt(row)]}
    />
  );
}
function UpToDate({ rows }: { rows: DocumentRow[] }) {
  const month = monthName();
  const { data: sentAt } = useLastSend();
  // Si se agregó algo después del último envío, conviene volver a enviarlo.
  const sent = !!sentAt && rows.every((row) => row.createdAt <= sentAt);
  return (
    <View style={{ marginTop: 6 }}>
      <View style={{ alignItems: "flex-end", paddingRight: 14, marginTop: -30 }}>
        <Mascota plain gesto="aldia" size={150} />
      </View>
      <View style={{ backgroundColor: color.azul, borderRadius: 28, padding: 20, paddingTop: 24 }}>
        <T accessibilityRole="header" tint={color.tarjeta} style={styles.h2}>
          {capital(month)} está al día
        </T>
        <T tint="#E1E8FC" style={{ marginTop: 4 }}>
          {sent ? `Ya compartiste ${month} con tu contador.` : "Ya puedes enviarlo a tu contador."}
        </T>
        {!sent && (
          <View style={[styles.row, { marginTop: 20 }]}>
            <Button tone="claro" icon="enviar" onPress={() => router.push("/enviar")}>
              Enviar a mi contador
            </Button>
          </View>
        )}
      </View>
    </View>
  );
}
function Content() {
  const pending = usePending();
  const month = useMonth();
  const { waiting, rejected, discard } = useOutbox();
  if (pending.isPending || month.isPending) return <Skeleton />;
  if (!pending.data || !month.data)
    return (
      <LoadError
        retry={() => {
          void pending.refetch();
          void month.refetch();
        }}
      />
    );
  const ready = month.data.filter((row) => row.ready);
  const tasks = pending.data.length + (rejected ? 1 : 0);
  const photos = count(waiting, "foto por subir", "fotos por subir");
  if (!tasks && !waiting && !ready.length)
    return (
      <Standing
        gesto="vacio"
        title={`Toma tu primera boleta de ${monthName()}`}
        text="Después de pagar, tómale una foto. Konti la lee, la guarda y la deja lista para tu contador."
      />
    );
  return (
    <>
      {!!tasks && <SectionTitle>Te toca a ti</SectionTitle>}
      {rejected && (
        <Task
          title="Una foto no se pudo guardar"
          text="Tiene que ser JPG, PNG o WebP, de hasta 10 MB."
          main={["Tomar otra", () => router.push("/camara")]}
          other={["Descartar", () => discard(rejected)]}
        />
      )}
      {pending.data.map((row) => (
        <PendingTask key={row.id} row={row} />
      ))}
      {!tasks && !!waiting && (
        <Standing
          gesto="porsubir"
          title={photos}
          text="Están guardadas en tu celular. Konti las sube cuando abras la app con conexión."
        />
      )}
      {!tasks && !waiting && <UpToDate rows={ready} />}
      {(!!ready.length || (!!tasks && !!waiting)) && (
        <>
          <SectionTitle>Konti se encarga</SectionTitle>
          <View style={styles.card}>
            {!!tasks && !!waiting && (
              <Row
                first
                icon="subir"
                bg={color.azulClaro}
                tint={color.azul}
                title={photos}
                detail="Al abrir la app con conexión"
              />
            )}
            {!!ready.length && (
              <Row
                first={!tasks || !waiting}
                icon="excel"
                title={`Excel de ${monthName()} al día`}
                detail={count(ready.length, "comprobante", "comprobantes")}
              />
            )}
          </View>
        </>
      )}
    </>
  );
}
export default function Hoy() {
  return (
    <Screen bar>
      <View style={[styles.row, { paddingLeft: 6, gap: 12 }]}>
        <View style={{ flex: 1 }}>
          <T accessibilityRole="header" style={styles.h1}>
            Hoy
          </T>
          <T style={styles.sub} tint={color.suave}>
            {capital(today())}
          </T>
        </View>
        <RoundButton icon="persona" label="Perfil" onPress={() => router.push("/perfil")} />
      </View>
      <Content />
    </Screen>
  );
}
