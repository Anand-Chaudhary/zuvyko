import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker, {
  DateTimePickerAndroid,
} from "@react-native-community/datetimepicker";
import { ICON_ACTIVE, ICON_IDLE, PLACEHOLDER } from "./Field";

type DateFieldProps = {
  label: string;
  placeholder?: string;
  value: Date | null;
  onChange: (date: Date) => void;
  /** Called when the picker closes (picked or dismissed), handy for marking the field as touched. */
  onClose?: () => void;
  error?: string;
  hint?: string;
  /** Where the picker opens when nothing is selected yet. */
  initialDate: Date;
  minimumDate?: Date;
  maximumDate?: Date;
};

export function formatDate(date: Date) {
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function DateField({
  label,
  placeholder = "Select a date",
  value,
  onChange,
  onClose,
  error,
  hint,
  initialDate,
  minimumDate,
  maximumDate,
}: DateFieldProps) {
  const [iosOpen, setIosOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(value ?? initialDate);

  const open = () => {
    Keyboard.dismiss();

    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: value ?? initialDate,
        mode: "date",
        minimumDate,
        maximumDate,
        onChange: (event, date) => {
          if (event.type === "set" && date) onChange(date);
          onClose?.();
        },
      });
      return;
    }

    setDraft(value ?? initialDate);
    setIosOpen(true);
  };

  const confirm = () => {
    onChange(draft);
    setIosOpen(false);
    onClose?.();
  };

  const cancel = () => {
    setIosOpen(false);
    onClose?.();
  };

  const borderClass = error
    ? "border-red-400"
    : iosOpen
      ? "border-secondary"
      : "border-white/10";

  return (
    <View className="gap-2">
      <Text className="text-sm font-medium text-zinc-300">{label}</Text>

      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={
          value ? `${label}, ${formatDate(value)}` : `${label}, not set`
        }
        className={`flex-row items-center rounded-xl border bg-white/10 px-4 ${borderClass}`}
      >
        <Ionicons
          name="calendar-outline"
          size={20}
          color={iosOpen ? ICON_ACTIVE : ICON_IDLE}
        />
        <Text
          className="flex-1 px-3 py-4 text-base"
          style={{ color: value ? "#ffffff" : PLACEHOLDER }}
        >
          {value ? formatDate(value) : placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={ICON_IDLE} />
      </Pressable>

      {error ? (
        <View className="flex-row items-center gap-1.5">
          <Ionicons name="alert-circle" size={14} color="#f87171" />
          <Text className="flex-1 text-sm text-red-400">{error}</Text>
        </View>
      ) : hint ? (
        <Text className="text-sm text-zinc-500">{hint}</Text>
      ) : null}

      {Platform.OS === "ios" && (
        <Modal
          visible={iosOpen}
          transparent
          animationType="slide"
          onRequestClose={cancel}
        >
          <Pressable className="flex-1 justify-end bg-black/50" onPress={cancel}>
            <Pressable
              onPress={() => {}}
              className="rounded-t-3xl bg-primary px-6 pb-10 pt-5"
            >
              <View className="flex-row items-center justify-between">
                <TouchableOpacity onPress={cancel} hitSlop={10}>
                  <Text className="text-base text-zinc-400">Cancel</Text>
                </TouchableOpacity>
                <Text className="text-base font-semibold text-white">
                  {label}
                </Text>
                <TouchableOpacity onPress={confirm} hitSlop={10}>
                  <Text className="text-base font-semibold text-secondary">
                    Done
                  </Text>
                </TouchableOpacity>
              </View>

              <DateTimePicker
                value={draft}
                mode="date"
                display="spinner"
                themeVariant="dark"
                textColor="#ffffff"
                minimumDate={minimumDate}
                maximumDate={maximumDate}
                onChange={(_, date) => {
                  if (date) setDraft(date);
                }}
              />
            </Pressable>
          </Pressable>
        </Modal>
      )}
    </View>
  );
}