import { parseQr } from "@repo/receipt";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Gallery from "expo-image-picker";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Image, Linking, Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { withUniwind } from "uniwind";
import { Aviso } from "../components/Aviso";
import { RoundButton } from "../components/Button";
import { Icon } from "../components/Icon";
import { Mascota } from "../components/Mascota";
import { T } from "../components/Text";
import { useCapture, useRetry } from "../core/documents";
import { openReceipt } from "../core/open-receipt";
import type { Photo, Sent } from "../core/outbox";
import type { Reading as Saved } from "../api";

const Camera = withUniwind(CameraView);

const openNew = ({ id, failure }: Saved) =>
  openReceipt({ id, nueva: "1", failure: failure ?? undefined });
function showResult(sent: Sent) {
  if (sent.kind === "saved") return openNew(sent.row);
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
    <View accessibilityLiveRegion="polite" className="min-h-[114px] flex-row items-center gap-4.5">
      <Mascota gesto="leer" size={88} />
      <View className="flex-1 gap-0.5">
        <T weight="fuerte" size="h3" tint="claro">
          {slow ? "Sigue leyendo tu boleta" : "Leyendo tu comprobante"}
        </T>
        <T tint="camara">
          {slow
            ? "Está tardando más de lo normal. Tu foto ya está guardada."
            : "Tarda unos segundos"}
        </T>
      </View>
    </View>
  );
}
function NoPermission({ ask }: { ask: () => void }) {
  return (
    <View className="mt-auto rounded-t-[34px] bg-fondo px-4.5 pt-4.5 pb-safe-offset-[18px]">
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
    <View pointerEvents="none" className="absolute inset-0 items-center justify-center pb-40">
      <Svg width={272} height={272} viewBox="0 0 272 272" fill="none">
        <Path
          d="M4 60V32A28 28 0 0 1 32 4H60M212 4H240A28 28 0 0 1 268 32V60M268 212V240A28 28 0 0 1 240 268H212M60 268H32A28 28 0 0 1 4 240V212"
          stroke="white"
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
          onSuccess: openNew,
          onError: () => openReceipt({ id: qr, nueva: "1" }),
          onSettled: () => router.setParams({ qr: undefined }),
        },
      );
  }
  const reading = !!preview || complete.isPending;
  if (permission && !permission.granted && !undetermined)
    return (
      <View className="flex-1 bg-camara">
        <NoPermission
          ask={() => void (permission.canAskAgain ? request() : Linking.openSettings())}
        />
      </View>
    );
  return (
    <View className="flex-1 bg-camara">
      {permission?.granted && (
        <Camera
          ref={camera}
          className="absolute inset-0"
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={focused && !reading ? ({ data }) => scan(data) : undefined}
        />
      )}
      {preview && <Image source={{ uri: preview }} className="absolute inset-0" />}
      {qr && !reading && <QrFrame />}
      <View className="absolute top-safe-offset-[14px] left-5">
        <RoundButton icon="atras" label="Cerrar la cámara" onPress={() => router.back()} />
      </View>
      <View className="absolute inset-x-5 bottom-safe-offset-3 rounded-[34px] bg-camara/88 px-5.5 py-4.5">
        {reading ? (
          <Reading />
        ) : (
          <>
            <T weight="medio" tint="claro" className="text-center">
              {qr ? "Acerca la cámara al código QR" : "Que se vea todo el comprobante"}
            </T>
            <View className="mt-3.5 flex-row items-center justify-between">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Elegir una foto guardada"
                onPress={() => void choose()}
                className="size-[54px] items-center justify-center rounded-[20px] bg-white/16 active:opacity-60"
              >
                <Icon name="galeria" tint="claro" size={25} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tomar foto"
                onPress={() => void shoot()}
                className="size-[78px] rounded-full border-4 border-tarjeta p-2 active:scale-[0.94]"
              >
                <View className="flex-1 rounded-full bg-tarjeta" />
              </Pressable>
              <View className="w-[54px]" />
            </View>
          </>
        )}
      </View>
    </View>
  );
}
