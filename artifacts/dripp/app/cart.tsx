import React from "react";
import {
  Alert,
  FlatList,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useCart, type CartItem } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { Skeleton } from "@/components/Skeleton";

function CartRow({ item }: { item: CartItem }) {
  const { updateItem, removeItem } = useCart();
  const imageUrl = item.variant?.images?.[0] ?? null;
  const name = item.variant?.product?.name ?? "Item";
  const price = item.variant?.price ?? 0;
  const size = item.variant?.size;
  const color = item.variant?.color;

  return (
    <View style={styles.row}>
      <View style={styles.rowImg}>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          <View style={styles.imgPlaceholder}>
            <Feather name="image" size={22} color={Colors.textTertiary} />
          </View>
        )}
      </View>
      <View style={styles.rowInfo}>
        <Text style={styles.rowName} numberOfLines={2}>{name}</Text>
        <View style={styles.metaRow}>
          {size ? <Text style={styles.rowMeta}>{size}</Text> : null}
          {size && color ? <Text style={styles.rowMeta}>·</Text> : null}
          {color ? <Text style={styles.rowMeta}>{color}</Text> : null}
        </View>
        <Text style={styles.rowPrice}>₹{price.toLocaleString("en-IN")}</Text>
      </View>
      <View style={styles.rowActions}>
        <Pressable
          style={styles.deleteBtn}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            removeItem(item.id);
          }}
          hitSlop={8}
        >
          <Feather name="trash-2" size={15} color={Colors.danger} />
        </Pressable>
        <View style={styles.qtyControl}>
          <Pressable
            style={styles.qtyBtn}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              if (item.quantity <= 1) removeItem(item.id);
              else updateItem(item.id, item.quantity - 1);
            }}
          >
            <Feather name="minus" size={13} color={Colors.text} />
          </Pressable>
          <Text style={styles.qtyNum}>{item.quantity}</Text>
          <Pressable
            style={styles.qtyBtn}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              updateItem(item.id, item.quantity + 1);
            }}
          >
            <Feather name="plus" size={13} color={Colors.text} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export default function CartScreen() {
  const insets = useSafeAreaInsets();
  const { items, itemCount, isLoading } = useCart();
  const { isGuest } = useAuth();

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const total = items.reduce((s, i) => s + (i.variant?.price ?? 0) * i.quantity, 0);
  const maxItems = 5;
  const slotsLeft = maxItems - itemCount;

  const handleCheckout = () => {
    if (isGuest) {
      Alert.alert("Sign In Required", "Please sign in to checkout", [
        { text: "Cancel", style: "cancel" },
        { text: "Sign In", onPress: () => router.push("/(auth)/login") },
      ]);
      return;
    }
    if (items.length === 0) return;
    router.push("/checkout");
  };

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable style={styles.back} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </Pressable>
        <Text style={styles.title}>My Bag</Text>
        {itemCount > 0 && (
          <Text style={styles.countLabel}>{itemCount}/{maxItems} items</Text>
        )}
      </View>

      {isLoading ? (
        <View style={styles.skeletonWrap}>
          {[1, 2, 3].map((k) => (
            <View key={k} style={styles.skeletonRow}>
              <Skeleton height={85} width={85} borderRadius={12} />
              <View style={{ flex: 1, gap: 8 }}>
                <Skeleton height={14} />
                <Skeleton height={12} width="50%" />
                <Skeleton height={16} width="35%" />
              </View>
            </View>
          ))}
        </View>
      ) : items.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Feather name="shopping-bag" size={36} color={Colors.textTertiary} />
          </View>
          <Text style={styles.emptyTitle}>Your bag is empty</Text>
          <Text style={styles.emptySub}>Add items you want to try on</Text>
          <Pressable style={styles.browseBtn} onPress={() => router.push("/(tabs)/")}>
            <Text style={styles.browseBtnText}>Browse Collection</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {/* Max items hint */}
          {slotsLeft <= 2 && slotsLeft > 0 && (
            <View style={styles.limitBanner}>
              <Feather name="alert-circle" size={14} color={Colors.warning} />
              <Text style={styles.limitText}>
                {slotsLeft} slot{slotsLeft !== 1 ? "s" : ""} remaining (max {maxItems} items)
              </Text>
            </View>
          )}
          {slotsLeft === 0 && (
            <View style={[styles.limitBanner, { backgroundColor: Colors.danger + "15" }]}>
              <Feather name="alert-triangle" size={14} color={Colors.danger} />
              <Text style={[styles.limitText, { color: Colors.danger }]}>Bag is full (max 5 items)</Text>
            </View>
          )}

          <FlatList
            data={items}
            keyExtractor={(i) => i.id}
            contentContainerStyle={[styles.list, { paddingBottom: bottomPad + 180 }]}
            showsVerticalScrollIndicator={false}
            ItemSeparatorComponent={() => <View style={styles.sep} />}
            renderItem={({ item }) => <CartRow item={item} />}
          />

          {/* Bottom summary */}
          <View style={[styles.footer, { paddingBottom: bottomPad + 16 }]}>
            {/* Promise */}
            <View style={styles.promiseStrip}>
              <Feather name="clock" size={13} color={Colors.success} />
              <Text style={styles.promiseText}>60-min try after delivery · Free returns</Text>
            </View>
            {/* Price row */}
            <View style={styles.priceRow}>
              <View>
                <Text style={styles.priceLabel}>Order Total</Text>
                <Text style={styles.priceTotal}>₹{total.toLocaleString("en-IN")}</Text>
              </View>
              <Pressable
                style={({ pressed }) => [
                  styles.checkoutBtn,
                  { opacity: pressed ? 0.85 : 1 },
                ]}
                onPress={handleCheckout}
              >
                <Text style={styles.checkoutBtnText}>Checkout</Text>
                <Feather name="arrow-right" size={17} color="#fff" />
              </Pressable>
            </View>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
  },
  back: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, fontSize: 22, fontFamily: "Inter_700Bold", color: Colors.text },
  countLabel: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.textSecondary },
  skeletonWrap: { paddingHorizontal: 16, gap: 16, paddingTop: 8 },
  skeletonRow: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  limitBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginHorizontal: 16,
    marginBottom: 8,
    backgroundColor: Colors.warning + "18",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  limitText: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.warning },
  list: { paddingHorizontal: 16, paddingTop: 4 },
  sep: { height: 1, backgroundColor: Colors.border, marginVertical: 12 },
  row: { flexDirection: "row", gap: 12 },
  rowImg: {
    width: 86,
    height: 106,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: Colors.surfaceSecondary,
    position: "relative",
  },
  imgPlaceholder: { flex: 1, alignItems: "center", justifyContent: "center" },
  rowInfo: { flex: 1, justifyContent: "space-between", paddingVertical: 2 },
  rowName: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.text, lineHeight: 20 },
  metaRow: { flexDirection: "row", gap: 4 },
  rowMeta: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  rowPrice: { fontSize: 16, fontFamily: "Inter_700Bold", color: Colors.primary },
  rowActions: { alignItems: "flex-end", justifyContent: "space-between" },
  deleteBtn: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: Colors.danger + "12",
  },
  qtyControl: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  qtyBtn: { width: 22, height: 22, alignItems: "center", justifyContent: "center" },
  qtyNum: { fontSize: 15, fontFamily: "Inter_700Bold", color: Colors.text, minWidth: 18, textAlign: "center" },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.surface,
    paddingHorizontal: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: 10,
  },
  promiseStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.success + "14",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  promiseText: { fontSize: 12, fontFamily: "Inter_500Medium", color: Colors.success },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  priceLabel: { fontSize: 12, fontFamily: "Inter_500Medium", color: Colors.textSecondary },
  priceTotal: { fontSize: 22, fontFamily: "Inter_700Bold", color: Colors.primary },
  checkoutBtn: {
    flex: 1,
    backgroundColor: Colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
    borderRadius: 14,
  },
  checkoutBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 40 },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  emptyTitle: { fontSize: 20, fontFamily: "Inter_600SemiBold", color: Colors.text },
  emptySub: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary, textAlign: "center" },
  browseBtn: {
    marginTop: 16,
    backgroundColor: Colors.primary,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 14,
  },
  browseBtnText: { color: "#fff", fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
