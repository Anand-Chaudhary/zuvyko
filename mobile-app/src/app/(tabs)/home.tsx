import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, View } from 'react-native';

export default function HomeScreen() {
  return (
    <SafeAreaView className="flex-1 bg-white">
      <View className="flex-1 p-5">
        <View className="min-h-20 rounded-3xl bg-primary px-6 py-4">
          <Text className="text-3xl font-bold text-secondary-foreground dark:text-secondary">
            Welcome to Zuvyko
          </Text>
          <Text className="mt-3 text-base text-muted-foreground">
            Your reading journey starts here.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}
