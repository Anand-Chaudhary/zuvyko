import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "react-native";

export default function LoginPage() {
  return (
    <SafeAreaView className="flex-1 items-center justify-center bg-white dark:bg-black">
      <Text className="text-xl font-semibold text-gray-900 dark:text-white">
        Login Page
      </Text>
    </SafeAreaView>
  );
}