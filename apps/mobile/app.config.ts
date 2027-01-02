import type { ExpoConfig } from "expo/config";
const projectId = "2a4640e5-ff57-4106-b9d0-2623bfea9d16";
const config: ExpoConfig = {
  name: "Konti",
  slug: "app-konti",
  version: "2.1.0",
  orientation: "portrait",
  scheme: "appkonti",
  icon: "./assets/images/icon.png",
  owner: "edzondev",
  ios: { bundleIdentifier: "com.konti.app", icon: "./assets/expo.icon" },
  android: {
    package: "com.konti.app",
    adaptiveIcon: {
      backgroundColor: "#1F43B4",
      foregroundImage: "./assets/images/android-icon-foreground.png",
      monochromeImage: "./assets/images/android-icon-monochrome.png",
    },
  },
  experiments: { typedRoutes: true },
  plugins: [
    "expo-router",
    "expo-font",
    "expo-secure-store",
    [
      "expo-splash-screen",
      { image: "./assets/images/splash-icon.png", imageWidth: 160, backgroundColor: "#EEF1F8" },
    ],
    [
      "expo-camera",
      {
        cameraPermission: "Fotografía tus comprobantes con Konti.",
        recordAudioAndroid: false,
        microphonePermission: false,
      },
    ],
    [
      "expo-image-picker",
      { photosPermission: "Elige la foto de tu comprobante.", microphonePermission: false },
    ],
  ],
  extra: { eas: { projectId } },
  runtimeVersion: { policy: "appVersion" },
  updates: { url: "https://u.expo.dev/" + projectId },
};
export default config;
