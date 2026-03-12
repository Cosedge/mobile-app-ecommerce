import React, { useState, useRef, useCallback } from "react";
import {
  Animated,
  FlatList,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { api } from "@/lib/api";
import { useCart } from "@/context/CartContext";
import { ProductCardSkeleton } from "@/components/Skeleton";

type Product = {
  id: string;
  name: string;
  slug: string;
  price?: number;
  images?: string[];
  description?: string;
  category?: { name: string; id?: string };
  variants?: { price: number; id: string }[];
};

type Category = { id: string; name: string };

const ALL = "all";

function ProductCard({ item, index }: { item: Product; index: number }) {
  const imageUrl = item.images?.[0] ?? null;
  const price = item.variants?.[0]?.price ?? item.price ?? 0;
  const scale = useRef(new Animated.Value(1)).current;

  const onPressIn = () =>
    Animated.spring(scale, { toValue: 0.97, useNativeDriver: true, speed: 30 }).start();
  const onPressOut = () =>
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 30 }).start();

  return (
    <Animated.View style={[{ transform: [{ scale }] }, styles.cardWrap]}>
      <Pressable
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          router.push({ pathname: "/product/[slug]", params: { slug: item.slug } });
        }}
        style={styles.card}
      >
        <View style={styles.cardImage}>
          {imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Feather name="image" size={28} color={Colors.textTertiary} />
            </View>
          )}
          {/* Try badge */}
          <View style={styles.tryBadge}>
            <Text style={styles.tryBadgeText}>Try</Text>
          </View>
        </View>
        <View style={styles.cardInfo}>
          <Text style={styles.cardCategory} numberOfLines={1}>
            {item.category?.name ?? "Fashion"}
          </Text>
          <Text style={styles.cardName} numberOfLines={2}>
            {item.name}
          </Text>
          <View style={styles.cardPriceRow}>
            <Text style={styles.cardPrice}>₹{price.toLocaleString("en-IN")}</Text>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function ShopScreen() {
  const insets = useSafeAreaInsets();
  const { itemCount } = useCart();
  const [search, setSearch] = useState("");
  const [selectedCatId, setSelectedCatId] = useState<string>(ALL);
  const [refreshing, setRefreshing] = useState(false);
  const searchRef = useRef<TextInput>(null);

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  // Fetch categories
  const { data: catData } = useQuery({
    queryKey: ["categories"],
    queryFn: () => api.get<{ categories: Category[] } | Category[]>("/categories"),
  });
  const rawCats = catData
    ? Array.isArray(catData)
      ? catData
      : (catData as any).categories ?? []
    : [];
  const categories: Category[] = [{ id: ALL, name: "All" }, ...rawCats];

  // Fetch products — use /search?q= for search, /products for browse
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["products", search, selectedCatId],
    queryFn: async () => {
      if (search.trim().length > 0) {
        const res = await api.get<any>(`/search?q=${encodeURIComponent(search.trim())}`);
        return Array.isArray(res) ? res : res.products ?? res.results ?? [];
      }
      const params = new URLSearchParams();
      if (selectedCatId !== ALL) params.set("category", selectedCatId);
      const res = await api.get<any>(`/products?${params.toString()}`);
      return Array.isArray(res) ? res : res.products ?? [];
    },
    placeholderData: [],
  });

  const products: Product[] = (data as Product[]) ?? [];

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const renderSkeletons = () => (
    <View style={styles.skeletonRow}>
      <ProductCardSkeleton />
      <ProductCardSkeleton />
    </View>
  );

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.logo}>DRIPP</Text>
          <Text style={styles.tagline}>Try before you buy</Text>
        </View>
        <Pressable
          style={styles.cartBtn}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push("/cart");
          }}
        >
          <Feather name="shopping-bag" size={22} color={Colors.primary} />
          {itemCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{itemCount > 9 ? "9+" : itemCount}</Text>
            </View>
          )}
        </Pressable>
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <Pressable style={styles.searchBar} onPress={() => searchRef.current?.focus()}>
          <Feather name="search" size={16} color={Colors.textSecondary} />
          <TextInput
            ref={searchRef}
            style={styles.searchInput}
            placeholder="Search styles, brands..."
            placeholderTextColor={Colors.textTertiary}
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <Pressable
              hitSlop={8}
              onPress={() => {
                setSearch("");
                searchRef.current?.blur();
              }}
            >
              <Feather name="x-circle" size={16} color={Colors.textSecondary} />
            </Pressable>
          )}
        </Pressable>
      </View>

      {/* Categories horizontal scroll */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.catsContainer}
        style={styles.catsScroll}
      >
        {categories.map((c) => (
          <Pressable
            key={c.id}
            style={[styles.chip, selectedCatId === c.id && styles.chipActive]}
            onPress={() => {
              setSelectedCatId(c.id);
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }}
          >
            <Text style={[styles.chipText, selectedCatId === c.id && styles.chipTextActive]}>
              {c.name}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Products grid */}
      {isLoading ? (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, gap: 16 }}>
          {renderSkeletons()}
          {renderSkeletons()}
          {renderSkeletons()}
        </ScrollView>
      ) : (
        <FlatList
          data={products}
          keyExtractor={(p, i) => p.id ?? String(i)}
          numColumns={2}
          contentContainerStyle={[
            styles.grid,
            { paddingBottom: (Platform.OS === "web" ? 34 : insets.bottom) + 100 },
          ]}
          columnWrapperStyle={styles.gridRow}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={Colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <View style={styles.emptyIcon}>
                <Feather name="search" size={32} color={Colors.textTertiary} />
              </View>
              <Text style={styles.emptyTitle}>
                {search ? "No results found" : "No products available"}
              </Text>
              <Text style={styles.emptySubtitle}>
                {search ? `Try a different search term` : "Check back soon for new arrivals"}
              </Text>
              {search ? (
                <Pressable onPress={() => setSearch("")} style={styles.clearBtn}>
                  <Text style={styles.clearBtnText}>Clear Search</Text>
                </Pressable>
              ) : null}
            </View>
          }
          renderItem={({ item, index }) => <ProductCard item={item} index={index} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  logo: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    letterSpacing: 4,
    color: Colors.primary,
  },
  tagline: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 1,
  },
  cartBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: Colors.accent,
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: Colors.background,
  },
  badgeText: { color: "#fff", fontSize: 10, fontFamily: "Inter_700Bold" },
  searchWrap: { paddingHorizontal: 16, paddingBottom: 12 },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.text,
    padding: 0,
  },
  catsScroll: { maxHeight: 50 },
  catsContainer: {
    paddingHorizontal: 16,
    gap: 8,
    paddingBottom: 4,
    alignItems: "center",
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.text },
  chipTextActive: { color: "#fff" },
  grid: { paddingHorizontal: 16, paddingTop: 16 },
  gridRow: { justifyContent: "space-between", marginBottom: 14 },
  skeletonRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 14 },
  cardWrap: { width: "48.5%" },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardImage: {
    width: "100%",
    aspectRatio: 0.8,
    backgroundColor: Colors.surfaceSecondary,
    position: "relative",
  },
  imagePlaceholder: { flex: 1, alignItems: "center", justifyContent: "center" },
  tryBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: Colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tryBadgeText: { color: "#fff", fontSize: 10, fontFamily: "Inter_700Bold", letterSpacing: 0.5 },
  cardInfo: { padding: 10, gap: 3 },
  cardCategory: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  cardName: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    lineHeight: 18,
  },
  cardPriceRow: { flexDirection: "row", alignItems: "center", marginTop: 2 },
  cardPrice: { fontSize: 14, fontFamily: "Inter_700Bold", color: Colors.primary },
  emptyWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
    paddingHorizontal: 40,
    gap: 8,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold", color: Colors.text },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    textAlign: "center",
  },
  clearBtn: {
    marginTop: 12,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Colors.primary,
  },
  clearBtnText: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
});
