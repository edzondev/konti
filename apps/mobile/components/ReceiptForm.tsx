import {
  invalid,
  parseCents,
  type DocumentRow,
  type Field as Key,
  type Receipt,
} from "@repo/receipt";
import { useForm, useStore } from "@tanstack/react-form";
import { format, isValid, parse } from "date-fns";
import { Pressable, View, type TextInputProps } from "react-native";
import { ApiError } from "../api";
import { useCorrect } from "../core/documents";
import { capital, slashed, whatIsMissing } from "../format";
import { Heading } from "./Notice";
import { Button } from "./Button";
import { Card } from "./Card";
import { Field } from "./Field";
import { T } from "./Text";

type TextKey = Exclude<Key, "documentType" | "currency">;
type Draft = Record<TextKey, string> & { documentType: "boleta" | "factura" };

const amount = (cents: number | null) => (cents === null ? "" : (cents / 100).toFixed(2));
const toDraft = (row: DocumentRow): Draft => ({
  documentType: row.documentType === "factura" ? "factura" : "boleta",
  issuerName: row.issuerName ?? "",
  issuerRuc: row.issuerRuc ?? "",
  buyerDoc: row.buyerDoc ?? "",
  documentNumber: row.documentNumber ?? "",
  issueDate: row.issueDate ? slashed(row.issueDate) : "",
  totalCents: amount(row.totalCents),
  igvCents: amount(row.igvCents),
});
function toReceipt(draft: Draft, currency: Receipt["currency"]): Receipt {
  const text = (key: TextKey) => draft[key].trim() || null;
  const issueDate = parse(draft.issueDate, "dd/MM/yyyy", new Date());
  return {
    issuerName: text("issuerName"),
    issuerRuc: text("issuerRuc"),
    documentType: draft.documentType,
    documentNumber: text("documentNumber")?.toUpperCase().replace(/\s/g, "") ?? null,
    // A half-typed date ("20/12/20") is not accepted.
    issueDate:
      draft.issueDate.length === 10 && isValid(issueDate) ? format(issueDate, "yyyy-MM-dd") : null,
    buyerDoc: text("buyerDoc"),
    currency,
    totalCents: parseCents(draft.totalCents),
    igvCents: parseCents(draft.igvCents),
  };
}

type Input = {
  key: TextKey;
  label: string;
  placeholder: string;
  error: string;
} & Pick<TextInputProps, "keyboardType" | "autoCapitalize">;
function inputs(type: Draft["documentType"], currency: Receipt["currency"]): Input[] {
  const invoice = type === "factura";
  const badRuc = "Algún número del RUC no coincide.";
  const example = invoice ? "F001-1234" : "B001-1234";
  const unit = currency === "USD" ? "dólares" : "soles";
  const client: Input = invoice
    ? {
        key: "buyerDoc",
        label: "RUC del cliente",
        placeholder: "11 dígitos",
        keyboardType: "number-pad",
        error: badRuc,
      }
    : {
        key: "buyerDoc",
        label: "DNI en la boleta",
        placeholder: "Opcional",
        keyboardType: "number-pad",
        error: "El DNI tiene 8 dígitos.",
      };
  const igv: Input = {
    key: "igvCents",
    label: "IGV en " + unit,
    placeholder: "0.00",
    keyboardType: "decimal-pad",
    error: "No puede ser mayor que el total.",
  };
  return [
    {
      key: "issuerName",
      label: "Comercio",
      placeholder: "Opcional",
      autoCapitalize: "words",
      error: "",
    },
    {
      key: "issuerRuc",
      label: "RUC del comercio",
      placeholder: "11 dígitos",
      keyboardType: "number-pad",
      error: badRuc,
    },
    ...(invoice ? [client] : []),
    {
      key: "documentNumber",
      label: "Serie y número",
      placeholder: example,
      autoCapitalize: "characters",
      error: `Va así: ${example}.`,
    },
    {
      key: "issueDate",
      label: "Fecha",
      placeholder: "dd/mm/aaaa",
      keyboardType: "number-pad",
      error: "Va así: 20/12/2026.",
    },
    {
      key: "totalCents",
      label: "Total en " + unit,
      placeholder: "0.00",
      keyboardType: "decimal-pad",
      error: "Escribe un monto mayor que cero.",
    },
    invoice ? igv : client,
  ];
}
/** The visible fields that differ from what is saved. */
function changedFields(draft: Draft, row: DocumentRow): Key[] {
  const saved = toDraft(row);
  const changed: Key[] = inputs(draft.documentType, row.currency)
    .map((input) => input.key)
    .filter((key) => draft[key].trim() !== saved[key]);
  return draft.documentType === row.documentType ? changed : [...changed, "documentType"];
}
/** Only what changes is validated. The IGV also depends on the total. */
function validate(draft: Draft, row: DocumentRow) {
  const check = new Set(changedFields(draft, row));
  if (draft.documentType === "factura" && draft.igvCents && check.has("totalCents"))
    check.add("igvCents");
  const wrong = invalid(toReceipt(draft, row.currency)).filter((key) => check.has(key));
  if (!wrong.length) return;
  const errors = inputs(draft.documentType, row.currency)
    .filter((input) => wrong.includes(input.key))
    .map((input) => [input.key, input.error]);
  return { fields: Object.fromEntries(errors) as Partial<Record<TextKey, string>> };
}
/** The numeric keyboard has no "/", so the date's slashes are added automatically. */
const withSlashes = (value: string) =>
  value
    .replace(/\D/g, "")
    .slice(0, 8)
    .replace(/^(\d\d)(\d)/, "$1/$2")
    .replace(/^(\d\d\/\d\d)(\d)/, "$1/$2");

function TypePicker({
  value,
  change,
}: {
  value: Draft["documentType"];
  change: (value: Draft["documentType"]) => void;
}) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Tipo de comprobante"
      className="mt-4.5 flex-row rounded-full bg-card p-[5px]"
    >
      {(["boleta", "factura"] as const).map((option) => (
        <Pressable
          key={option}
          accessibilityRole="radio"
          accessibilityState={{ checked: option === value }}
          onPress={() => change(option)}
          className={`h-12 flex-1 items-center justify-center rounded-full ${option === value ? "bg-blue-light" : ""}`}
        >
          <T weight="strong" tint={option === value ? "blue" : "muted"}>
            {capital(option)}
          </T>
        </Pressable>
      ))}
    </View>
  );
}

/** Completing, correcting and filling in by hand share one form and one validation. */
export function ReceiptForm({
  row,
  saved,
}: {
  row: DocumentRow;
  saved: (row: DocumentRow) => void;
}) {
  const correct = useCorrect(row.id);
  const form = useForm({
    defaultValues: toDraft(row),
    // An IGV above the total can also be fixed by changing the total, so the error never blocks submit.
    canSubmitWhenInvalid: true,
    validators: { onSubmit: ({ value }) => validate(value, row) },
    onSubmit({ value }) {
      const receipt = toReceipt(value, row.currency);
      const changes = changedFields(value, row).map((key) => [key, receipt[key]]);
      correct.mutate(Object.fromEntries(changes), { onSuccess: saved });
    },
  });
  const type = useStore(form.store, (state) => state.values.documentType);
  const wrong = useStore(form.store, (state) => !state.isFieldsValid);
  const blank = row.status === "failed";
  // When filling in by hand, choosing only the type is not worth saving yet.
  const untouched = useStore(form.store, (state) =>
    changedFields(state.values, row).every((key) => blank && key === "documentType"),
  );
  const incomplete = !blank && row.missing.length > 0;
  const heading = blank
    ? { title: "Llena los datos", text: `Cópialos tal como aparecen en tu ${type}.` }
    : incomplete
      ? {
          title: capital(whatIsMissing(row)),
          text: `${row.missing.length > 1 ? "Búscalos" : "Búscalo"} en tu ${type}. También puedes seguir después.`,
        }
      : { title: "Corrige los datos", text: `Cambia lo que no coincida con tu ${type}.` };
  const mismatch = "Hay un dato que no cuadra. Míralo otra vez.";
  return (
    <>
      <Heading
        size={72}
        pose={wrong ? "doubt" : "missing"}
        title={heading.title}
        text={wrong ? mismatch : heading.text}
      />
      <TypePicker
        value={type}
        change={(value) => {
          form.setFieldValue("documentType", value);
          form.setErrorMap({ onSubmit: { fields: {} } });
        }}
      />
      <Card className="mt-3 py-1.5">
        {inputs(type, row.currency).map(({ key, ...input }, i) => (
          <form.Field key={key} name={key}>
            {(field) => (
              <Field
                {...input}
                first={!i}
                value={field.state.value}
                error={field.state.meta.errors[0]}
                highlight={incomplete && row.missing.includes(key)}
                onBlur={field.handleBlur}
                onChangeText={(value) =>
                  field.handleChange(key === "issueDate" ? withSlashes(value) : value)
                }
              />
            )}
          </form.Field>
        ))}
      </Card>
      {correct.error && (
        <T accessibilityRole="alert" tint="warning" className="mx-1.5 mt-3">
          {correct.error instanceof ApiError && correct.error.status === 422
            ? mismatch
            : "No se pudo guardar. Revisa tu conexión y prueba otra vez."}
        </T>
      )}
      <Button
        className="mt-3.5"
        disabled={untouched || correct.isPending}
        onPress={() => void form.handleSubmit()}
      >
        Guardar
      </Button>
    </>
  );
}
