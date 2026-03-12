import React, { useEffect } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
  Alert,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { api } from "@/lib/api";

type OrderTracking = {
  status: string;
  eta?: string;
};

type Order = {
  id: string;
  status: string;
  createdAt: string;
  totalAmount?: number;
  items?: {
    id: string;
    quantity: number;
    variant?: { price: number; size?: string; color?: string; product?: { name: string } };
  }[];
  address?: { addressLine1: string; city: string; pincode: string };
  driverName?: string;
  driverPhone?: string;
};

const STATUS_STEPS = [
  { key: "PLACED", label: "Order Placed", icon: "check-circle" },
  { key: "CONFIRMED", label: "Confirmed", icon: "thumbs-up" },
  { key: "PACKED", label: "Packed", icon: "package" },
  { key: "OUT_FOR_DELIVERY", label: "Out for Delivery", icon: "truck" },
  { key: "DELIVERED", label: "Delivered", icon: "map-pin" },
];

const STATUS_ORDER = ["PLACED", "CONFIRMED", "PACKED", "OUT_FOR_DELIVERY", "DELIVERED", "TRY_ACTIVE", "RETURN_REVIEW", "COMPLETED"];

function getStepIndex(status: string) {
  const idx = STATUS_ORDER.indexOf(status);
  return idx === -1 ? 0 : idx;
}

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["order", id],
    queryFn: () => api.get<{ order: Order }>(`/orders/${id}`),
    refetchInterval: 30000,
  });

  const { data: trackingData } = useQuery({
    queryKey: ["tracking", id],
    queryFn: () => api.get<OrderTracking>(`/orders/${id}/tracking`),
    refetchInterval: 30000,
  });

  const order = data?.order;
  const tracking = trackingData;

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const currentStepIdx = order ? getStepIndex(order.status) : 0;
  const isTryActive = order?.status === "TRY_ACTIVE";
  const isDelivered = order?.status === "DELIVERED" || isTryActive || order?.status === "RETURN_REVIEW" || order?.status === "COMPLETED";

  const handleCancelOrder = async () => {
    Alert.alert("Cancel Order", "Are you sure you want to cancel this order?", [
      { text: "No", style: "cancel" },
      {
        text: "Yes, Cancel",
        style: "destructive",
        onPress: async () => {
          try {
            await api.patch(`/orders/${id}/cancel`);
            refetch();
          } catch (e: any) {
            Alert.alert("Error", e.message || "Could not cancel order");
          }
        },
      },
    ]);
  };

  if (isLoading || !order) {
    return (
      <View style={[styles.container, { paddingTop: topPad }]}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </Pressable>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </Pressable>
        <View>
          <Text style={styles.title}>Order #{id?.slice(-6).toUpperCase()}</Text>
          <Text style={styles.date}>
            {new Date(order.createdAt).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: bottomPad + 40 }]}
      >
        {/* Try Session Banner */}
        {isTryActive && (
          <Pressable
            style={styles.tryBanner}
            onPress={() => router.push({ pathname: "/try-session/[orderId]", params: { orderId: id! } })}
          >
            <View style={styles.tryBannerLeft}>
              <Feather name="clock" size={20} color="#fff" />
              <View>
                <Text style={styles.tryBannerTitle}>Try Session Active!</Text>
                <Text style={styles.tryBannerSub}>Tap to manage your 60-min try session</Text>
              </View>
            </View>
            <Feather name="chevron-right" size={20} color="#fff" />
          </Pressable>
        )}

        {/* ETA */}
        {tracking?.eta && !isDelivered && (
          <View style={styles.etaCard}>
            <Feather name="truck" size={18} color={Colors.primary} />
            <View>
              <Text style={styles.etaLabel}>Estimated Arrival</Text>
              <Text style={styles.etaValue}>{tracking.eta}</Text>
            </View>
          </View>
        )}

        {/* Tracking Steps */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Tracking</Text>
          <View style={styles.stepsContainer}>
            {STATUS_STEPS.map((step, idx) => {
              const isCompleted = idx <= currentStepIdx;
              const isCurrent = idx === currentStepIdx && currentStepIdx < STATUS_STEPS.length;
              const isLast = idx === STATUS_STEPS.length - 1;
              return (
                <View key={step.key} style={styles.stepRow}>
                  <View style={styles.stepLeft}>
                    <View
                      style={[
                        styles.stepCircle,
                        isCompleted && styles.stepCircleActive,
                        isCurrent && styles.stepCircleCurrent,
                      ]}
                    >
                      <Feather
                        name={step.icon as any}
                        size={14}
                        color={isCompleted ? "#fff" : Colors.textTertiary}
                      />
                    </View>
                    {!isLast && (
                      <View style={[styles.stepLine, isCompleted && idx < currentStepIdx && styles.stepLineActive]} />
                    )}
                  </View>
                  <Text style={[styles.stepLabel, isCompleted && styles.stepLabelActive]}>
                    {step.label}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Driver Info */}
        {order.driverName && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Delivery Partner</Text>
            <View style={styles.driverRow}>
              <View style={styles.driverAvatar}>
                <Feather name="user" size={20} color={Colors.textSecondary} />
              </View>
              <View>
                <Text style={styles.driverName}>{order.driverName}</Text>
                {order.driverPhone && (
                  <Text style={styles.driverPhone}>{order.driverPhone}</Text>
                )}
              </View>
            </View>
          </View>
        )}

        {/* Order Items */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Items</Text>
          {order.items?.map((item) => (
            <View key={item.id} style={styles.itemRow}>
              <View style={styles.itemDot} />
              <View style={styles.itemInfo}>
                <Text style={styles.itemName}>
                  {item.variant?.product?.name || "Item"}
                  {item.variant?.size ? ` — ${item.variant.size}` : ""}
                </Text>
                <Text style={styles.itemMeta}>Qty: {item.quantity}</Text>
              </View>
              <Text style={styles.itemPrice}>
                ₹{((item.variant?.price || 0) * item.quantity).toLocaleString()}
              </Text>
            </View>
          ))}
          {order.totalAmount != null && (
            <>
              <View style={styles.divider} />
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total Paid</Text>
                <Text style={styles.totalAmount}>₹{order.totalAmount.toLocaleString()}</Text>
              </View>
            </>
          )}
        </View>

        {/* Delivery Address */}
        {order.address && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Delivery Address</Text>
            <Text style={styles.addressText}>{order.address.addressLine1}</Text>
            <Text style={styles.addressText}>
              {order.address.city}, {order.address.pincode}
            </Text>
          </View>
        )}

        {/* Cancel Button */}
        {["PLACED", "CONFIRMED"].includes(order.status) && (
          <Pressable style={styles.cancelBtn} onPress={handleCancelOrder}>
            <Text style={styles.cancelBtnText}>Cancel Order</Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  backBtn: {
    width: 40, height: 40, alignItems: "center", justifyContent: "center",
  },
  title: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  date: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
  },
  scroll: {
    paddingHorizontal: 20,
    gap: 16,
  },
  tryBanner: {
    backgroundColor: Colors.success,
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  tryBannerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  tryBannerTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: "#fff",
  },
  tryBannerSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.85)",
  },
  etaCard: {
    backgroundColor: Colors.primary + "10",
    borderRadius: 12,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  etaLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
  etaValue: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: Colors.primary,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  stepsContainer: { gap: 0 },
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  stepLeft: {
    alignItems: "center",
    width: 28,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: Colors.border,
  },
  stepCircleActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  stepCircleCurrent: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  stepLine: {
    width: 2,
    height: 24,
    backgroundColor: Colors.border,
    marginTop: 2,
  },
  stepLineActive: {
    backgroundColor: Colors.primary,
  },
  stepLabel: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textTertiary,
    paddingTop: 5,
    paddingBottom: 20,
  },
  stepLabelActive: {
    color: Colors.text,
    fontFamily: "Inter_600SemiBold",
  },
  driverRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  driverAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  driverName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  driverPhone: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  itemDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primary,
  },
  itemInfo: { flex: 1 },
  itemName: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.text,
  },
  itemMeta: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
  },
  itemPrice: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    color: Colors.primary,
  },
  divider: { height: 1, backgroundColor: Colors.border },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  totalLabel: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  totalAmount: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: Colors.primary,
  },
  addressText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    lineHeight: 22,
  },
  cancelBtn: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.danger,
    alignItems: "center",
  },
  cancelBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.danger,
  },
});
