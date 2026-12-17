import * as ImagePicker from "expo-image-picker";

export type PickedImageUpload = {
  uri: string;
  name: string;
  type: string;
  file?: Blob;
};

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

function toImageUpload(
  result: ImagePicker.ImagePickerResult,
): PickedImageUpload | null {
  if (result.canceled) {
    return null;
  }

  const asset = result.assets[0];
  if (!asset) {
    throw new Error("No image was selected.");
  }
  if (asset.fileSize && asset.fileSize > MAX_IMAGE_SIZE) {
    throw new Error("Choose an image smaller than 5 MB.");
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
    throw new Error("Choose a JPEG, PNG, WebP, or GIF image.");
  }

  return {
    uri: asset.uri,
    name: `image.${EXTENSIONS_BY_MIME_TYPE[mimeType]}`,
    type: mimeType,
    file: asset.file,
  };
}

export async function pickImageUpload(): Promise<PickedImageUpload | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error("Allow photo access to choose an image.");
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [3, 4],
    quality: 0.8,
  });
  return toImageUpload(result);
}

export async function captureImageUpload(): Promise<PickedImageUpload | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new Error("Allow camera access to take a photo.");
  }

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [3, 4],
    quality: 0.8,
  });
  return toImageUpload(result);
}
