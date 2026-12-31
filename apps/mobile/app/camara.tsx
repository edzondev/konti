import { parseQr } from "@repo/receipt";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Gallery from "expo-image-picker";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Image, Linking, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Aviso } from "../Aviso";
import { useCapture, useRetry } from "../core/documents";
import type { Photo, Sent } from "../core/outbox";
import { Mascota } from "../Mascota";
import { Icon, RoundButton, T, color, styles } from "../ui";

function openReceipt(id: string, failure?: string | null) {
  router.push({
    pathname: "/comprobante/[id]",
    params: { id, nueva: "1", failure: failure ?? undefined },
  });
}
function showResult(sent: Sent) {
  if (sent.kind === "saved") return openReceipt(sent.row.id, sent.row.failure);
  const params =
    sent.kind === "repeated"
      ? { tipo: "repetida", id: sent.row.id }
      : { tipo: sent.kind === "rejected" ? "rechazada" : sent.status ? "sinrespuesta" : "sinred" };
  router.push({ pathname: "/aviso", params });
}

function Reading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 10_000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <View accessibilityLiveRegion="polite" style={[styles.row, { minHeight: 114, gap: 18 }]}>
      <Mascota gesto="leer" size={88} />
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="fuerte" tint={color.tarjeta} style={{ fontSize: 19, lineHeight: 26 }}>
          {slow ? "Sigue leyendo tu boleta" : "Leyendo tu comprobante"}
        </T>
        <T tint="#C3CAE0">
          {slow
            ? "Está tardando más de lo normal. Tu foto ya está guardada."
            : "Tarda unos segundos"}
        </T>
      </View>
    </View>
  );
}
function NoPermission({ ask }: { ask: () => void }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View
      style={{
        marginTop: "auto",
        padding: 18,
        paddingBottom: bottom + 18,
        borderTopLeftRadius: 34,
        borderTopRightRadius: 34,
        backgroundColor: color.fondo,
      }}
    >
      <Aviso
        gesto="tapado"
        title="Konti no puede ver"
        text="Necesita permiso para usar la cámara. Solo la abre cuando tomas una foto."
        main={["Dar permiso", ask]}
        other={["Ahora no", () => router.back()]}
      />
    </View>
  );
}
/** Esquinas que indican dónde va el código QR. */
function QrFrame() {
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { alignItems: "center", justifyContent: "center", paddingBottom: 160 },
      ]}
    >
      <Svg width={272} height={272} viewBox="0 0 272 272" fill="none">
        <Path
          d="M4 60V32A28 28 0 0 1 32 4H60M212 4H240A28 28 0 0 1 268 32V60M268 212V240A28 28 0 0 1 240 268H212M60 268H32A28 28 0 0 1 4 240V212"
          stroke={color.tarjeta}
          strokeWidth={5}
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
}

/**
 * Toma la foto y la envía. `reemplaza` es un comprobante sin leer que se cambia por la foto nueva;
 * `qr`, uno que se completa solo con acercar la cámara a su código.
 */
export default function Camara() {
  const { reemplaza, qr } = useLocalSearchParams<{ reemplaza?: string; qr?: string }>();
  const { top, bottom } = useSafeAreaInsets();
  const focused = useIsFocused();
  const camera = useRef<CameraView>(null);
  const lastQr = useRef<{ value: string; time: number }>(undefined);
  const [permission, request] = useCameraPermissions();
  const [preview, setPreview] = useState<string>();
  const capture = useCapture();
  const complete = useRetry();
  const undetermined = permission?.status === "undetermined";
  useEffect(() => {
    if (undetermined) void request();
  }, [undetermined, request]);

  function send(photo: Photo) {
    setPreview(photo.uri);
    capture.mutate(
      { ...photo, replaces: reemplaza ?? qr },
      {
        onSuccess(sent) {
          router.setParams({ reemplaza: undefined, qr: undefined });
          showResult(sent);
        },
        // No se pudo ni guardar en el teléfono, por ejemplo si no queda espacio.
        onError: () => router.push({ pathname: "/aviso", params: { tipo: "sinespacio" } }),
        onSettled: () => setPreview(undefined),
      },
    );
  }
  async function shoot() {
    const seen = lastQr.current;
    const photo = await camera.current?.takePictureAsync({ quality: 0.72 });
    if (!photo) return;
    const code = seen && Date.now() - seen.time < 3000 ? seen.value : undefined;
    send({ uri: photo.uri, type: "image/jpeg", qr: code });
  }
  async function choose() {
    const { assets } = await Gallery.launchImageLibraryAsync({
      quality: 0.8,
      mediaTypes: ["images"],
    });
    const image = assets?.[0];
    if (image) send({ uri: image.uri, type: image.mimeType ?? "image/jpeg" });
  }
  function scan(data: string) {
    if (!parseQr(data)) return;
    lastQr.current = { value: data, time: Date.now() };
    if (qr && !complete.isPending)
      complete.mutate(
        { id: qr, qr: data },
        {
          onSuccess: (row) => openReceipt(row.id, row.failure),
          onError: () => openReceipt(qr),
          onSettled: () => router.setParams({ qr: undefined }),
        },
      );
  }
  const reading = !!preview || complete.isPending;
  if (permission && !permission.granted && !undetermined)
    return (
      <View style={{ flex: 1, backgroundColor: "#0B0F1C" }}>
        <NoPermission
          ask={() => void (permission.canAskAgain ? request() : Linking.openSettings())}
        />
      </View>
    );
  return (
    <View style={{ flex: 1, backgroundColor: "#0B0F1C" }}>
      {permission?.granted && (
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={focused && !reading ? ({ data }) => scan(data) : undefined}
        />
      )}
      {preview && <Image source={{ uri: preview }} style={StyleSheet.absoluteFill} />}
      {qr && !reading && <QrFrame />}
      <View style={{ position: "absolute", left: 20, top: top + 14 }}>
        <RoundButton icon="atras" label="Cerrar la cámara" onPress={() => router.back()} />
      </View>
      <View
        style={{
          position: "absolute",
          left: 20,
          right: 20,
          bottom: bottom + 12,
          paddingHorizontal: 22,
          paddingVertical: 18,
          borderRadius: 34,
          backgroundColor: "rgba(11,15,28,0.88)",
        }}
      >
        {reading ? (
          <Reading />
        ) : (
          <>
            <T weight="medio" tint={color.tarjeta} style={{ textAlign: "center" }}>
              {qr ? "Acerca la cámara al código QR" : "Que se vea todo el comprobante"}
            </T>
            <View style={[styles.row, { justifyContent: "space-between", marginTop: 14 }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Elegir una foto guardada"
                onPress={() => void choose()}
                style={{
                  width: 54,
                  height: 54,
                  borderRadius: 20,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: "rgba(255,255,255,0.16)",
                }}
              >
                <Icon name="galeria" tint={color.tarjeta} size={25} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tomar foto"
                onPress={() => void shoot()}
                style={({ pressed }) => ({
                  width: 78,
                  height: 78,
                  padding: 8,
                  borderRadius: 39,
                  borderWidth: 4,
                  borderColor: color.tarjeta,
                  transform: [{ scale: pressed ? 0.94 : 1 }],
                })}
              >
                <View style={{ flex: 1, borderRadius: 31, backgroundColor: color.tarjeta }} />
              </Pressable>
              <View style={{ width: 54 }} />
            </View>
          </>
        )}
      </View>
    </View>
  );
}
