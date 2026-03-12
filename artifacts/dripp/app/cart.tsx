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

function CartItemRow({ item }: { item: CartItem }) {
  const { updateItem, removeItem } = useCart();
  const imageUrl = item.variant?.images?.[0] || null;
  const name = item.variant?.product?.name || "Item";
  const price = item.variant?.price || 0;

  return (
    <View style={styles.cartRow}>
      <View style={styles.cartImage}>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.imagePlaceholder]}>
            <Feather name="image" size={24} color={Colors.textTertiary} />
          </View>
        )}
      </View>
      <View style={styles.cartInfo}>
        <Text style={styles.cartName} numberOfLines={2}>{name}</Text>
        {item.variant?.size && (
          <Text style={styles.cartMeta}>Size: {item.variant.size}</Text>
        )}
        {item.variant?.color && (
          <Text style={styles.cartMeta}>Color: {item.variant.color}</Text>
        )}
        <Text style={styles.cartPrice}>₹{price.toLocaleString()}</Text>
      </View>
      <View style={styles.cartRight}>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            removeItem(item.id);
          }}
          style={styles.removeBtn}
        >
          <Feather name="trash-2" size={16} color={Colors.danger} />
        </Pressable>
        <View style={styles.qtyRow}>
          <Pressable
            style={styles.qtyBtn}
            onPress={() => {
              if (item.quantity <= 1) {
                removeItem(item.id);
              } else {
                updateItem(item.id, item.quantity - 1);
              }
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }}
          >
            <Feather name="minus" size={14} color={Colors.text} />
          </Pressable>
          <Text style={styles.qty}>{item.quantity}</Text>
          <Pressable
            style={styles.qtyBtn}
            onPress={() => {
              updateItem(item.id, item.quantity + 1);
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }}
          >
            <Feather name="plus" size={14} color={Colors.text} />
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

  const total = items.reduce((sum, item) => {
    return sum + (item.variant?.price || 0) * item.quantity;
  }, 0);

  const handleCheckout = () => {
    if (isGuest) {
      Alert.alert(
        "Sign In Required",
        "Please sign in to proceed to checkout",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Sign In", onPress: () => router.push("/(auth)/login") },
        ]
      );
      return;
    }
    router.push("/checkout");
  };

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </Pressable>
        <Text style={styles.title}>My Bag</Text>
        <Text style={styles.itemCount}>{itemCount} items</Text>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.center}>
          <Feather name="shopping-bag" size={56} color={Colors.textTertiary} />
          <Text style={styles.emptyTitle}>Your bag is empty</Text>
          <Text style={styles.emptySubtitle}>Add items you'd like to try</Text>
          <Pressable
            style={styles.shopBtn}
            onPress={() => router.push("/(tabs)/")}
          >
            <Text style={styles.shopBtnText}>Browse Collection</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {/* 5-item limit warning */}
          {itemCount >= 4 && (
            <View style={styles.warningBanner}>
              <Feather name="info" size={14} color={Colors.warning} />
              <Text style={styles.warningText}>
                Max 5 items per order ({5 - itemCount} more allowed)
              </Text>
            </View>
          )}

          <FlatList
            data={items}
            keyExtractor={(i) => i.id}
            contentContainerStyle={[
              styles.list,
              { paddingBottom: bottomPad + 140 },
            ]}
            showsVerticalScrollIndicator={false}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            renderItem={({ item }) => <CartItemRow item={item} />}
          />

          {/* Summary & Checkout */}
          <View style={[styles.bottomBar, { paddingBottom: bottomPad + 16 }]}>
            {/* DRIPP badge */}
            <View style={styles.drippInfo}>
              <Feather name="clock" size={14} color={Colors.success} />
              <Text style={styles.drippInfoText}>Try for 60 mins after delivery</Text>
            </View>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalAmount}>₹{total.toLocaleString()}</Text>
            </View>
            <Pressable
              style={({ pressed }) => [
                styles.checkoutBtn,
                { opacity: pressed ? 0.85 : 1 },
              ]}
              onPress={handleCheckout}
            >
              <Text style={styles.checkoutBtnText}>Proceed to Checkout</Text>
              <Feather name="arrow-right" size={18} color="#fff" />
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    flex: 1,
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  itemCount: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    marginTop: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    textAlign: "center",
  },
  shopBtn: {
    marginTop: 12,
    backgroundColor: Colors.primary,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
  },
  shopBtnText: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  warningBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginHorizontal: 20,
    marginBottom: 8,
    backgroundColor: Colors.warning + "18",
    padding: 10,
    borderRadius: 10,
  },
  warningText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.warning,
  },
  list: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  separator: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: 12,
  },
  cartRow: {
    flexDirection: "row",
    gap: 12,
  },
  cartImage: {
    width: 80,
    height: 100,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: Colors.surfaceSecondary,
  },
  imagePlaceholder: {
    alignItems: "center",
    justifyContent: "center",
  },
  cartInfo: {
    flex: 1,
    gap: 4,
  },
  cartName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    lineHeight: 22,
  },
  cartMeta: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
  },
  cartPrice: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: Colors.primary,
    marginTop: 4,
  },
  cartRight: {
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  removeBtn: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  qtyBtn: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  qty: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    minWidth: 20,
    textAlign: "center",
  },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.surface,
    paddingHorizontal: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: 12,
  },
  drippInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.success + "18",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  drippInfoText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.success,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  totalLabel: {
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
  totalAmount: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.primary,
  },
  checkoutBtn: {
    backgroundColor: Colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
    borderRadius: 14,
  },
  checkoutBtnText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
});
