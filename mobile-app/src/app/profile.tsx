import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import Toast from "react-native-toast-message";

import { getAuthErrorMessage, getProfileImageUrl } from "@/services/api/auth.api";
import { useAuthStore } from "@/store/auth.store";
import { pushApi } from "@/services/api/push.api";

export default function ProfileRoute() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const fetchProfile = useAuthStore((state) => state.fetchProfile);
  const deleteAccount = useAuthStore((state) => state.deleteAccount);
  const [isLoading, setIsLoading] = useState(!user);
  const [error, setError] = useState<string | null>(null);
  const [pushEnabled, setPushEnabled] = useState(true);
  const [isUpdatingPush, setIsUpdatingPush] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  useEffect(() => {
    let active = true;
    fetchProfile()
      .then(() => {
        if (active) {
          setError(null);
        }
      })
      .catch((profileError: unknown) => {
        if (active) {
          setError(getAuthErrorMessage(profileError));
          Toast.show({
            type: "error",
            text1: "Couldn't load your profile",
            text2: getAuthErrorMessage(profileError),
          });
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [fetchProfile]);

  useEffect(() => {
    let active = true;
    pushApi.getSetting()
      .then((setting) => {
        if (active) setPushEnabled(setting.pushEnabled);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const updatePushSetting = async (enabled: boolean) => {
    setIsUpdatingPush(true);
    try {
      const setting = await pushApi.setSetting(enabled);
      setPushEnabled(setting.pushEnabled);
    } catch (pushError) {
      Toast.show({
        type: "error",
        text1: "Couldn't update notifications",
        text2: getAuthErrorMessage(pushError),
      });
    } finally {
      setIsUpdatingPush(false);
    }
  };

  const confirmDeleteAccount = () => {
    Alert.alert(
      "Delete your account?",
      "Your active account, books, messages, and uploaded images will be deleted. A restricted full account record will be retained in archive storage. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete account",
          style: "destructive",
          onPress: () => void handleDeleteAccount(),
        },
      ],
    );
  };

  const handleDeleteAccount = async () => {
    setIsDeletingAccount(true);
    try {
      const message = await deleteAccount();
      Toast.show({
        type: "success",
        text1: "Your account was deleted",
        text2: message,
      });
      router.replace("/auth/login");
    } catch (deleteError) {
      Toast.show({
        type: "error",
        text1: "Couldn't delete your account",
        text2: getAuthErrorMessage(deleteError),
      });
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const profileImageUrl = getProfileImageUrl(user?.profileImageUrl);
  const initials =
    `${user?.firstName[0] ?? ""}${user?.lastName[0] ?? ""}`.toUpperCase();

  return (
    <SafeAreaView className="flex-1 bg-zinc-50" edges={["top"]}>
      <View className="flex-row items-center gap-3 border-b border-zinc-200 bg-white px-5 py-4">
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          className="h-10 w-10 items-center justify-center rounded-full bg-zinc-100"
        >
          <Ionicons name="arrow-back" size={20} color="#0a1122" />
        </Pressable>
        <Text className="text-xl font-bold text-primary">Profile</Text>
      </View>

      {isLoading && !user ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#0a1122" />
        </View>
      ) : user ? (
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 36, gap: 18 }}
        >
          <View className="items-center gap-3 rounded-3xl border border-zinc-200 bg-white px-5 py-7">
            <View className="h-28 w-28 items-center justify-center overflow-hidden rounded-full bg-zinc-200">
              {profileImageUrl ? (
                <Image
                  source={{ uri: profileImageUrl }}
                  resizeMode="cover"
                  className="h-full w-full"
                />
              ) : (
                <Text className="text-3xl font-bold text-primary">
                  {initials || "R"}
                </Text>
              )}
            </View>
            <View className="items-center gap-1">
              <Text className="text-2xl font-bold text-primary">
                {user.firstName} {user.lastName}
              </Text>
              <Text className="text-sm text-zinc-500">{user.email}</Text>
            </View>
            {user.isVerified ? (
              <View className="flex-row items-center gap-1 rounded-full bg-green-50 px-3 py-1.5">
                <Ionicons name="checkmark-circle" size={16} color="#16a34a" />
                <Text className="text-xs font-medium text-green-700">
                  Verified account
                </Text>
              </View>
            ) : null}
          </View>

          <View className="gap-1 rounded-2xl border border-zinc-200 bg-white p-4">
            <ProfileInfo
              icon="mail-outline"
              label="Email"
              value={user.email}
            />
            <ProfileInfo
              icon="call-outline"
              label="Phone"
              value={user.phone || "Not provided"}
            />
            <ProfileInfo
              icon="location-outline"
              label="Address"
              value={user.address || "Not provided"}
            />
            <ProfileInfo
              icon="calendar-outline"
              label="Date of birth"
              value={
                user.dateOfBirth
                  ? new Date(user.dateOfBirth).toLocaleDateString()
                  : "Not provided"
              }
            />
          </View>

          <View className="flex-row items-center justify-between rounded-2xl border border-zinc-200 bg-white px-4 py-3">
            <View className="flex-1 gap-1 pr-4">
              <Text className="text-sm font-semibold text-primary">Push notifications</Text>
              <Text className="text-xs text-zinc-500">
                Swap updates, matches and new messages
              </Text>
            </View>
            <Switch
              value={pushEnabled}
              disabled={isUpdatingPush}
              onValueChange={(enabled) => void updatePushSetting(enabled)}
            />
          </View>

          <Pressable
            onPress={() => router.push("/profile/edit")}
            accessibilityRole="button"
            className="min-h-14 flex-row items-center justify-center gap-2 rounded-xl bg-primary px-5"
          >
            <Ionicons name="create-outline" size={20} color="#ffffff" />
            <Text className="text-base font-semibold text-white">
              Edit profile
            </Text>
          </Pressable>

          <View className="gap-3 rounded-2xl border border-red-200 bg-white p-4">
            <Text className="text-base font-semibold text-red-700">
              Delete account
            </Text>
            <Text className="text-sm text-zinc-600">
              Permanently remove your account and its associated data from
              active systems.
            </Text>
            <Pressable
              onPress={confirmDeleteAccount}
              disabled={isDeletingAccount}
              accessibilityRole="button"
              className={`min-h-12 flex-row items-center justify-center gap-2 rounded-xl border border-red-300 px-5 ${
                isDeletingAccount ? "opacity-60" : ""
              }`}
            >
              {isDeletingAccount ? (
                <ActivityIndicator size="small" color="#b42318" />
              ) : (
                <Ionicons name="trash-outline" size={19} color="#b42318" />
              )}
              <Text className="font-semibold text-red-700">
                {isDeletingAccount ? "Deleting account..." : "Delete account"}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      ) : (
        <View className="flex-1 items-center justify-center gap-3 px-8">
          <Text className="text-center text-zinc-600">
            {error || "Your profile is unavailable."}
          </Text>
          <Pressable
            onPress={() => router.replace("/auth/login")}
            accessibilityRole="button"
            className="rounded-xl bg-primary px-5 py-3"
          >
            <Text className="font-semibold text-white">Go to login</Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

function ProfileInfo({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  return (
    <View className="flex-row items-start gap-3 border-b border-zinc-100 py-3 last:border-b-0">
      <Ionicons name={icon} size={19} color="#71717a" />
      <View className="flex-1 gap-1">
        <Text className="text-xs text-zinc-500">{label}</Text>
        <Text className="text-sm font-medium text-primary">{value}</Text>
      </View>
    </View>
  );
}
