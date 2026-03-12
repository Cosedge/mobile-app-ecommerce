import React from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
  Platform,
} from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { SymbolView } from "expo-symbols";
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

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: string }> = {
  PLACED: { label: "Placed", color: "#007AFF", icon: "check-circle" },
  CONFIRMED: { label: "Confirmed", color: "#007AFF", icon: "check-circle" },
  PACKED: { label: "Packed", color: "#FF9500", icon: "package" },
  OUT_FOR_DELIVERY: { label: "Out for Delivery", color: "#FF9500", icon: "truck" },
  DELIVERED: { label: "Delivered", color: Colors.success, icon: "map-pin" },
  TRY_ACTIVE: { label: "Try Session Active", color: Colors.success, icon: "clock" },
  RETURN_REVIEW: { label: "Return Review", color: Colors.warning, icon: "refresh-cw" },
  COMPLETED: { label: "Completed", color: Colors.textSecondary, icon: "check" },
};

function OrderCard({ order }: { order: Order }) {
  const cfg = STATUS_CONFIG[order.status] || {
    label: order.status,
    color: Colors.textSecondary,
    icon: "circle",
  };
  const itemCount = order.items?.reduce((s, i) => s + i.quantity, 0) ?? 0;
  const firstProductName =
    order.items?.[0]?.variant?.product?.name || "Order";

  return (
    <Pressable
      style={({ pressed }) => [styles.card, { opacity: pressed ? 0.92 : 1 }]}
      onPress={() =>
        router.push({ pathname: "/order/[id]", params: { id: order.id } })
      }
    >
      <View style={styles.cardTop}>
        <View>
          <Text style={styles.orderId}>Order #{order.id.slice(-6).toUpperCase()}</Text>
          <Text style={styles.orderDate}>
            {new Date(order.createdAt).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: cfg.color + "18" }]}>
          <Feather name={cfg.icon as any} size={12} color={cfg.color} />
          <Text style={[styles.statusText, { color: cfg.color }]}>{cfg.label}</Text>
        </View>
      </View>
      <View style={styles.divider} />
      <View style={styles.cardBottom}>
        <Text style={styles.orderSummary} numberOfLines={1}>
          {firstProductName}
          {itemCount > 1 ? ` +${itemCount - 1} more` : ""}
        </Text>
        {order.totalAmount != null && (
          <Text style={styles.orderAmount}>₹{order.totalAmount.toLocaleString()}</Text>
        )}
      </View>
    </Pressable>
  );
}

export default function OrdersScreen() {
  const insets = useSafeAreaInsets();
  const { isGuest } = useAuth();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["orders"],
    queryFn: () => api.get<{ orders: Order[] }>("/orders"),
    enabled: !isGuest,
  });

  const orders = data?.orders || [];
  const topOffset = Platform.OS === "web" ? 67 : insets.top;

  if (isGuest) {
    return (
      <View style={[styles.container, { paddingTop: topOffset }]}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>My Orders</Text>
        </View>
        <View style={styles.center}>
          <Feather name="shopping-bag" size={48} color={Colors.textTertiary} />
          <Text style={styles.emptyTitle}>Sign in to see orders</Text>
          <Text style={styles.emptySubtitle}>
            Track your deliveries and try sessions
          </Text>
          <Pressable
            style={styles.signInBtn}
            onPress={() => router.push("/(auth)/login")}
          >
            <Text style={styles.signInBtnText}>Sign In</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: topOffset }]}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>My Orders</Text>
      </View>
      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.center}>
          <Feather name="shopping-bag" size={48} color={Colors.textTertiary} />
          <Text style={styles.emptyTitle}>No orders yet</Text>
          <Text style={styles.emptySubtitle}>
            Your orders will appear here
          </Text>
          <Pressable
            style={styles.signInBtn}
            onPress={() => router.push("/(tabs)/")}
          >
            <Text style={styles.signInBtnText}>Start Shopping</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(o) => o.id}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: insets.bottom + 100 },
          ]}
          showsVerticalScrollIndicator={false}
          onRefresh={refetch}
          refreshing={isLoading}
          renderItem={({ item }) => <OrderCard order={item} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  headerRow: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  title: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  list: {
    paddingHorizontal: 20,
    gap: 12,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  orderId: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  orderDate: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: 12,
  },
  cardBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  orderSummary: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginRight: 8,
  },
  orderAmount: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: Colors.primary,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 40,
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
  signInBtn: {
    marginTop: 16,
    backgroundColor: Colors.primary,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
  },
  signInBtnText: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
});
