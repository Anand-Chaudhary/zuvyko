import { SafeAreaView } from "react-native-safe-area-context";
import { View, Text } from "react-native";

export default function ExplorePage() {
  return (
    <SafeAreaView className="flex-1 items-center justify-center bg-white">
      <View className="flex-1 items-center justify-center">
        <Text>Explore</Text>
      </View>
    </SafeAreaView>
  );
}