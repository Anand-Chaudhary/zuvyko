import { useState } from "react";
import {
  ActivityIndicator,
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
import * as ImagePicker from "expo-image-picker";
import Toast from "react-native-toast-message";

import BookCover from "@/components/books/book-cover";
import { getAuthErrorMessage } from "@/services/api/auth.api";
import { useBooksStore } from "@/store/books.store";
import type { BookImageUpload } from "@/types/books.types";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MIME_TYPES_BY_EXTENSION: Record<string, string> = {
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};
const EXTENSIONS_BY_MIME_TYPE: Record<string, string> = {
  "image/gif": "gif",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

type BookFieldsProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  multiline?: boolean;
};

function BookField({
  label,
  value,
  onChangeText,
  placeholder,
  multiline = false,
}: BookFieldsProps) {
  return (
    <View className="gap-2">
      <Text className="text-sm font-semibold text-primary">{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#a1a1aa"
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        className={`rounded-xl border border-zinc-200 bg-white px-4 py-3.5 text-base text-primary ${
          multiline ? "min-h-28" : ""
        }`}
      />
    </View>
  );
}

export default function NewBookRoute() {
  const router = useRouter();
  const createBook = useBooksStore((state) => state.createBook);
  const isCreatingBook = useBooksStore((state) => state.isCreatingBook);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [genre, setGenre] = useState("");
  const [condition, setCondition] = useState("");
  const [description, setDescription] = useState("");
  const [exchangePreferences, setExchangePreferences] = useState("");
  const [coverImage, setCoverImage] = useState<BookImageUpload | null>(null);
  const [isPickingImage, setIsPickingImage] = useState(false);

  const pickCoverImage = async () => {
    setIsPickingImage(true);
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Toast.show({
          type: "error",
          text1: "Photo access is required",
          text2: "Allow photo access to choose a book cover.",
        });
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [3, 4],
        quality: 0.8,
      });
      if (result.canceled) {
        return;
      }

      const asset = result.assets[0];
      if (!asset) {
        throw new Error("No image was selected.");
      }
      if (asset.fileSize && asset.fileSize > MAX_IMAGE_SIZE) {
        Toast.show({
          type: "error",
          text1: "Image is too large",
          text2: "Choose an image smaller than 5 MB.",
        });
        return;
      }

      const extension = asset.uri
        .split("?")[0]
        .split(".")
        .pop()
        ?.toLowerCase();
      const mimeType =
        asset.mimeType?.toLowerCase() ||
        (extension ? MIME_TYPES_BY_EXTENSION[extension] : undefined);
      if (!mimeType || !EXTENSIONS_BY_MIME_TYPE[mimeType]) {
        Toast.show({
          type: "error",
          text1: "Unsupported image format",
          text2: "Choose a JPEG, PNG, WebP, or GIF image.",
        });
        return;
      }

      setCoverImage({
        uri: asset.uri,
        name: `book-cover.${EXTENSIONS_BY_MIME_TYPE[mimeType]}`,
        type: mimeType,
        file: asset.file,
      });
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Couldn't choose an image",
        text2: getAuthErrorMessage(error),
      });
    } finally {
      setIsPickingImage(false);
    }
  };

  const handleSubmit = async () => {
    if (!title.trim() || !author.trim()) {
      Toast.show({
        type: "error",
        text1: "Title and author are required",
      });
      return;
    }

    try {
      const book = await createBook({
        title: title.trim(),
        author: author.trim(),
        genre: genre.trim() || undefined,
        condition: condition.trim() || undefined,
        description: description.trim() || undefined,
        exchangePreferences: exchangePreferences.trim() || undefined,
        image: coverImage ?? undefined,
      });
      Toast.show({ type: "success", text1: "Your book is now listed" });
      router.replace({
        pathname: "/book/[id]",
        params: { id: String(book.id) },
      });
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Couldn't list the book",
        text2: getAuthErrorMessage(error),
      });
    }
  };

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
        <Text className="text-xl font-bold text-primary">List a book</Text>
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 20, paddingBottom: 36, gap: 18 }}
        >
          <Text className="text-sm leading-5 text-zinc-500">
            Add the details below so readers know what you’re offering.
          </Text>

          <BookField
            label="Book title *"
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. The Alchemist"
          />
          <BookField
            label="Author *"
            value={author}
            onChangeText={setAuthor}
            placeholder="e.g. Paulo Coelho"
          />
          <BookField
            label="Genre"
            value={genre}
            onChangeText={setGenre}
            placeholder="e.g. Fiction"
          />
          <BookField
            label="Condition"
            value={condition}
            onChangeText={setCondition}
            placeholder="e.g. Good"
          />
          <BookField
            label="Description"
            value={description}
            onChangeText={setDescription}
            placeholder="Add any useful details about the book"
            multiline
          />
          <BookField
            label="What would you like to exchange it for?"
            value={exchangePreferences}
            onChangeText={setExchangePreferences}
            placeholder="Optional"
            multiline
          />
          <View className="gap-2">
            <Text className="text-sm font-semibold text-primary">
              Cover image
            </Text>
            <View className="flex-row items-center gap-4 rounded-xl border border-zinc-200 bg-white p-3">
              <BookCover
                imageUrl={coverImage?.uri}
                style={{ width: 92, height: 124 }}
              />
              <View className="flex-1 items-start gap-2">
                <Pressable
                  onPress={() => void pickCoverImage()}
                  disabled={isPickingImage || isCreatingBook}
                  accessibilityRole="button"
                  className="flex-row items-center gap-2 rounded-lg bg-zinc-100 px-3 py-2.5"
                >
                  {isPickingImage ? (
                    <ActivityIndicator size="small" color="#0a1122" />
                  ) : (
                    <Ionicons
                      name="image-outline"
                      size={18}
                      color="#0a1122"
                    />
                  )}
                  <Text className="font-semibold text-primary">
                    {isPickingImage
                      ? "Opening photos..."
                      : coverImage
                        ? "Choose another"
                        : "Choose photo"}
                  </Text>
                </Pressable>
                <Text className="text-xs leading-4 text-zinc-500">
                  JPEG, PNG, WebP, or GIF · up to 5 MB
                </Text>
                {coverImage ? (
                  <Pressable
                    onPress={() => setCoverImage(null)}
                    accessibilityRole="button"
                    className="flex-row items-center gap-1"
                  >
                    <Ionicons
                      name="trash-outline"
                      size={15}
                      color="#dc2626"
                    />
                    <Text className="text-xs font-medium text-red-600">
                      Remove photo
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>

          <Pressable
            onPress={() => void handleSubmit()}
            disabled={isCreatingBook}
            accessibilityRole="button"
            className={`mt-2 min-h-14 flex-row items-center justify-center gap-2 rounded-xl bg-primary px-5 ${
              isCreatingBook ? "opacity-60" : ""
            }`}
          >
            {isCreatingBook ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Ionicons name="add-circle-outline" size={20} color="#ffffff" />
            )}
            <Text className="text-base font-semibold text-white">
              {isCreatingBook ? "Listing book..." : "List this book"}
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
