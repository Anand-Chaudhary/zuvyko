import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Redirect } from "expo-router";
import Toast from "react-native-toast-message";

import { getAuthErrorMessage } from "@/services/api/auth.api";
import { useAuthStore } from "@/store/auth.store";

export default function Index() {
  const restoreSession = useAuthStore((state) => state.restoreSession);
  const [destination, setDestination] = useState<
    "/(tabs)/home" | "/auth/login" | null
  >(null);

  useEffect(() => {
    let active = true;

    const restore = async () => {
      try {
        const hasSession = await restoreSession();
        if (active) {
          setDestination(hasSession ? "/(tabs)/home" : "/auth/login");
        }
      } catch (error) {
        Toast.show({
          type: "error",
          text1: "Couldn't restore your session",
          text2: getAuthErrorMessage(error),
        });
        if (active) {
          setDestination("/auth/login");
        }
      }
    };

    void restore();
    return () => {
      active = false;
    };
  }, [restoreSession]);

  if (destination) {
    return <Redirect href={destination} />;
  }

  return (
    <View className="flex-1 items-center justify-center bg-white">
      <ActivityIndicator size="large" color="#0a1122" />
    </View>
  );
}
