import { SafeAreaView } from "react-native-safe-area-context";
import {
  ActivityIndicator,
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import {
  ComponentProps,
  ComponentRef,
  ReactNode,
  Ref,
  useEffect,
  useRef,
  useState,
} from "react";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";

import { getAuthErrorMessage } from "@/services/api/auth.api";
import { useAuthStore } from "@/store/auth.store";

type IconName = ComponentProps<typeof Ionicons>["name"];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ICON_IDLE = "#a1a1aa";
const ICON_ACTIVE = "#ffffff";
const PLACEHOLDER = "#8b8b95";

/* ------------------------------------------------------------------ */
/* Reusable input: label, leading icon, focus ring, inline error       */
/* ------------------------------------------------------------------ */

type FieldProps = TextInputProps & {
  label: string;
  icon: IconName;
  error?: string;
  right?: ReactNode;
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
};

function Field({
  label,
  icon,
  error,
  right,
  inputRef,
  onFocus,
  onBlur,
  ...rest
}: FieldProps) {
  const [focused, setFocused] = useState(false);

  const borderClass = error
    ? "border-red-400"
    : focused
      ? "border-secondary"
      : "border-white/10";

  return (
    <View className="gap-2">
      <Text className="text-sm font-medium text-zinc-300">{label}</Text>

      <View
        className={`flex-row items-center rounded-xl border bg-white/10 px-4 ${borderClass}`}
      >
        <Ionicons
          name={icon}
          size={20}
          color={focused ? ICON_ACTIVE : ICON_IDLE}
        />
        <TextInput
          ref={inputRef}
          placeholderTextColor={PLACEHOLDER}
          selectionColor="#ffffff"
          accessibilityLabel={label}
          className="flex-1 px-3 py-4 text-base text-white"
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...rest}
        />
        {right}
      </View>

      {error ? (
        <View className="flex-row items-center gap-1.5">
          <Ionicons name="alert-circle" size={14} color="#f87171" />
          <Text className="text-sm text-red-400">{error}</Text>
        </View>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Screen                                                              */
/* ------------------------------------------------------------------ */

export default function LoginPage() {
  const router = useRouter();
  const login = useAuthStore((state) => state.login);
  const { height } = useWindowDimensions();

  // Sheet slides up, hero fades in. Hero fades out while the keyboard is open
  // so the form never fights the illustration for space.
  const slideAnim = useRef(new Animated.Value(400)).current;
  const hero = useRef(new Animated.Value(0)).current;

  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [touched, setTouched] = useState({ email: false, password: false });

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: 0,
      useNativeDriver: true,
      damping: 20,
      stiffness: 90,
    }).start();

    Animated.timing(hero, {
      toValue: 1,
      duration: 500,
      delay: 150,
      useNativeDriver: true,
    }).start();
  }, [slideAnim, hero]);

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const show = Keyboard.addListener(showEvent, () =>
      Animated.timing(hero, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }).start(),
    );
    const hide = Keyboard.addListener(hideEvent, () =>
      Animated.timing(hero, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }).start(),
    );

    return () => {
      show.remove();
      hide.remove();
    };
  }, [hero]);

  const emailError = !touched.email
    ? ""
    : !email.trim()
      ? "Enter your email"
      : !EMAIL_REGEX.test(email.trim())
        ? "Enter a valid email address"
        : "";

  const passwordError = !touched.password
    ? ""
    : !password
      ? "Enter your password"
      : "";

  const handleLogin = async () => {
    setTouched({ email: true, password: true });

    const emailOk = EMAIL_REGEX.test(email.trim());
    if (!emailOk || !password) return;

    try {
      setLoading(true);
      await login({ email: email.trim().toLowerCase(), password });
      router.replace("/(tabs)/home");
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Login failed",
        text2: getAuthErrorMessage(error),
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
        <View className="relative flex-1 items-center justify-center">
          {/* Hero: brand + illustration */}
          <Animated.View
            pointerEvents="none"
            style={{
              opacity: hero,
              transform: [
                {
                  translateY: hero.interpolate({
                    inputRange: [0, 1],
                    outputRange: [12, 0],
                  }),
                },
              ],
            }}
            className="absolute top-8 w-full items-center px-6 pt-4"
          >
            <View className="flex-row items-center gap-2.5">
              <View className="h-10 w-10 items-center justify-center rounded-xl">
                <Image
                  source={require("@/assets/app-assets/favicon.svg")}
                  contentFit="contain"
                  style={{ width: "100%", height: "100%" }}
                />
              </View>
              <Text className="text-2xl font-bold text-primary">Zuvygo</Text>
            </View>

            <Image
              source={require("@/assets/app-assets/book-handover.gif")}
              contentFit="contain"
              style={{
                marginTop: 12,
                width: "90%",
                aspectRatio: 1087 / 768,
                maxHeight: Math.min(210, height * 0.21),
              }}
            />
          </Animated.View>

          {/* Form sheet */}
          <Animated.View
            style={{ transform: [{ translateY: slideAnim }] }}
            className="absolute bottom-0 max-h-[90%] w-full rounded-t-4xl bg-primary px-6 pt-8"
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 18, paddingBottom: 16 }}
            >
              <View className="gap-1.5">
                <Text className="text-3xl font-bold text-secondary">
                  Welcome back
                </Text>
                <Text className="text-base text-zinc-400">
                  Log in to swap pre-owned books with other book lovers in your area.
                </Text>
              </View>

              <Field
                label="Email"
                icon="mail-outline"
                placeholder="you@example.com"
                value={email}
                onChangeText={setEmail}
                onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                error={emailError}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                submitBehavior="submit"
              />

              <View className="gap-2">
                <Field
                  label="Password"
                  icon="lock-closed-outline"
                  placeholder="Enter your password"
                  inputRef={passwordRef}
                  value={password}
                  onChangeText={setPassword}
                  onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                  error={passwordError}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="current-password"
                  textContentType="password"
                  returnKeyType="go"
                  onSubmitEditing={handleLogin}
                  right={
                    <Pressable
                      onPress={() => setShowPassword((s) => !s)}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="p-1"
                    >
                      <Ionicons
                        name={showPassword ? "eye-off-outline" : "eye-outline"}
                        size={22}
                        color={ICON_IDLE}
                      />
                    </Pressable>
                  }
                />

                <TouchableOpacity
                  // TODO: route to the forgot password screen
                  onPress={() => { }}
                  hitSlop={8}
                  className="self-end"
                  accessibilityRole="link"
                >
                  <Text className="text-sm font-medium text-secondary">
                    Forgot password?
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                onPress={handleLogin}
                disabled={loading}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Log in"
                className="items-center justify-center rounded-xl bg-secondary py-4"
              >
                {loading ? (
                  <ActivityIndicator color="#0a1122" />
                ) : (
                  <Text className="text-lg font-semibold text-[#0a1122]">
                    Log in
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => router.push("/auth/register")}
                hitSlop={8}
                accessibilityRole="link"
              >
                <Text className="text-center text-zinc-400">
                  New to Zuvygo?{" "}
                  <Text className="font-semibold text-secondary">
                    Create an account
                  </Text>
                </Text>
              </TouchableOpacity>

              <Text className="text-center text-xs leading-5 text-zinc-500">
                By continuing, you agree to our Terms and Privacy Policy.
              </Text>
            </ScrollView>
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}