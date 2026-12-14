import { SafeAreaView } from "react-native-safe-area-context";
import {
  ActivityIndicator,
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { ComponentRef, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as Location from "expo-location";
import Toast from "react-native-toast-message";

import Field, { ICON_IDLE } from "@/components/auth/Field";
import DateField from "@/components/auth/DateField";
import { getAuthErrorMessage } from "@/services/api/auth.api";
import { useAuthStore } from "@/store/auth.store";
import type { RegisterRequest } from "@/types/auth.types";

/* ------------------------------------------------------------------ */
/* Types and helpers                                                   */
/* ------------------------------------------------------------------ */

type LocationStatus = "idle" | "loading" | "granted" | "denied" | "error";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN_LENGTH = 8;
const DARK = "#0a1122";

const isValidPhone = (value: string) => {
  const digits = value.replace(/\D/g, "");
  return /^[+\d\s()-]+$/.test(value) && digits.length >= 7 && digits.length <= 15;
};

const hasLetterAndNumber = (value: string) =>
  /[A-Za-z]/.test(value) && /\d/.test(value);

// Local date as YYYY-MM-DD (toISOString() would shift the day for some timezones)
const toDateString = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const yearsAgo = (years: number) => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  return d;
};

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

function Rule({ ok, text }: { ok: boolean; text: string }) {
  return (
    <View className="flex-row items-center gap-2">
      <Ionicons
        name={ok ? "checkmark-circle" : "ellipse-outline"}
        size={16}
        color={ok ? "#4ade80" : ICON_IDLE}
      />
      <Text className={`text-sm ${ok ? "text-zinc-200" : "text-zinc-500"}`}>
        {text}
      </Text>
    </View>
  );
}

type LocationCardProps = {
  status: LocationStatus;
  label: string;
  canAskAgain: boolean;
  onRetry: () => void;
};

function LocationCard({ status, label, canAskAgain, onRetry }: LocationCardProps) {
  const base = "gap-3 rounded-xl border border-white/10 bg-white/5 p-4";

  if (status === "idle" || status === "loading") {
    return (
      <View className={`${base} flex-row items-center`}>
        <ActivityIndicator color="#ffffff" />
        <Text className="flex-1 text-base text-zinc-300">
          Finding your location…
        </Text>
      </View>
    );
  }

  if (status === "granted") {
    return (
      <View className={`${base} flex-row items-center`}>
        <Ionicons name="location" size={22} color="#4ade80" />
        <View className="flex-1">
          <Text className="text-base font-medium text-white">
            Location found
          </Text>
          {label ? (
            <Text className="text-sm text-zinc-400" numberOfLines={2}>
              {label}
            </Text>
          ) : null}
        </View>
        <TouchableOpacity onPress={onRetry} hitSlop={10}>
          <Text className="text-sm font-medium text-secondary">Update</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isDenied = status === "denied";

  return (
    <View className={base}>
      <View className="flex-row items-start gap-3">
        <Ionicons name="location-outline" size={22} color={ICON_IDLE} />
        <View className="flex-1 gap-1">
          <Text className="text-base font-medium text-white">
            {isDenied ? "Location is off" : "Couldn't get your location"}
          </Text>
          <Text className="text-sm text-zinc-400">
            {isDenied
              ? "Location is required to create an account. Allow access or open settings."
              : "Location is required to create an account. Check that location services are on and try again."}
          </Text>
        </View>
      </View>

      <TouchableOpacity
        onPress={isDenied && !canAskAgain ? () => Linking.openSettings() : onRetry}
        activeOpacity={0.8}
        className="items-center rounded-lg border border-white/15 py-2.5"
      >
        <Text className="text-sm font-semibold text-white">
          {isDenied && !canAskAgain
            ? "Open settings"
            : isDenied
              ? "Allow location"
              : "Try again"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Screen                                                              */
/* ------------------------------------------------------------------ */

export default function RegisterPage() {
  const router = useRouter();
  const registerUser = useAuthStore((state) => state.register);
  const verifyOtp = useAuthStore((state) => state.verifyOtp);
  const resendOtp = useAuthStore((state) => state.resendOtp);
  const pendingVerificationEmail = useAuthStore(
    (state) => state.pendingVerificationEmail,
  );

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const lastNameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const phoneRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const addressRef = useRef<ComponentRef<typeof TextInput>>(null);

  const stepAnim = useRef(new Animated.Value(1)).current;

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState(false);
  const [resendingOtp, setResendingOtp] = useState(false);

  // Step 1
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dob, setDob] = useState<Date | null>(null);
  const [phone, setPhone] = useState("");

  // Step 2
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [street, setStreet] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [otp, setOtp] = useState("");

  // Location is collected automatically; the user only types the detailed address
  const [locStatus, setLocStatus] = useState<LocationStatus>("idle");
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [placeLabel, setPlaceLabel] = useState("");

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const touch = (...keys: string[]) =>
    setTouched((t) => {
      const next = { ...t };
      keys.forEach((k) => (next[k] = true));
      return next;
    });

  /* ----------------------------- Location ---------------------------- */

  const fetchLocation = useCallback(async () => {
    setLocStatus("loading");
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      setCanAskAgain(permission.canAskAgain);

      if (permission.status !== "granted") {
        setLocStatus("denied");
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const { latitude, longitude } = position.coords;

      let label = "";
      try {
        const [place] = await Location.reverseGeocodeAsync({ latitude, longitude });
        if (place) {
          // formattedAddress is not in every expo-location version, so fall back to parts
          const formatted = (place as { formattedAddress?: string | null })
            .formattedAddress;
          label =
            formatted ||
            [place.district, place.city, place.region, place.country]
              .filter(Boolean)
              .join(", ");
        }
      } catch {
        // Reverse geocoding is a nice-to-have; coordinates alone are still useful
      }

      setCoords({ latitude, longitude });
      setPlaceLabel(label);
      setLocStatus("granted");
    } catch {
      setLocStatus("error");
    }
  }, []);

  // Ask for location the first time the user reaches step 2
  useEffect(() => {
    if (step === 2 && locStatus === "idle") fetchLocation();
  }, [step, locStatus, fetchLocation]);

  /* ---------------------------- Validation --------------------------- */

  const errors: Record<string, string> = {};
  if (!firstName.trim()) errors.firstName = "Enter your first name";
  if (!lastName.trim()) errors.lastName = "Enter your last name";
  if (!dob) errors.dob = "Select your date of birth";
  if (!phone.trim()) errors.phone = "Enter your phone number";
  else if (!isValidPhone(phone)) errors.phone = "Enter a valid phone number";
  if (!email.trim()) errors.email = "Enter your email";
  else if (!EMAIL_REGEX.test(email.trim()))
    errors.email = "Enter a valid email address";
  if (!password) errors.password = "Create a password";
  else if (password.length < PASSWORD_MIN_LENGTH || !hasLetterAndNumber(password))
    errors.password = "Password doesn't meet the requirements yet";

  const shown = (key: string) => (touched[key] ? errors[key] : undefined);

  /* ------------------------------ Steps ------------------------------ */

  const goToStep = (next: 1 | 2 | 3) => {
    Keyboard.dismiss();
    stepAnim.setValue(0);
    setStep(next);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    Animated.timing(stepAnim, {
      toValue: 1,
      duration: 260,
      useNativeDriver: true,
    }).start();
  };

  const handleBack = () => {
    if (step === 3) {
      goToStep(2);
    } else if (step === 2) goToStep(1);
    else router.back();
  };

  const handleContinue = () => {
    touch("firstName", "lastName", "dob", "phone");
    if (errors.firstName || errors.lastName || errors.dob || errors.phone) return;
    goToStep(2);
  };

  const handleRegister = async () => {
    touch("email", "password");
    if (errors.email || errors.password || !agreed) return;

    const normalizedEmail = email.trim().toLowerCase();
    if (pendingVerificationEmail) {
      if (normalizedEmail !== pendingVerificationEmail) {
        Toast.show({
          type: "error",
          text1: "Registration already started",
          text2: `Verify ${pendingVerificationEmail} to continue.`,
        });
        return;
      }

      goToStep(3);
      return;
    }

    if (!coords) {
      Toast.show({
        type: "error",
        text1: "Location required",
        text2:
          locStatus === "loading"
            ? "Please wait while we find your location."
            : "Allow location access to create your account.",
      });
      return;
    }

    if (!dob) return;

    const trimmedStreet = street.trim();
    const address: NonNullable<RegisterRequest["address"]> = {
      latitude: coords.latitude,
      longitude: coords.longitude,
    };
    if (placeLabel) address.formattedAddress = placeLabel;
    if (trimmedStreet) address.street = trimmedStreet;

    const payload: RegisterRequest = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: normalizedEmail,
      password,
      phone: phone.trim(),
      dateOfBirth: toDateString(dob),
      latitude: coords.latitude,
      longitude: coords.longitude,
      address,
    };

    try {
      setLoading(true);
      await registerUser(payload);
      setOtp("");
      Toast.show({
        type: "success",
        text1: "Verification code sent",
        text2: `Check ${normalizedEmail} for your 6-digit code.`,
      });
      goToStep(3);
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Registration failed",
        text2: getAuthErrorMessage(error),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!/^\d{6}$/.test(otp)) {
      Toast.show({
        type: "error",
        text1: "Invalid verification code",
        text2: "Enter the 6-digit code sent to your email.",
      });
      return;
    }

    const verificationEmail =
      pendingVerificationEmail ?? email.trim().toLowerCase();

    try {
      setLoading(true);
      await verifyOtp({ email: verificationEmail, otp });
      router.replace("/(tabs)/home");
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Verification failed",
        text2: getAuthErrorMessage(error),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    const verificationEmail =
      pendingVerificationEmail ?? email.trim().toLowerCase();

    try {
      setResendingOtp(true);
      const message = await resendOtp(verificationEmail);
      setOtp("");
      Toast.show({ type: "success", text1: message });
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Could not resend code",
        text2: getAuthErrorMessage(error),
      });
    } finally {
      setResendingOtp(false);
    }
  };

  const openTerms = () => {
    // TODO: open the Terms & Conditions page
  };
  const openPrivacy = () => {
    // TODO: open the Privacy Policy page
  };

  const passwordLongEnough = password.length >= PASSWORD_MIN_LENGTH;
  const passwordMixed = hasLetterAndNumber(password);

  /* ------------------------------ Render ----------------------------- */

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {/* Header: back + progress */}
        <View className="flex-row items-center gap-4 px-6 pb-5 pt-3">
          <Pressable
            onPress={handleBack}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            className="h-10 w-10 items-center justify-center rounded-full border border-zinc-200"
          >
            <Ionicons name="arrow-back" size={20} color={DARK} />
          </Pressable>

          <View className="flex-1 gap-2">
            <View className="flex-row gap-2">
              <View className="h-1.5 flex-1 rounded-full bg-primary" />
              <View
                className={`h-1.5 flex-1 rounded-full ${
                  step >= 2 ? "bg-primary" : "bg-zinc-200"
                }`}
              />
              <View
                className={`h-1.5 flex-1 rounded-full ${
                  step === 3 ? "bg-primary" : "bg-zinc-200"
                }`}
              />
            </View>
            <Text className="text-sm text-zinc-500">Step {step} of 3</Text>
          </View>
        </View>

        {step === 1 ? (
          <View className="items-center bg-white pb-4">
            <View className="flex-row items-center gap-2.5">
              <View className="h-10 w-10 items-center justify-center">
                <Image
                  source={require("@/assets/app-assets/favicon.svg")}
                  contentFit="contain"
                  style={{ width: "100%", height: "100%" }}
                />
              </View>
              <Text className="text-2xl font-bold text-primary">Zuvyko</Text>
            </View>
            <Image
              source={require("@/assets/app-assets/bookshelf.png")}
              contentFit="contain"
              accessibilityLabel="Bookshelf"
              style={{ width: "64%", height: 160 }}
            />
          </View>
        ) : null}

        {/* Form sheet */}
        <View className="flex-1 rounded-t-4xl bg-primary">
          <ScrollView
            ref={scrollRef}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              padding: 24,
              paddingTop: step === 1 ? 20 : 28,
              paddingBottom: 40,
            }}
          >
            <Animated.View
              style={{
                gap: 18,
                opacity: stepAnim,
                transform: [
                  {
                    translateY: stepAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [10, 0],
                    }),
                  },
                ],
              }}
            >
              {step === 1 ? (
                <>
                  <View className="gap-1.5">
                    <Text className="text-3xl font-bold text-secondary">
                      Let's get you started
                    </Text>
                    <Text className="text-base text-zinc-400">
                      Tell us a little about yourself.
                    </Text>
                  </View>

                  <View className="flex-row gap-3">
                    <View className="flex-1">
                      <Field
                        label="First name"
                        icon="person-outline"
                        placeholder="First name"
                        value={firstName}
                        onChangeText={setFirstName}
                        onBlur={() => touch("firstName")}
                        error={shown("firstName")}
                        autoCapitalize="words"
                        autoComplete="given-name"
                        textContentType="givenName"
                        returnKeyType="next"
                        onSubmitEditing={() => lastNameRef.current?.focus()}
                        submitBehavior="submit"
                      />
                    </View>
                    <View className="flex-1">
                      <Field
                        label="Last name"
                        icon="person-outline"
                        placeholder="Last name"
                        inputRef={lastNameRef}
                        value={lastName}
                        onChangeText={setLastName}
                        onBlur={() => touch("lastName")}
                        error={shown("lastName")}
                        autoCapitalize="words"
                        autoComplete="family-name"
                        textContentType="familyName"
                        returnKeyType="done"
                      />
                    </View>
                  </View>

                  <DateField
                    label="Date of birth"
                    placeholder="Select your date of birth"
                    value={dob}
                    onChange={(d) => setDob(d)}
                    onClose={() => touch("dob")}
                    error={shown("dob")}
                    initialDate={yearsAgo(18)}
                    minimumDate={new Date(1900, 0, 1)}
                    maximumDate={new Date()}
                  />

                  <Field
                    label="Phone number"
                    icon="call-outline"
                    placeholder="Phone number"
                    inputRef={phoneRef}
                    value={phone}
                    onChangeText={setPhone}
                    onBlur={() => touch("phone")}
                    error={shown("phone")}
                    keyboardType="phone-pad"
                    autoComplete="tel"
                    textContentType="telephoneNumber"
                    returnKeyType="done"
                  />

                  <TouchableOpacity
                    onPress={handleContinue}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    className="mt-2 items-center justify-center rounded-xl bg-secondary py-4"
                  >
                    <Text className="text-lg font-semibold text-[#0a1122]">
                      Continue
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    // Assumes the login screen lives at /auth/login
                    onPress={() => router.replace("/auth/login")}
                    hitSlop={8}
                    accessibilityRole="link"
                  >
                    <Text className="text-center text-zinc-400">
                      Already have an account?{" "}
                      <Text className="font-semibold text-secondary">Log in</Text>
                    </Text>
                  </TouchableOpacity>
                </>
              ) : step === 2 ? (
                <>
                  <View className="gap-1.5">
                    <Text className="text-3xl font-bold text-secondary">
                      Almost there, {firstName.trim() || "reader"}
                    </Text>
                    <Text className="text-base text-zinc-400">
                      Set up your account and tell us where you are.
                    </Text>
                  </View>

                  <Field
                    label="Email"
                    icon="mail-outline"
                    placeholder="you@example.com"
                    value={email}
                    onChangeText={setEmail}
                    onBlur={() => touch("email")}
                    error={shown("email")}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    textContentType="emailAddress"
                    returnKeyType="next"
                    onSubmitEditing={() => passwordRef.current?.focus()}
                    submitBehavior="submit"
                  />

                  <View className="gap-3">
                    <Field
                      label="Password"
                      icon="lock-closed-outline"
                      placeholder="Create a password"
                      inputRef={passwordRef}
                      value={password}
                      onChangeText={setPassword}
                      onBlur={() => touch("password")}
                      error={shown("password")}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="new-password"
                      textContentType="newPassword"
                      returnKeyType="next"
                      onSubmitEditing={() => addressRef.current?.focus()}
                      submitBehavior="submit"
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

                    {password.length > 0 && (
                      <View className="gap-1.5">
                        <Rule
                          ok={passwordLongEnough}
                          text={`At least ${PASSWORD_MIN_LENGTH} characters`}
                        />
                        <Rule ok={passwordMixed} text="A letter and a number" />
                      </View>
                    )}
                  </View>

                  {/* Location: automatic, with a graceful fallback */}
                  <View className="gap-2">
                    <Text className="text-sm font-medium text-zinc-300">
                      Your area
                    </Text>
                    <LocationCard
                      status={locStatus}
                      label={placeLabel}
                      canAskAgain={canAskAgain}
                      onRetry={fetchLocation}
                    />
                  </View>

                  <Field
                    label="Detailed address"
                    icon="home-outline"
                    placeholder="House no., street, landmark"
                    inputRef={addressRef}
                    value={street}
                    onChangeText={setStreet}
                    hint={
                      locStatus === "granted"
                        ? "Optional. Your area is already filled in from your location."
                        : "Optional. Add your area and street so readers nearby can find you."
                    }
                    autoComplete="street-address"
                    textContentType="streetAddressLine1"
                    returnKeyType="done"
                  />

                  {/* Terms consent */}
                  <View className="flex-row items-start gap-3">
                    <Pressable
                      onPress={() => setAgreed((a) => !a)}
                      hitSlop={10}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: agreed }}
                      accessibilityLabel="I agree to the Terms and Conditions and Privacy Policy"
                    >
                      <Ionicons
                        name={agreed ? "checkbox" : "square-outline"}
                        size={24}
                        color={agreed ? "#ffffff" : ICON_IDLE}
                      />
                    </Pressable>

                    <Text className="flex-1 text-sm leading-6 text-zinc-400">
                      I agree to the{" "}
                      <Text
                        onPress={openTerms}
                        className="font-semibold text-secondary"
                      >
                        Terms and Conditions
                      </Text>{" "}
                      and the{" "}
                      <Text
                        onPress={openPrivacy}
                        className="font-semibold text-secondary"
                      >
                        Privacy Policy
                      </Text>
                      .
                    </Text>
                  </View>

                  <View className="gap-2">
                    <TouchableOpacity
                      onPress={handleRegister}
                      disabled={!agreed || loading}
                      activeOpacity={0.85}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: !agreed || loading }}
                      className={`items-center justify-center rounded-xl bg-secondary py-4 ${
                        agreed ? "" : "opacity-40"
                      }`}
                    >
                      {loading ? (
                        <ActivityIndicator color={DARK} />
                      ) : (
                        <Text className="text-lg font-semibold text-[#0a1122]">
                          {pendingVerificationEmail
                            ? "Continue to verification"
                            : "Create account"}
                        </Text>
                      )}
                    </TouchableOpacity>

                    {!agreed && (
                      <Text className="text-center text-sm text-zinc-500">
                        Accept the terms to create your account.
                      </Text>
                    )}
                  </View>
                </>
              ) : (
                <>
                  <View className="gap-1.5">
                    <Text className="text-3xl font-bold text-secondary">
                      Verify your email
                    </Text>
                    <Text className="text-base text-zinc-400">
                      Enter the 6-digit code sent to{" "}
                      {pendingVerificationEmail ?? email.trim().toLowerCase()}.
                    </Text>
                  </View>

                  <Field
                    label="6-digit verification code"
                    icon="key-outline"
                    placeholder="000000"
                    value={otp}
                    onChangeText={(value) => {
                      setOtp(value.replace(/\D/g, "").slice(0, 6));
                    }}
                    keyboardType="number-pad"
                    autoComplete="one-time-code"
                    textContentType="oneTimeCode"
                    maxLength={6}
                    returnKeyType="done"
                    onSubmitEditing={handleVerifyOtp}
                  />

                  <TouchableOpacity
                    onPress={handleVerifyOtp}
                    disabled={loading || otp.length !== 6}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    className={`items-center justify-center rounded-xl bg-secondary py-4 ${
                      loading || otp.length !== 6 ? "opacity-50" : ""
                    }`}
                  >
                    {loading ? (
                      <ActivityIndicator color={DARK} />
                    ) : (
                      <Text className="text-lg font-semibold text-[#0a1122]">
                        Verify and continue
                      </Text>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handleResendOtp}
                    disabled={resendingOtp || loading}
                    accessibilityRole="button"
                    className="items-center py-2"
                  >
                    {resendingOtp ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <Text className="font-semibold text-secondary">
                        Resend code
                      </Text>
                    )}
                  </TouchableOpacity>
                </>
              )}
            </Animated.View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}