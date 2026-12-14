import { Text, TextInput, TextInputProps, View } from "react-native";
import { ComponentProps, ComponentRef, ReactNode, Ref, useState } from "react";
import { Ionicons } from "@expo/vector-icons";

export type IconName = ComponentProps<typeof Ionicons>["name"];

export const ICON_IDLE = "#a1a1aa";
export const ICON_ACTIVE = "#ffffff";
export const PLACEHOLDER = "#8b8b95";

type FieldProps = TextInputProps & {
  label: string;
  icon: IconName;
  error?: string;
  hint?: string;
  right?: ReactNode;
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
};

export default function Field({
  label,
  icon,
  error,
  hint,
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
          <Text className="flex-1 text-sm text-red-400">{error}</Text>
        </View>
      ) : hint ? (
        <Text className="text-sm text-zinc-500">{hint}</Text>
      ) : null}
    </View>
  );
}