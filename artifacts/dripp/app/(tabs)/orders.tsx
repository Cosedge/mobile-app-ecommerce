import React, { useCallback, useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

type Order = {
  id: string;
  status: string;
  createdAt: string;
  totalAmount?: number;
  items?: { quantity: number; variant?: { product?: { name: string } } }[];
};

const STATUS_MAP: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  PLACED: { label: "Order Placed", color: "#007AFF", bg: "#EBF5FF", icon: "check-circle" },
  CONFIRMED: { label: "Confirmed", color: "#007AFF", bg: "#EBF5FF", icon: "thumbs-up" },
  PACKED: { label: "Packed & Ready", color: "#FF9500", bg: "#FFF5E6", icon: "package" },
  OUT_FOR_DELIVERY: { label: "On the Way", color: "#FF9500", bg: "#FFF5E6", icon: "truck" },
  DELIVERED: { label: "Delivered", color: "#30D158", bg: "#E8FAF0", icon: "map-pin" },
  TRY_ACTIVE: { label: "Try Session Active", color: "#30D158", bg: "#E8FAF0", icon: "clock" },
  RETURN_REVIEW: { label: "Return in Review", color: "#8E8E93", bg: "#F5F5F5", icon: "refresh-cw" },
  COMPLETED: { label: "Completed", color: "#8E8E93", bg: "#F5F5F5", icon: "check" },
  CANCELLED: { label: "Cancelled", color: "#FF3B2F", bg: "#FFF0EF", icon: "x-circle" },
};

function OrderCard({ order }: { order: Order }) {
  const cfg = STATUS_MAP[order.status] ?? {
    label: order.status,
    color: Colors.textSecondary,
    bg: Colors.surfaceSecondary,
    icon: "circle",
  };
  const totalQty = order.items?.reduce((s, i) => s + (i.quantity ?? 0), 0) ?? 0;
  const firstName = order.items?.[0]?.variant?.product?.name ?? "Your order";
  const isTryActive = order.status === "TRY_ACTIVE";

  return (
    <Pressable
      style={({ pressed }) => [styles.card, { opacity: pressed ? 0.94 : 1 }]}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (isTryActive) {
          router.push({ pathname: "/try-session/[orderId]", params: { orderId: order.id } });
        } else {
          router.push({ pathname: "/order/[id]", params: { id: order.id } });
        }
      }}
    >
      {/* Try session urgent banner */}
      {isTryActive && (
        <View style={styles.tryBanner}>
          <Feather name="clock" size={13} color="#fff" />
          <Text style={styles.tryBannerText}>Try session active — tap to manage</Text>
          <Feather name="chevron-right" size={14} color="#fff" />
        </View>
      )}

      <View style={styles.cardInner}>
        <View style={styles.cardLeft}>
          <Text style={styles.orderNum}>#{order.id.slice(-8).toUpperCase()}</Text>
          <Text style={styles.orderDate}>
            {new Date(order.createdAt).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </Text>
          <Text style={styles.orderItems} numberOfLines={1}>
            {firstName}
            {totalQty > 1 ? ` + ${totalQty - 1} more` : ""}
          </Text>
        </View>
        <View style={styles.cardRight}>
          <View style={[styles.statusPill, { backgroundColor: cfg.bg }]}>
            <Feather name={cfg.icon as any} size={11} color={cfg.color} />
            <Text style={[styles.statusText, { color: cfg.color }]}>{cfg.label}</Text>
          </View>
          {order.totalAmount != null && (
            <Text style={styles.amount}>₹{order.totalAmount.toLocaleString("en-IN")}</Text>
          )}
        </View>
      </View>
    </Pressable>
  );
}

export default function OrdersScreen() {
  const insets = useSafeAreaInsets();
  const { isGuest } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["orders"],
    queryFn: () => api.get<any>("/orders"),
    enabled: !isGuest,
  });

  const orders: Order[] = data
    ? Array.isArray(data)
      ? data
      : data.orders ?? []
    : [];

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  if (isGuest) {
    return (
      <View style={[styles.container, { paddingTop: topPad }]}>
        <Text style={styles.screenTitle}>My Orders</Text>
        <View style={styles.guestWrap}>
          <View style={styles.guestIcon}>
            <Feather name="shopping-bag" size={34} color={Colors.textTertiary} />
          </View>
          <Text style={styles.guestTitle}>Sign in to see your orders</Text>
          <Text style={styles.guestSub}>Track deliveries and manage your try sessions</Text>
          <Pressable style={styles.signInBtn} onPress={() => router.push("/(auth)/login")}>
            <Text style={styles.signInBtnText}>Sign In</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <Text style={styles.screenTitle}>My Orders</Text>

      {isLoading && orders.length === 0 ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(o) => o.id}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: bottomPad + 100 },
          ]}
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
                <Feather name="shopping-bag" size={32} color={Colors.textTertiary} />
              </View>
              <Text style={styles.emptyTitle}>No orders yet</Text>
              <Text style={styles.emptySub}>Your order history will appear here</Text>
              <Pressable
                style={styles.shopBtn}
                onPress={() => router.push("/(tabs)/")}
              >
                <Text style={styles.shopBtnText}>Start Shopping</Text>
              </Pressable>
            </View>
          }
          renderItem={({ item }) => <OrderCard order={item} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  screenTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  list: { paddingHorizontal: 16, gap: 12 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: "hidden",
  },
  tryBanner: {
    backgroundColor: Colors.success,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  tryBannerText: {
    flex: 1,
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  cardInner: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    padding: 14,
    gap: 8,
  },
  cardLeft: { flex: 1, gap: 3 },
  cardRight: { alignItems: "flex-end", gap: 8 },
  orderNum: { fontSize: 15, fontFamily: "Inter_700Bold", color: Colors.text },
  orderDate: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  orderItems: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 20,
  },
  statusText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  amount: { fontSize: 16, fontFamily: "Inter_700Bold", color: Colors.primary },
  guestWrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 40 },
  guestIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  guestTitle: { fontSize: 20, fontFamily: "Inter_600SemiBold", color: Colors.text },
  guestSub: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary, textAlign: "center" },
  signInBtn: {
    marginTop: 16,
    backgroundColor: Colors.primary,
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 14,
  },
  signInBtnText: { color: "#fff", fontSize: 15, fontFamily: "Inter_600SemiBold" },
  emptyWrap: { alignItems: "center", justifyContent: "center", paddingTop: 80, gap: 8, paddingHorizontal: 40 },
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
  emptySub: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary, textAlign: "center" },
  shopBtn: {
    marginTop: 16,
    backgroundColor: Colors.primary,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 12,
  },
  shopBtnText: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
});
