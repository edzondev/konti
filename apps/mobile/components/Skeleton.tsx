import { View } from "react-native";
import { Card } from "./Card";

const Bone = ({ className }: { className: string }) => (
  <View className={`rounded-full bg-hueco ${className}`} />
);
export function Skeleton() {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Cargando tus boletas"
      className="gap-3.5"
    >
      <Card className="h-41 gap-3 p-5.5">
        <Bone className="h-4.5 w-3/5" />
        <Bone className="h-3.5 w-11/12" />
        <Bone className="mt-auto h-12 w-37.5" />
      </Card>
      <Card className="px-4.5">
        {[0, 1, 2].map((i) => (
          <View key={i} className="h-19 flex-row items-center gap-3.5">
            <View className="size-[46px] rounded-2xl bg-hueco" />
            <View className="flex-1 gap-2.5">
              <Bone className="h-3.5 w-3/5" />
              <Bone className="h-3 w-4/5" />
            </View>
          </View>
        ))}
      </Card>
    </View>
  );
}
