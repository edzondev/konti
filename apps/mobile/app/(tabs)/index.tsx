import type { DocumentRow } from "@repo/receipt";
import { router } from "expo-router";
import { View } from "react-native";
import { LoadError, Standing, type Action } from "../../components/Aviso";
import { Button, Link, RoundButton } from "../../components/Button";
import { Card, Row } from "../../components/Card";
import { Mascota } from "../../components/Mascota";
import { Screen } from "../../components/Screen";
import { Skeleton } from "../../components/Skeleton";
import { SectionTitle, T, Title } from "../../components/Text";
import { useLastSend, useMonth, useOutbox, usePending, useRetry } from "../../core/documents";
import { openReceipt } from "../../core/open-receipt";
import { capital, count, monthName, title, today, whatIsMissing } from "../../format";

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
    <Card className="px-5 pt-5 pb-3.5">
      <Title size="h3">{title}</Title>
      <T size="sub" tint="suave" className="mt-[3px]">
        {text}
      </T>
      <View className="mt-3.5 flex-row items-center gap-3.5">
        <Button small disabled={busy} onPress={main[1]}>
          {main[0]}
        </Button>
        {other && (
          <Link disabled={busy} onPress={other[1]}>
            {other[0]}
          </Link>
        )}
      </View>
    </Card>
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
                onSuccess: ({ id, failure }) => openReceipt({ id, failure: failure ?? undefined }),
              },
            ),
        ]}
        other={["Llenar a mano", () => openReceipt({ id: row.id, modo: "corregir" })]}
      />
    );
  if (row.missing.length)
    return (
      <Task
        title={`${title(row)}: ${whatIsMissing(row)}`}
        text="Por completar. Lo demás ya está guardado."
        main={["Completar", () => openReceipt({ id: row.id })]}
      />
    );
  return (
    <Task
      title={`${title(row)}: parece repetida`}
      text="Coincide con otra que ya tienes. No se suma dos veces."
      main={["Revisar", () => openReceipt({ id: row.id })]}
    />
  );
}
function UpToDate({ rows }: { rows: DocumentRow[] }) {
  const month = monthName();
  const { data: sentAt } = useLastSend();
  // Si se agregó algo después del último envío, conviene volver a enviarlo.
  const sent = !!sentAt && rows.every((row) => row.createdAt <= sentAt);
  return (
    <View className="mt-1.5">
      <View className="-mt-7.5 items-end pr-3.5">
        <Mascota plain gesto="aldia" size={150} />
      </View>
      <Card tone="azul" className="px-5 pt-6 pb-5">
        <Title tint="claro">{capital(month)} está al día</Title>
        <T tint="cielo" className="mt-1">
          {sent ? `Ya compartiste ${month} con tu contador.` : "Ya puedes enviarlo a tu contador."}
        </T>
        {!sent && (
          <Button
            tone="claro"
            icon="enviar"
            className="mt-5"
            onPress={() => router.push("/enviar")}
          >
            Enviar a mi contador
          </Button>
        )}
      </Card>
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
          <Card>
            {!!tasks && !!waiting && (
              <Row
                first
                icon="subir"
                look="azul"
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
          </Card>
        </>
      )}
    </>
  );
}
export default function Hoy() {
  return (
    <Screen bar>
      <View className="flex-row items-center gap-3 pl-1.5">
        <View className="flex-1">
          <Title size="h1">Hoy</Title>
          <T size="sub" tint="suave">
            {capital(today())}
          </T>
        </View>
        <RoundButton icon="persona" label="Perfil" onPress={() => router.push("/perfil")} />
      </View>
      <Content />
    </Screen>
  );
}
