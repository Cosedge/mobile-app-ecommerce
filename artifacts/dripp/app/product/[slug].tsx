import React, { useState } from "react";
import {
  Alert,
  Dimensions,
  FlatList,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { api } from "@/lib/api";
import { useCart } from "@/context/CartContext";
import { Skeleton } from "@/components/Skeleton";

const { width } = Dimensions.get("window");

type Variant = {
  id: string;
  size?: string;
  color?: string;
  price: number;
  stock?: number;
  images?: string[];
};

type Product = {
  id: string;
  name: string;
  slug: string;
  description?: string;
  images?: string[];
  category?: { name: string };
  variants?: Variant[];
  attributes?: { name: string; value: string }[];
  availableSizes?: string[];
  availableColors?: string[];
};

type ApiResponse = { product: Product } | Product;

function parseProduct(data: ApiResponse): Product | null {
  if (!data) return null;
  if ("product" in data) return data.product;
  return data as Product;
}

export default function ProductDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const insets = useSafeAreaInsets();
  const { addToCart } = useCart();

  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [activeImg, setActiveImg] = useState(0);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const { data, isLoading, isError } = useQuery({
    queryKey: ["product", slug],
    queryFn: () => api.get<ApiResponse>(`/products/${slug}`),
    enabled: !!slug,
  });

  const product = data ? parseProduct(data) : null;
  const images = [
    ...(product?.images ?? []),
    ...((product?.variants ?? []).flatMap((v) => v.images ?? [])),
  ].filter(Boolean);
  const variants = product?.variants ?? [];

  const sizes: string[] = (product?.availableSizes as string[]) ??
    [...new Set(variants.map((v) => v.size).filter(Boolean))] as string[];
  const colors: string[] = (product?.availableColors as string[]) ??
    [...new Set(variants.map((v) => v.color).filter(Boolean))] as string[];

  const matchingVariant =
    variants.find(
      (v) =>
        (!selectedSize || v.size === selectedSize) &&
        (!selectedColor || v.color === selectedColor)
    ) ??
    variants.find((v) => (!selectedSize || v.size === selectedSize)) ??
    variants[0];

  const displayPrice = matchingVariant?.price ?? 0;

  const handleAddToCart = async () => {
    const variantId = matchingVariant?.id;
    if (!variantId) {
      Alert.alert("Select Options", "Please select size/color first");
      return;
    }
    setAdding(true);
    try {
      await addToCart(variantId);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Added to Bag!", product?.name ?? "Item added", [
        { text: "Keep Shopping", style: "cancel" },
        { text: "View Bag", onPress: () => router.push("/cart") },
      ]);
    } catch (e: any) {
      const msg = e.message ?? "Could not add to bag";
      if (msg.toLowerCase().includes("5") || msg.toLowerCase().includes("max")) {
        Alert.alert("Bag Full", "Maximum 5 items allowed per order");
      } else {
        Alert.alert("Error", msg);
      }
    } finally {
      setAdding(false);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.root, { paddingTop: topPad }]}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </Pressable>
        <View style={{ padding: 20, gap: 12 }}>
          <Skeleton height={320} borderRadius={16} />
          <Skeleton height={16} width="40%" />
          <Skeleton height={22} />
          <Skeleton height={22} width="30%" />
        </View>
      </View>
    );
  }

  if (isError || !product) {
    return (
      <View style={[styles.root, { paddingTop: topPad }]}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </Pressable>
        <View style={styles.center}>
          <Feather name="alert-circle" size={40} color={Colors.textTertiary} />
          <Text style={styles.errorText}>Product not found</Text>
          <Pressable style={styles.retryBtn} onPress={() => router.back()}>
            <Text style={styles.retryBtnText}>Go Back</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ScrollView bounces={false} showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottomPad + 100 }}>
        {/* Image carousel */}
        <View style={{ backgroundColor: Colors.surfaceSecondary }}>
          {images.length > 0 ? (
            <FlatList
              data={images}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(_, i) => String(i)}
              onMomentumScrollEnd={(e) =>
                setActiveImg(Math.round(e.nativeEvent.contentOffset.x / width))
              }
              renderItem={({ item }) => (
                <Image source={{ uri: item }} style={{ width, height: width * 1.1 }} resizeMode="cover" />
              )}
            />
          ) : (
            <View style={{ width, height: width * 1.1, alignItems: "center", justifyContent: "center" }}>
              <Feather name="image" size={64} color={Colors.textTertiary} />
            </View>
          )}
          {/* Back */}
          <Pressable
            style={[styles.overlayBtn, { top: topPad + 10, left: 16 }]}
            onPress={() => router.back()}
          >
            <Feather name="arrow-left" size={20} color="#000" />
          </Pressable>
          {/* Cart */}
          <Pressable
            style={[styles.overlayBtn, { top: topPad + 10, right: 16 }]}
            onPress={() => router.push("/cart")}
          >
            <Feather name="shopping-bag" size={20} color="#000" />
          </Pressable>
          {/* Dots */}
          {images.length > 1 && (
            <View style={styles.dotsRow}>
              {images.map((_, i) => (
                <View key={i} style={[styles.dot, i === activeImg && styles.dotActive]} />
              ))}
            </View>
          )}
        </View>

        {/* Product info sheet */}
        <View style={styles.sheet}>
          <View style={styles.sheetPill} />

          <View style={styles.namePriceRow}>
            <View style={{ flex: 1 }}>
              {product.category?.name && (
                <Text style={styles.catLabel}>{product.category.name}</Text>
              )}
              <Text style={styles.productName}>{product.name}</Text>
            </View>
            <Text style={styles.price}>
              ₹{displayPrice.toLocaleString("en-IN")}
            </Text>
          </View>

          {/* DRIPP promise */}
          <View style={styles.promiseRow}>
            <View style={styles.promiseItem}>
              <Feather name="clock" size={15} color={Colors.success} />
              <Text style={styles.promiseText}>60-min try</Text>
            </View>
            <View style={styles.promiseDivider} />
            <View style={styles.promiseItem}>
              <Feather name="truck" size={15} color={Colors.primary} />
              <Text style={styles.promiseText}>30-min delivery</Text>
            </View>
            <View style={styles.promiseDivider} />
            <View style={styles.promiseItem}>
              <Feather name="refresh-cw" size={15} color={Colors.primary} />
              <Text style={styles.promiseText}>Free returns</Text>
            </View>
          </View>

          {/* Sizes */}
          {sizes.length > 0 && (
            <View style={styles.optionSection}>
              <View style={styles.optionHeader}>
                <Text style={styles.optionTitle}>Size</Text>
                {selectedSize && (
                  <Text style={styles.optionSelected}>{selectedSize}</Text>
                )}
              </View>
              <View style={styles.optionRow}>
                {sizes.map((s) => (
                  <Pressable
                    key={s}
                    style={[styles.sizeChip, selectedSize === s && styles.sizeChipActive]}
                    onPress={() => {
                      setSelectedSize(s);
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    }}
                  >
                    <Text style={[styles.sizeText, selectedSize === s && styles.sizeTextActive]}>
                      {s}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {/* Colors */}
          {colors.length > 0 && (
            <View style={styles.optionSection}>
              <View style={styles.optionHeader}>
                <Text style={styles.optionTitle}>Color</Text>
                {selectedColor && (
                  <Text style={styles.optionSelected}>{selectedColor}</Text>
                )}
              </View>
              <View style={styles.optionRow}>
                {colors.map((c) => (
                  <Pressable
                    key={c}
                    style={[styles.colorChip, selectedColor === c && styles.colorChipActive]}
                    onPress={() => {
                      setSelectedColor(c);
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    }}
                  >
                    <Text style={[styles.colorText, selectedColor === c && styles.colorTextActive]}>
                      {c}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {/* Description */}
          {product.description && (
            <View style={styles.descSection}>
              <Text style={styles.descTitle}>About this piece</Text>
              <Text style={styles.descText}>{product.description}</Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Add to bag */}
      <View style={[styles.addBar, { paddingBottom: bottomPad + 12 }]}>
        <View style={styles.priceInBar}>
          <Text style={styles.barLabel}>Total</Text>
          <Text style={styles.barPrice}>₹{displayPrice.toLocaleString("en-IN")}</Text>
        </View>
        <Pressable
          style={({ pressed }) => [styles.addBtn, { opacity: pressed || adding ? 0.85 : 1 }]}
          onPress={handleAddToCart}
          disabled={adding}
        >
          {adding ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Feather name="plus" size={18} color="#fff" />
              <Text style={styles.addBtnText}>Add to Bag</Text>
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.surface },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 40 },
  backBtn: { padding: 20 },
  overlayBtn: {
    position: "absolute",
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  dotsRow: {
    position: "absolute",
    bottom: 12,
    width: "100%",
    flexDirection: "row",
    justifyContent: "center",
    gap: 5,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "rgba(0,0,0,0.2)" },
  dotActive: { width: 18, backgroundColor: Colors.primary },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -20,
    padding: 20,
    gap: 18,
  },
  sheetPill: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: "center",
    marginBottom: 4,
  },
  namePriceRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  catLabel: {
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
  price: { fontSize: 22, fontFamily: "Inter_700Bold", color: Colors.primary },
  promiseRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    backgroundColor: Colors.background,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 8,
  },
  promiseItem: { alignItems: "center", gap: 5, flex: 1 },
  promiseDivider: { width: 1, height: 28, backgroundColor: Colors.border },
  promiseText: { fontSize: 11, fontFamily: "Inter_500Medium", color: Colors.text },
  optionSection: { gap: 12 },
  optionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  optionTitle: { fontSize: 15, fontFamily: "Inter_700Bold", color: Colors.text },
  optionSelected: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.primary },
  optionRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  sizeChip: {
    minWidth: 48,
    height: 44,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    backgroundColor: Colors.surface,
  },
  sizeChipActive: { borderColor: Colors.primary, backgroundColor: Colors.primary },
  sizeText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.text },
  sizeTextActive: { color: "#fff" },
  colorChip: {
    paddingHorizontal: 16,
    height: 36,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.surface,
  },
  colorChipActive: { borderColor: Colors.primary, backgroundColor: Colors.primary + "12" },
  colorText: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.text },
  colorTextActive: { color: Colors.primary, fontFamily: "Inter_600SemiBold" },
  descSection: { gap: 8 },
  descTitle: { fontSize: 15, fontFamily: "Inter_700Bold", color: Colors.text },
  descText: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary, lineHeight: 22 },
  errorText: { fontSize: 18, fontFamily: "Inter_500Medium", color: Colors.textSecondary },
  retryBtn: {
    marginTop: 8,
    backgroundColor: Colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
  },
  retryBtnText: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  addBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 14,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  priceInBar: { flex: 0.4 },
  barLabel: { fontSize: 12, fontFamily: "Inter_500Medium", color: Colors.textSecondary },
  barPrice: { fontSize: 20, fontFamily: "Inter_700Bold", color: Colors.primary },
  addBtn: {
    flex: 0.6,
    backgroundColor: Colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
    borderRadius: 14,
  },
  addBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
});
