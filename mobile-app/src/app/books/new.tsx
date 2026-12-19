import { useEffect, useState } from "react";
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
import { useLocalSearchParams, useRouter } from "expo-router";
import Toast from "react-native-toast-message";

import BookCover from "@/components/books/book-cover";
import { getAuthErrorMessage } from "@/services/api/auth.api";
import {
  captureImageUpload,
  pickImageUpload,
} from "@/services/image-picker";
import { useBooksStore } from "@/store/books.store";
import type { BookImageUpload } from "@/types/books.types";

type ImageSource = "camera" | "library";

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
  const { id: rawId } = useLocalSearchParams<{ id?: string }>();
  const bookId = Number(rawId);
  const isEditing = rawId !== undefined;
  const invalidBookId = isEditing && (!Number.isInteger(bookId) || bookId <= 0);
  const createBook = useBooksStore((state) => state.createBook);
  const updateBook = useBooksStore((state) => state.updateBook);
  const fetchBookById = useBooksStore((state) => state.fetchBookById);
  const isCreatingBook = useBooksStore((state) => state.isCreatingBook);
  const isUpdatingBook = useBooksStore((state) => state.isUpdatingBook);
  const isLoadingBook = useBooksStore((state) => state.isLoadingBook);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [genre, setGenre] = useState("");
  const [condition, setCondition] = useState("");
  const [description, setDescription] = useState("");
  const [exchangePreferences, setExchangePreferences] = useState("");
  const [coverImage, setCoverImage] = useState<BookImageUpload | null>(null);
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [removeCoverImage, setRemoveCoverImage] = useState(false);
  const [imageSource, setImageSource] = useState<ImageSource | null>(null);
  const [editLoadError, setEditLoadError] = useState<{
    id: number;
    message: string;
  } | null>(null);
  const isSubmitting = isCreatingBook || isUpdatingBook;
  const editError = invalidBookId
    ? "Invalid book ID."
    : editLoadError?.id === bookId
      ? editLoadError.message
      : null;

  useEffect(() => {
    if (!isEditing || invalidBookId) {
      return;
    }

    let active = true;
    void fetchBookById(bookId)
      .then((book) => {
        if (!active) {
          return;
        }
        setTitle(book.title);
        setAuthor(book.author);
        setGenre(book.genre ?? "");
        setCondition(book.condition ?? "");
        setDescription(book.description ?? "");
        setExchangePreferences(book.exchangePreferences ?? "");
        setExistingImageUrl(book.imageUrl);
        setCoverImage(null);
        setRemoveCoverImage(false);
      })
      .catch((error: unknown) => {
        if (active) {
          setEditLoadError({ id: bookId, message: getAuthErrorMessage(error) });
        }
      });

    return () => {
      active = false;
    };
  }, [bookId, fetchBookById, invalidBookId, isEditing]);

  const chooseCoverImage = async (
    source: ImageSource,
    getImage: () => Promise<BookImageUpload | null>,
  ) => {
    setImageSource(source);
    try {
      const image = await getImage();
      if (image) {
        setCoverImage(image);
        setExistingImageUrl(null);
        setRemoveCoverImage(false);
      }
    } catch (error) {
      Toast.show({
        type: "error",
        text1:
          source === "camera"
            ? "Couldn't take a cover photo"
            : "Couldn't choose a cover image",
        text2: getAuthErrorMessage(error),
      });
    } finally {
      setImageSource(null);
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
      const fields = {
        title: title.trim(),
        author: author.trim(),
      };
      const book = isEditing
        ? await updateBook(bookId, {
            ...fields,
            genre: genre.trim(),
            condition: condition.trim(),
            description: description.trim(),
            exchangePreferences: exchangePreferences.trim(),
            image: coverImage ?? undefined,
            ...(removeCoverImage ? { imageUrl: "" } : {}),
          })
        : await createBook({
            ...fields,
            genre: genre.trim() || undefined,
            condition: condition.trim() || undefined,
            description: description.trim() || undefined,
            exchangePreferences: exchangePreferences.trim() || undefined,
            image: coverImage ?? undefined,
          });
      Toast.show({
        type: "success",
        text1: isEditing ? "Book listing updated" : "Your book is now listed",
      });
      router.replace({
        pathname: "/book/[id]",
        params: { id: String(book.id) },
      });
    } catch (error) {
      Toast.show({
        type: "error",
        text1: isEditing ? "Couldn't update the book" : "Couldn't list the book",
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
          className="h-10 w-10 items-center justify-center rounded-full bg-secondary"
        >
          <Ionicons name="arrow-back" size={20} color="#0a1122" />
        </Pressable>
        <Text className="text-xl font-bold text-primary">
          {isEditing ? "Edit book listing" : "List a book"}
        </Text>
      </View>

      {isEditing && editError ? (
        <View className="flex-1 items-center justify-center gap-3 px-8">
          <Text className="text-center text-zinc-600">{editError}</Text>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            className="rounded-xl bg-secondary px-5 py-3"
          >
            <Text className="font-semibold text-primary">Go back</Text>
          </Pressable>
        </View>
      ) : isEditing && (isLoadingBook || !title) ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#0a1122" />
        </View>
      ) : (
        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 20, paddingBottom: 36, gap: 16 }}
          >
            <View className="gap-2 rounded-2xl bg-primary p-4">
              <View className="flex-row items-center gap-3">
                <View className="h-10 w-10 items-center justify-center rounded-xl bg-secondary">
                  <Ionicons name="book-outline" size={21} color="#0a1122" />
                </View>
                <View className="flex-1 gap-0.5">
                  <Text className="text-base font-bold text-secondary">
                    {isEditing ? "Refresh your listing" : "Give this book a new chapter"}
                  </Text>
                  <Text className="text-sm leading-5 text-zinc-300">
                    Add a few details so nearby readers know what you’re offering.
                  </Text>
                </View>
              </View>
            </View>

            <View className="gap-4 rounded-2xl border border-zinc-200 bg-white p-4">
              <Text className="text-base font-bold text-primary">The essentials</Text>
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
            </View>

            <View className="gap-4 rounded-2xl border border-zinc-200 bg-white p-4">
              <Text className="text-base font-bold text-primary">More details</Text>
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
            </View>

            <View className="gap-2">
              <Text className="text-base font-bold text-primary">Cover image</Text>
              <View className="flex-row items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-3">
                <BookCover
                  imageUrl={coverImage?.uri ?? existingImageUrl}
                  style={{ width: 92, height: 124 }}
                />
                <View className="flex-1 items-start gap-2">
                  <View className="flex-row flex-wrap gap-2">
                    <Pressable
                      onPress={() =>
                        void chooseCoverImage("camera", captureImageUpload)
                      }
                      disabled={imageSource !== null || isSubmitting}
                      accessibilityRole="button"
                      className="flex-row items-center gap-2 rounded-lg bg-secondary/30 px-3 py-2.5"
                    >
                      {imageSource === "camera" ? (
                        <ActivityIndicator size="small" color="#0a1122" />
                      ) : (
                        <Ionicons
                          name="camera-outline"
                          size={18}
                          color="#0a1122"
                        />
                      )}
                      <Text className="font-semibold text-primary">
                        {imageSource === "camera"
                          ? "Opening camera..."
                          : "Take photo"}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        void chooseCoverImage("library", pickImageUpload)
                      }
                      disabled={imageSource !== null || isSubmitting}
                      accessibilityRole="button"
                      className="flex-row items-center gap-2 rounded-lg bg-secondary/30 px-3 py-2.5"
                    >
                      {imageSource === "library" ? (
                        <ActivityIndicator size="small" color="#0a1122" />
                      ) : (
                        <Ionicons
                          name="image-outline"
                          size={18}
                          color="#0a1122"
                        />
                      )}
                      <Text className="font-semibold text-primary">
                        {imageSource === "library"
                          ? "Opening photos..."
                          : coverImage
                            ? "Choose another"
                            : "Choose photo"}
                      </Text>
                    </Pressable>
                  </View>
                  <Text className="text-xs leading-4 text-zinc-500">
                    JPEG, PNG, WebP, or GIF · up to 5 MB
                  </Text>
                  {coverImage || existingImageUrl ? (
                    <Pressable
                      onPress={() => {
                        setCoverImage(null);
                        setExistingImageUrl(null);
                        setRemoveCoverImage(true);
                      }}
                      disabled={imageSource !== null || isSubmitting}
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
              disabled={isSubmitting}
              accessibilityRole="button"
              className={`mt-2 min-h-14 flex-row items-center justify-center gap-2 rounded-xl bg-secondary px-5 ${
                isSubmitting ? "opacity-60" : ""
              }`}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#0a1122" />
              ) : (
                <Ionicons
                  name={isEditing ? "save-outline" : "add-circle-outline"}
                  size={20}
                  color="#0a1122"
                />
              )}
              <Text className="text-base font-semibold text-primary">
                {isSubmitting
                  ? isEditing
                    ? "Saving changes..."
                    : "Listing book..."
                  : isEditing
                    ? "Save changes"
                    : "List this book"}
              </Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}
