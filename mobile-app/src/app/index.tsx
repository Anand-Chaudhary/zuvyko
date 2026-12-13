import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from 'react-native';

export default function HomeScreen() {
  return (
    <SafeAreaView className="flex-1 items-center justify-center">
      <Text className="text-xl font-semibold">Welcome to the Home Screen!</Text>
    </SafeAreaView>
  );
}