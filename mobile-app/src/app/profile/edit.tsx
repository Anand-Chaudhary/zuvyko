import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import Toast from "react-native-toast-message";

import { getAuthErrorMessage, getProfileImageUrl } from "@/services/api/auth.api";
import { pickImageUpload } from "@/services/image-picker";
import { useAuthStore } from "@/store/auth.store";
import type { AuthUser, ProfileImageUpload } from "@/types/auth.types";

export default function EditProfileRoute() {
  const user = useAuthStore((state) => state.user);
  const fetchProfile = useAuthStore((state) => state.fetchProfile);
  const [isLoading, setIsLoading] = useState(!user);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      return;
    }

    fetchProfile()
      .then(() => setLoadError(null))
      .catch((error: unknown) => setLoadError(getAuthErrorMessage(error)))
      .finally(() => setIsLoading(false));
  }, [fetchProfile, user]);

  if (!user && isLoading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-zinc-50">
        <ActivityIndicator size="large" color="#0a1122" />
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center gap-3 bg-zinc-50 px-8">
        <Text className="text-center text-zinc-600">
          {loadError || "Your profile is unavailable."}
        </Text>
        <Pressable
          onPress={() => {
            setIsLoading(true);
            fetchProfile()
              .then(() => setLoadError(null))
              .catch((error: unknown) =>
                setLoadError(getAuthErrorMessage(error)),
              )
              .finally(() => setIsLoading(false));
          }}
          accessibilityRole="button"
          className="rounded-xl bg-primary px-5 py-3"
        >
          <Text className="font-semibold text-white">Try again</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return <EditProfileForm user={user} />;
}

function EditProfileForm({ user }: { user: AuthUser }) {
  const router = useRouter();
  const updateProfile = useAuthStore((state) => state.updateProfile);
  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [address, setAddress] = useState(user.address ?? "");
  const [profileImage, setProfileImage] =
    useState<ProfileImageUpload | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isPickingImage, setIsPickingImage] = useState(false);

  const handlePickImage = async () => {
    setIsPickingImage(true);
    try {
      const image = await pickImageUpload();
      if (image) {
        setProfileImage(image);
      }
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Couldn't choose a profile photo",
        text2: getAuthErrorMessage(error),
      });
    } finally {
      setIsPickingImage(false);
    }
  };

  const handleSave = async () => {
    if (!firstName.trim() || !lastName.trim()) {
      Toast.show({
        type: "error",
        text1: "First and last names are required",
      });
      return;
    }

    setIsSaving(true);
    try {
      await updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim() || null,
        address: address.trim() || null,
        profileImage: profileImage ?? undefined,
      });
      Toast.show({ type: "success", text1: "Profile updated" });
      router.replace("/profile");
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Couldn't update your profile",
        text2: getAuthErrorMessage(error),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const previewUri = getProfileImageUrl(
    profileImage?.uri ?? user.profileImageUrl,
  );
  const initials = `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`;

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
        <Text className="text-xl font-bold text-primary">Edit profile</Text>
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 20, paddingBottom: 36, gap: 18 }}
        >
          <View className="items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-5">
            <View className="h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-zinc-200">
              {previewUri ? (
                <Image
                  source={{ uri: previewUri }}
                  resizeMode="cover"
                  className="h-full w-full"
                />
              ) : (
                <Text className="text-2xl font-bold text-primary">
                  {initials}
                </Text>
              )}
            </View>
            <Pressable
              onPress={() => void handlePickImage()}
              disabled={isPickingImage || isSaving}
              accessibilityRole="button"
              className="flex-row items-center gap-2 rounded-lg bg-zinc-100 px-4 py-2.5"
            >
              {isPickingImage ? (
                <ActivityIndicator size="small" color="#0a1122" />
              ) : (
                <Ionicons name="camera-outline" size={18} color="#0a1122" />
              )}
              <Text className="font-semibold text-primary">
                {isPickingImage ? "Opening photos..." : "Change photo"}
              </Text>
            </Pressable>
            <Text className="text-center text-xs text-zinc-500">
              JPEG, PNG, WebP, or GIF · up to 5 MB
            </Text>
          </View>

          <ProfileField
            label="First name"
            value={firstName}
            onChangeText={setFirstName}
            placeholder="First name"
          />
          <ProfileField
            label="Last name"
            value={lastName}
            onChangeText={setLastName}
            placeholder="Last name"
          />
          <ProfileField
            label="Email"
            value={user.email}
            onChangeText={() => undefined}
            placeholder="Email"
            editable={false}
          />
          <ProfileField
            label="Phone"
            value={phone}
            onChangeText={setPhone}
            placeholder="Phone number"
            keyboardType="phone-pad"
          />
          <ProfileField
            label="Address"
            value={address}
            onChangeText={setAddress}
            placeholder="Your address"
            multiline
          />

          <Pressable
            onPress={() => void handleSave()}
            disabled={isSaving || isPickingImage}
            accessibilityRole="button"
            className={`mt-2 min-h-14 flex-row items-center justify-center gap-2 rounded-xl bg-primary px-5 ${
              isSaving || isPickingImage ? "opacity-60" : ""
            }`}
          >
            {isSaving ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Ionicons name="save-outline" size={20} color="#ffffff" />
            )}
            <Text className="text-base font-semibold text-white">
              {isSaving ? "Saving..." : "Save changes"}
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ProfileField({
  label,
  value,
  onChangeText,
  placeholder,
  editable = true,
  multiline = false,
  keyboardType = "default",
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  editable?: boolean;
  multiline?: boolean;
  keyboardType?: "default" | "phone-pad";
}) {
  return (
    <View className="gap-2">
      <Text className="text-sm font-semibold text-primary">{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#a1a1aa"
        editable={editable}
        keyboardType={keyboardType}
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        className={`rounded-xl border border-zinc-200 px-4 py-3.5 text-base text-primary ${
          editable ? "bg-white" : "bg-zinc-100 text-zinc-500"
        } ${multiline ? "min-h-24" : ""}`}
      />
    </View>
  );
}
