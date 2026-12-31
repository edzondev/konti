// Cada ícono se importa de su archivo: desde el índice, Metro mete la librería entera en la app.
import CalendarCheck from "lucide-react-native/icons/calendar-check";
import Camera from "lucide-react-native/icons/camera";
import Check from "lucide-react-native/icons/check";
import ChevronDown from "lucide-react-native/icons/chevron-down";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import CircleAlert from "lucide-react-native/icons/circle-alert";
import CloudUpload from "lucide-react-native/icons/cloud-upload";
import FileText from "lucide-react-native/icons/file-text";
import Image from "lucide-react-native/icons/image";
import Mail from "lucide-react-native/icons/mail";
import ReceiptText from "lucide-react-native/icons/receipt-text";
import Share from "lucide-react-native/icons/share";
import UserRound from "lucide-react-native/icons/user-round";
import { withUniwind } from "uniwind";

const icons = {
  atras: ChevronLeft,
  sigue: ChevronRight,
  abre: ChevronDown,
  elegido: Check,
  ojo: CircleAlert,
  hoy: CalendarCheck,
  recibo: ReceiptText,
  camara: Camera,
  galeria: Image,
  persona: UserRound,
  correo: Mail,
  excel: FileText,
  enviar: Share,
  subir: CloudUpload,
};
export type IconName = keyof typeof icons;

function Glyph({ name, size = 23, color }: { name: IconName; size?: number; color?: string }) {
  const Lucide = icons[name];
  return <Lucide size={size} color={color} strokeWidth={1.8} />;
}
const Styled = withUniwind(Glyph);

const tints = {
  texto: "accent-texto",
  suave: "accent-suave",
  gris: "accent-gris",
  azul: "accent-azul",
  aviso: "accent-texto-aviso",
  claro: "accent-tarjeta",
};
export type Tint = keyof typeof tints;
export function Icon({ tint = "texto", ...props }: { name: IconName; size?: number; tint?: Tint }) {
  return <Styled {...props} colorClassName={tints[tint]} />;
}
