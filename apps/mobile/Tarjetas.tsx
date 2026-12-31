import type { DocumentRow } from "@repo/receipt";
import { router } from "expo-router";
import { View } from "react-native";
import { Standing } from "./Aviso";
import { Button, color, styles } from "./ui";

export const openReceipt = (row: DocumentRow) =>
  router.push({ pathname: "/comprobante/[id]", params: { id: row.id } });

/** Lo que muestran Hoy y Mes si no se pudo consultar la API. */
export function LoadError({ retry }: { retry: () => void }) {
  return (
    <Standing
      gesto="error"
      title="No pudimos cargar tus boletas"
      text="Siguen guardadas. Inténtalo otra vez en un momento."
    >
      <Button onPress={retry}>Intentar de nuevo</Button>
    </Standing>
  );
}
function Bone({ width, height }: { width: number | `${number}%`; height: number }) {
  return <View style={{ width, height, borderRadius: height / 2, backgroundColor: color.hueco }} />;
}
export function Skeleton() {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Cargando tus boletas"
      style={{ gap: 14 }}
    >
      <View style={[styles.card, { height: 164, padding: 22, gap: 12 }]}>
        <Bone width="62%" height={18} />
        <Bone width="88%" height={14} />
        <View style={{ marginTop: "auto" }}>
          <Bone width={150} height={48} />
        </View>
      </View>
      <View style={[styles.card, { paddingHorizontal: 18 }]}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[styles.row, { height: 76, gap: 14 }]}>
            <View
              style={{ width: 46, height: 46, borderRadius: 16, backgroundColor: color.hueco }}
            />
            <View style={{ flex: 1, gap: 9 }}>
              <Bone width="58%" height={15} />
              <Bone width="78%" height={12} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}
