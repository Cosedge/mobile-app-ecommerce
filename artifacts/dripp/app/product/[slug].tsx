import React, { useState } from "react";
import {
  Alert,
  Dimensions,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
  FlatList,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { SymbolView } from "expo-symbols";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { api } from "@/lib/api";
import { useCart } from "@/context/CartContext";

const { width } = Dimensions.get("window");

type Variant = {
  id: string;
  size?: string;
  color?: string;
  price: number;
  stock?: number;
};

type Product = {
  id: string;
  name: string;
  slug: string;
  description?: string;
  images?: string[];
  category?: { name: string };
  variants?: Variant[];
  availableSizes?: string[];
  availableColors?: string[];
};

export default function ProductDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const insets = useSafeAreaInsets();
  const { addToCart } = useCart();
  const [selectedVariant, setSelectedVariant] = useState<Variant | null>(null);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [activeImage, setActiveImage] = useState(0);

  const { data, isLoading } = useQuery({
    queryKey: ["product", slug],
    queryFn: () => api.get<{ product: Product }>(`/products/${slug}`),
  });

  const product = data?.product;
  const images = product?.images || [];
  const variants = product?.variants || [];
  const sizes = product?.availableSizes || [...new Set(variants.map((v) => v.size).filter(Boolean))];
  const colors = product?.availableColors || [...new Set(variants.map((v) => v.color).filter(Boolean))];

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const matchingVariant = variants.find(
    (v) =>
      (!selectedSize || v.size === selectedSize) &&
      (!selectedColor || v.color === selectedColor)
  );

  const displayPrice = matchingVariant?.price ?? variants[0]?.price ?? 0;

  const handleAddToCart = async () => {
    if (!product) return;
    const variantId = matchingVariant?.id ?? variants[0]?.id;
    if (!variantId) {
      Alert.alert("Select Options", "Please select your size and color");
      return;
    }
    setAdding(true);
    try {
      await addToCart(variantId);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Added!", `${product.name} added to your bag`, [
        { text: "Continue Shopping", style: "cancel" },
        { text: "View Bag", onPress: () => router.push("/cart") },
      ]);
    } catch (e: any) {
      Alert.alert("Error", e.message || "Could not add to cart");
    } finally {
      setAdding(false);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { paddingTop: topPad }]}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </Pressable>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </View>
    );
  }

  if (!product) {
    return (
      <View style={[styles.loadingContainer, { paddingTop: topPad }]}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </Pressable>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Text style={styles.notFound}>Product not found</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottomPad + 100 }}
      >
        {/* Image Carousel */}
        <View style={styles.imageContainer}>
          {images.length > 0 ? (
            <FlatList
              data={images}
              keyExtractor={(_, i) => i.toString()}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) =>
                setActiveImage(Math.round(e.nativeEvent.contentOffset.x / width))
              }
              renderItem={({ item }) => (
                <Image
                  source={{ uri: item }}
                  style={{ width, height: width * 1.15 }}
                  resizeMode="cover"
                />
              )}
            />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Feather name="image" size={64} color={Colors.textTertiary} />
            </View>
          )}

          {/* Back button overlay */}
          <Pressable
            style={[styles.overlayBackBtn, { top: topPad + 8 }]}
            onPress={() => router.back()}
          >
            <Feather name="arrow-left" size={20} color="#000" />
          </Pressable>

          {/* Cart button overlay */}
          <Pressable
            style={[styles.overlayCartBtn, { top: topPad + 8 }]}
            onPress={() => router.push("/cart")}
          >
            <Feather name="shopping-bag" size={20} color="#000" />
          </Pressable>

          {/* Image dots */}
          {images.length > 1 && (
            <View style={styles.dots}>
              {images.map((_, i) => (
                <View
                  key={i}
                  style={[styles.dot, i === activeImage && styles.dotActive]}
                />
              ))}
            </View>
          )}
        </View>

        {/* Product Info */}
        <View style={styles.info}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.categoryLabel}>
                {product.category?.name || "Fashion"}
              </Text>
              <Text style={styles.productName}>{product.name}</Text>
            </View>
            <Text style={styles.price}>₹{displayPrice.toLocaleString()}</Text>
          </View>

          {/* DRIPP badge */}
          <View style={styles.drippBadge}>
            <Feather name="clock" size={14} color={Colors.success} />
            <Text style={styles.drippBadgeText}>Try for 60 mins • Return what you don't love</Text>
          </View>

          {product.description && (
            <Text style={styles.description}>{product.description}</Text>
          )}

          {/* Sizes */}
          {sizes.length > 0 && (
            <View style={styles.optionSection}>
              <Text style={styles.optionTitle}>Size</Text>
              <View style={styles.optionRow}>
                {(sizes as string[]).map((size) => (
                  <Pressable
                    key={size}
                    style={[
                      styles.optionChip,
                      selectedSize === size && styles.optionChipActive,
                    ]}
                    onPress={() => setSelectedSize(size)}
                  >
                    <Text
                      style={[
                        styles.optionChipText,
                        selectedSize === size && styles.optionChipTextActive,
                      ]}
                    >
                      {size}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {/* Colors */}
          {colors.length > 0 && (
            <View style={styles.optionSection}>
              <Text style={styles.optionTitle}>Color</Text>
              <View style={styles.optionRow}>
                {(colors as string[]).map((color) => (
                  <Pressable
                    key={color}
                    style={[
                      styles.optionChip,
                      selectedColor === color && styles.optionChipActive,
                    ]}
                    onPress={() => setSelectedColor(color)}
                  >
                    <Text
                      style={[
                        styles.optionChipText,
                        selectedColor === color && styles.optionChipTextActive,
                      ]}
                    >
                      {color}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Add to Bag */}
      <View
        style={[styles.addToCartBar, { paddingBottom: bottomPad + 12 }]}
      >
        <Pressable
          style={({ pressed }) => [
            styles.addToCartBtn,
            { opacity: pressed || adding ? 0.85 : 1 },
          ]}
          onPress={handleAddToCart}
          disabled={adding}
        >
          {adding ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Feather name="shopping-bag" size={18} color="#fff" />
              <Text style={styles.addToCartText}>Add to Bag</Text>
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  loadingContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  backBtn: {
    padding: 20,
  },
  notFound: {
    fontSize: 18,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
  imageContainer: {
    position: "relative",
    backgroundColor: Colors.surfaceSecondary,
  },
  imagePlaceholder: {
    width,
    height: width * 1.15,
    alignItems: "center",
    justifyContent: "center",
  },
  overlayBackBtn: {
    position: "absolute",
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.9)",
    alignItems: "center",
    justifyContent: "center",
  },
  overlayCartBtn: {
    position: "absolute",
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.9)",
    alignItems: "center",
    justifyContent: "center",
  },
  dots: {
    position: "absolute",
    bottom: 12,
    width: "100%",
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(0,0,0,0.2)",
  },
  dotActive: {
    backgroundColor: Colors.primary,
    width: 18,
  },
  info: {
    padding: 20,
    gap: 16,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -20,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  categoryLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  productName: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    lineHeight: 30,
  },
  price: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.primary,
  },
  drippBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.success + "18",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  drippBadgeText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.success,
  },
  description: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    lineHeight: 24,
  },
  optionSection: {
    gap: 10,
  },
  optionTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  optionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  optionChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  optionChipActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary,
  },
  optionChipText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.text,
  },
  optionChipTextActive: {
    color: "#fff",
  },
  addToCartBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  addToCartBtn: {
    backgroundColor: Colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 16,
    borderRadius: 14,
  },
  addToCartText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
});
