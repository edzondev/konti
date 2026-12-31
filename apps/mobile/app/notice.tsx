import { useMutation } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import type { ComponentProps } from "react";
import { Notice } from "../components/Notice";
import { Sheet } from "../components/Sheet";
import { deleteAccount, useUser } from "../core/account";
import { useDocument } from "../core/documents";
import { money, shortDate, title } from "../format";

type Props = ComponentProps<typeof Notice>;
type Kind = "deleteAccount" | "repeated" | "offline" | "noResponse" | "rejected" | "noSpace";
const back = () => router.back();
const toToday = () => router.dismissTo("/");

function DeleteAccount() {
  const user = useUser();
  const remove = useMutation({ mutationFn: () => deleteAccount(user!.id) });
  return (
    <Notice
      pose="doubt"
      title="¿Borrar tu cuenta?"
      text={
        remove.isError
          ? "No se pudo borrar. Revisa tu conexión y prueba otra vez."
          : "Se borran tus boletas y sus fotos. No se puede deshacer."
      }
      busy={remove.isPending}
      main={["Conservarla", back]}
      other={["Borrar cuenta", () => remove.mutate()]}
    />
  );
}
function Repeated({ id }: { id: string }) {
  const { data: row } = useDocument(id);
  const facts = row && [
    title(row),
    row.issueDate && shortDate(row.issueDate),
    row.totalCents !== null && money(row.totalCents, row.currency),
  ];
  return (
    <Notice
      pose="doubt"
      title="Esta ya la tienes"
      text={[facts?.filter(Boolean).join(", "), "No se suma dos veces."].filter(Boolean).join(". ")}
      main={["Ver la boleta", () => router.replace({ pathname: "/receipt/[id]", params: { id } })]}
      other={["Otra foto", back]}
    />
  );
}
const kept: Record<Exclude<Kind, "deleteAccount" | "repeated">, Props> = {
  offline: {
    pose: "offline",
    title: "Guardada en tu celular",
    text: "No hay internet. Konti la sube cuando abras la app con conexión.",
    main: ["Listo", toToday],
    other: ["Otra foto", back],
  },
  noResponse: {
    pose: "toUpload",
    title: "Guardada en tu celular",
    text: "Konti no responde en este momento. La sube cuando vuelvas a abrir la app.",
    main: ["Listo", toToday],
    other: ["Otra foto", back],
  },
  rejected: {
    pose: "blurry",
    title: "Esa foto no se puede guardar",
    text: "Usa una foto JPG, PNG o WebP de hasta 10 MB.",
    main: ["Otra foto", back],
    other: ["Ir a Hoy", toToday],
  },
  noSpace: {
    pose: "error",
    title: "No se guardó la foto",
    text: "Revisa que tu celular tenga espacio libre y prueba otra vez.",
    main: ["Otra foto", back],
  },
};
export default function NoticeRoute() {
  const { kind, id } = useLocalSearchParams<{ kind: Kind; id: string }>();
  return (
    <Sheet>
      {kind === "deleteAccount" ? (
        <DeleteAccount />
      ) : kind === "repeated" ? (
        <Repeated id={id} />
      ) : (
        <Notice {...kept[kind]} />
      )}
    </Sheet>
  );
}
