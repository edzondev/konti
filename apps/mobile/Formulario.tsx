import { invalid, parseCents, type DocumentRow, type Field, type Receipt } from "@repo/receipt";
import { format, isValid, parse } from "date-fns";
import { useRef, useState, type ComponentRef } from "react";
import { Pressable, TextInput, View, type KeyboardTypeOptions } from "react-native";
import { ApiError } from "./api";
import { Heading } from "./Aviso";
import { useCorrect } from "./core/documents";
import { capital, slashed, whatIsMissing } from "./format";
import { Button, T, color, styles } from "./ui";

type Draft = Record<Exclude<Field, "documentType" | "currency">, string>;
type Key = keyof Draft;

const amount = (cents: number | null) => (cents === null ? "" : (cents / 100).toFixed(2));
const toDraft = (row: DocumentRow): Draft => ({
  issuerName: row.issuerName ?? "",
  issuerRuc: row.issuerRuc ?? "",
  buyerDoc: row.buyerDoc ?? "",
  documentNumber: row.documentNumber ?? "",
  issueDate: row.issueDate ? slashed(row.issueDate) : "",
  totalCents: amount(row.totalCents),
  igvCents: amount(row.igvCents),
});
function toReceipt(draft: Draft, type: Receipt["documentType"], row: DocumentRow): Receipt {
  const text = (key: Key) => draft[key].trim() || null;
  const issueDate = parse(draft.issueDate, "dd/MM/yyyy", new Date());
  return {
    issuerName: text("issuerName"),
    issuerRuc: text("issuerRuc"),
    documentType: type,
    documentNumber: text("documentNumber")?.toUpperCase().replace(/\s/g, "") ?? null,
    // Una fecha a medio escribir ("20/12/20") no se toma por buena.
    issueDate:
      draft.issueDate.length === 10 && isValid(issueDate) ? format(issueDate, "yyyy-MM-dd") : null,
    buyerDoc: text("buyerDoc"),
    currency: row.currency,
    totalCents: parseCents(draft.totalCents),
    igvCents: parseCents(draft.igvCents),
  };
}
type Input = {
  key: Key;
  label: string;
  hint: string;
  keyboard?: KeyboardTypeOptions;
  error: string;
};
function inputs(invoice: boolean, currency: Receipt["currency"]): Input[] {
  const badRuc = "Algún número del RUC no coincide.";
  const unit = currency === "USD" ? "dólares" : "soles";
  return [
    { key: "issuerName", label: "Comercio", hint: "Opcional", error: "" },
    {
      key: "issuerRuc",
      label: "RUC del comercio",
      hint: "11 dígitos",
      keyboard: "number-pad",
      error: badRuc,
    },
    ...(invoice
      ? [
          {
            key: "buyerDoc",
            label: "RUC del cliente",
            hint: "11 dígitos",
            keyboard: "number-pad",
            error: badRuc,
          } as const,
        ]
      : []),
    {
      key: "documentNumber",
      label: "Serie y número",
      hint: invoice ? "F001-1234" : "B001-1234",
      error: `Va así: ${invoice ? "F001" : "B001"}-1234.`,
    },
    {
      key: "issueDate",
      label: "Fecha",
      hint: "dd/mm/aaaa",
      keyboard: "number-pad",
      error: "Va así: 20/12/2026.",
    },
    {
      key: "totalCents",
      label: "Total en " + unit,
      hint: "0.00",
      keyboard: "decimal-pad",
      error: "Escribe un monto mayor que cero.",
    },
    invoice
      ? {
          key: "igvCents",
          label: "IGV en " + unit,
          hint: "0.00",
          keyboard: "decimal-pad",
          error: "No puede ser mayor que el total.",
        }
      : {
          key: "buyerDoc",
          label: "DNI en la boleta",
          hint: "Opcional",
          keyboard: "number-pad",
          error: "El DNI tiene 8 dígitos.",
        },
  ];
}
/** El teclado numérico no tiene "/", así que las barras de la fecha se ponen solas. */
const typed = (key: Key, value: string) =>
  key === "issueDate"
    ? value
        .replace(/\D/g, "")
        .slice(0, 8)
        .replace(/^(\d\d)(\d)/, "$1/$2")
        .replace(/^(\d\d\/\d\d)(\d)/, "$1/$2")
    : value;

/** Completar, corregir y llenar a mano: el mismo formulario y la misma validación. */
export function Formulario({
  row,
  saved,
}: {
  row: DocumentRow;
  saved: (row: DocumentRow) => void;
}) {
  const [base] = useState(() => toDraft(row));
  const [draft, setDraft] = useState(base);
  const [type, setType] = useState(row.documentType === "factura" ? "factura" : "boleta");
  const [wrong, setWrong] = useState<Field[]>([]);
  const correct = useCorrect(row.id);
  const invoice = type === "factura";
  const receipt = toReceipt(draft, invoice ? "factura" : "boleta", row);
  const visible = inputs(invoice, row.currency);
  const changed: Field[] = visible
    .map((input) => input.key)
    .filter((key) => draft[key].trim() !== base[key]);
  if (type !== row.documentType) changed.push("documentType");

  // Al llenar a mano, elegir solo el tipo todavía no guarda nada útil.
  const untouched =
    row.status === "failed" ? changed.every((key) => key === "documentType") : !changed.length;

  function save() {
    // Solo se valida lo que cambia. El IGV depende también del total.
    const check = new Set<Field>(changed);
    if (invoice && draft.igvCents && check.has("totalCents")) check.add("igvCents");
    const bad = invalid(receipt).filter((key) => check.has(key));
    setWrong(bad);
    if (bad.length) return;
    const changes = Object.fromEntries(changed.map((key) => [key, receipt[key]]));
    correct.mutate(changes, { onSuccess: saved });
  }
  const { error } = correct;
  const blank = row.status === "failed";
  const incomplete = !blank && row.missing.length > 0;
  const heading = blank
    ? { title: "Llena los datos", text: `Cópialos tal como aparecen en tu ${type}.` }
    : incomplete
      ? {
          title: capital(whatIsMissing(row)),
          text: `${row.missing.length > 1 ? "Búscalos" : "Búscalo"} en tu ${type}. También puedes seguir después.`,
        }
      : { title: "Corrige los datos", text: `Cambia lo que no coincida con tu ${type}.` };
  return (
    <>
      <Heading
        size={72}
        gesto={wrong.length ? "duda" : "falta"}
        title={heading.title}
        text={wrong.length ? "Hay un dato que no cuadra. Míralo otra vez." : heading.text}
      />
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Tipo de comprobante"
        style={{
          flexDirection: "row",
          padding: 5,
          marginTop: 18,
          borderRadius: 29,
          backgroundColor: color.tarjeta,
        }}
      >
        {(["boleta", "factura"] as const).map((option) => (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ checked: option === type }}
            onPress={() => {
              setType(option);
              setWrong([]);
            }}
            style={{
              flex: 1,
              height: 48,
              borderRadius: 24,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: option === type ? color.azulClaro : "transparent",
            }}
          >
            <T weight="fuerte" tint={option === type ? color.azul : color.suave}>
              {capital(option)}
            </T>
          </Pressable>
        ))}
      </View>
      <View style={[styles.card, { marginTop: 12, paddingVertical: 6 }]}>
        {visible.map((input, i) => (
          <FieldRow
            key={input.key}
            input={input}
            first={!i}
            value={draft[input.key]}
            wrong={wrong.includes(input.key)}
            highlight={incomplete && row.missing.includes(input.key)}
            change={(value) => {
              setDraft({ ...draft, [input.key]: typed(input.key, value) });
              setWrong(wrong.filter((key) => key !== input.key));
            }}
          />
        ))}
      </View>
      {error && (
        <T accessibilityRole="alert" tint={color.textoAviso} style={{ margin: 6, marginTop: 12 }}>
          {error instanceof ApiError && error.status === 422
            ? "Hay un dato que no cuadra. Míralo otra vez."
            : "No se pudo guardar. Revisa tu conexión y prueba otra vez."}
        </T>
      )}
      <View style={[styles.row, { marginTop: 14 }]}>
        <Button disabled={untouched || correct.isPending} onPress={save}>
          Guardar
        </Button>
      </View>
    </>
  );
}
function FieldRow({
  input,
  first,
  value,
  wrong,
  highlight,
  change,
}: {
  input: Input;
  first: boolean;
  value: string;
  wrong: boolean;
  highlight: boolean;
  change: (value: string) => void;
}) {
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const warn = wrong || highlight;
  return (
    <>
      {!first && <View style={[styles.line, { marginHorizontal: 20 }]} />}
      <Pressable
        accessible={false}
        onPress={() => field.current?.focus()}
        style={{
          marginHorizontal: 8,
          paddingHorizontal: 12,
          borderRadius: 20,
          backgroundColor: warn ? "#FFF6E0" : focused ? "#F1F5FE" : "transparent",
        }}
      >
        <View style={[styles.row, { gap: 12 }]}>
          <T tint={warn ? color.textoAviso : focused ? "#2347B8" : color.suave}>{input.label}</T>
          <TextInput
            ref={field}
            accessibilityLabel={input.label}
            accessibilityHint={wrong ? input.error : undefined}
            autoCorrect={false}
            autoCapitalize={
              input.key === "documentNumber"
                ? "characters"
                : input.key === "issuerName"
                  ? "words"
                  : "none"
            }
            keyboardType={input.keyboard}
            placeholder={input.hint}
            placeholderTextColor={warn ? color.textoAviso : "#6F768B"}
            value={value}
            onChangeText={change}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            style={{
              flex: 1,
              minWidth: 0,
              minHeight: 54,
              padding: 0,
              textAlign: "right",
              fontFamily: "InterSemiBold",
              fontSize: 17,
              fontVariant: ["tabular-nums"],
              color: color.texto,
            }}
          />
        </View>
        {wrong && (
          <T
            accessibilityRole="alert"
            weight="medio"
            tint={color.textoAviso}
            style={{ fontSize: 14, lineHeight: 19, marginTop: -8, paddingBottom: 12 }}
          >
            {input.error}
          </T>
        )}
      </Pressable>
    </>
  );
}
