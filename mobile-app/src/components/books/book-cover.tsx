import { Image, type ImageStyle, type StyleProp, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { getBookImageUrl } from "@/services/api/books.api";

type BookCoverProps = {
  imageUrl: string | null | undefined;
  style?: StyleProp<ImageStyle>;
};

export default function BookCover({ imageUrl, style }: BookCoverProps) {
  const uri = getBookImageUrl(imageUrl);

  return (
    <View
      style={[{ backgroundColor: "#e5e7eb" }, style]}
      className="items-center justify-center overflow-hidden rounded-2xl"
    >
      {uri ? (
        <Image source={{ uri }} resizeMode="cover" className="h-full w-full" />
      ) : (
        <Ionicons name="book-outline" size={40} color="#64748b" />
      )}
    </View>
  );
}
