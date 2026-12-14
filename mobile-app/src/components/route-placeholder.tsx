import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

export default function RoutePlaceholder({ title }: { title: string }) {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-white">
      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        className="flex-row items-center gap-2 p-6"
      >
        <Ionicons name="arrow-back" size={20} color="#0a1122" />
        <Text className="text-base text-primary">Back</Text>
      </Pressable>
      <View className="flex-1 items-center justify-center">
        <Text className="text-2xl font-bold text-primary">{title}</Text>
        <Text className="mt-2 text-zinc-500">Content coming soon.</Text>
      </View>
    </SafeAreaView>
  );
}
