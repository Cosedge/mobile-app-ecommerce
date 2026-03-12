import React from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { api } from "@/lib/api";

type TrackingEvent = {
  id?: string;
  status?: string;
  description?: string;
  timestamp: string;
  location?: string;
};

type OrderItem = {
  id: string;
  quantity: number;
  variant?: {
    price?: number;
    size?: string;
    color?: string;
    product?: { name: string; slug: string };
    images?: string[];
  };
};

type Order = {
  id: string;
  status: string;
  createdAt: string;
  totalAmount?: number;
  items?: OrderItem[];
  address?: {
    addressLine1: string;
    addressLine2?: string;
    city: string;
    pincode: string;
    state?: string;
  };
};

const STATUS_STEPS = ["PLACED", "CONFIRMED", "PACKED", "OUT_FOR_DELIVERY", "DELIVERED", "TRY_ACTIVE", "COMPLETED"];

const STATUS_INFO: Record<string, { label: string; icon: string; color: string }> = {
  PLACED: { label: "Order Placed", icon: "check-circle", color: "#007AFF" },
  CONFIRMED: { label: "Confirmed", icon: "thumbs-up", color: "#007AFF" },
  PACKED: { label: "Packed", icon: "package", color: "#FF9500" },
  OUT_FOR_DELIVERY: { label: "Out for Delivery", icon: "truck", color: "#FF9500" },
  DELIVERED: { label: "Delivered", icon: "home", color: "#30D158" },
  TRY_ACTIVE: { label: "Try Session Active", icon: "clock", color: "#30D158" },
  RETURN_REVIEW: { label: "Return in Review", icon: "refresh-cw", color: "#8E8E93" },
  COMPLETED: { label: "Completed", icon: "check", color: "#30D158" },
  CANCELLED: { label: "Cancelled", icon: "x-circle", color: Colors.danger },
};

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const { data: order, isLoading } = useQuery({
    queryKey: ["order", id],
    queryFn: () => api.get<any>(`/orders/${id}`).then((d) => {
      if (d && "order" in d) return d.order as Order;
      return d as Order;
    }),
    enabled: !!id,
    refetchInterval: 30000,
  });

  const { data: trackingData } = useQuery({
    queryKey: ["tracking", id],
    queryFn: () => api.get<any>(`/orders/${id}/tracking`),
    enabled: !!id,
    refetchInterval: 30000,
  });

  const tracking: TrackingEvent[] = trackingData
    ? Array.isArray(trackingData)
      ? trackingData
      : trackingData.events ?? trackingData.tracking ?? []
    : [];

  const handleCancel = () => {
    Alert.alert("Cancel Order", "Are you sure you want to cancel?", [
      { text: "No", style: "cancel" },
      {
        text: "Yes, Cancel",
        style: "destructive",
        onPress: async () => {
          try {
            await api.patch(`/orders/${id}/cancel`);
            qc.invalidateQueries({ queryKey: ["order", id] });
            qc.invalidateQueries({ queryKey: ["orders"] });
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          } catch (e: any) {
            Alert.alert("Error", e.message ?? "Could not cancel order");
          }
        },
      },
    ]);
  };

  if (isLoading) {
    return (
      <View style={[styles.root, { paddingTop: topPad }]}>
        <View style={styles.header}>
          <Pressable style={styles.back} onPress={() => router.back()}>
            <Feather name="arrow-left" size={22} color={Colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>Order Details</Text>
        </View>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </View>
    );
  }

  if (!order) {
    return (
      <View style={[styles.root, { paddingTop: topPad }]}>
        <View style={styles.header}>
          <Pressable style={styles.back} onPress={() => router.back()}>
            <Feather name="arrow-left" size={22} color={Colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>Order Details</Text>
        </View>
        <View style={styles.center}>
          <Text style={styles.errorText}>Order not found</Text>
        </View>
      </View>
    );
  }

  const statusInfo = STATUS_INFO[order.status] ?? { label: order.status, icon: "circle", color: Colors.textSecondary };
  const currentStep = STATUS_STEPS.indexOf(order.status);
  const isCancellable = ["PLACED", "CONFIRMED"].includes(order.status);
  const isTryActive = order.status === "TRY_ACTIVE";
  const isDelivered = order.status === "DELIVERED";

  return (
    <View style={[styles.root, { paddingTop: topPad }]}>
      <View style={styles.header}>
        <Pressable style={styles.back} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>#{order.id.slice(-8).toUpperCase()}</Text>
          <Text style={styles.headerSub}>
            {new Date(order.createdAt).toLocaleDateString("en-IN", {
              day: "numeric", month: "long", year: "numeric",
            })}
          </Text>
        </View>
        {order.totalAmount != null && (
          <Text style={styles.totalAmt}>₹{order.totalAmount.toLocaleString("en-IN")}</Text>
        )}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: bottomPad + 40 }]}
      >
        {/* Try session banner */}
        {isTryActive && (
          <Pressable
            style={styles.tryBanner}
            onPress={() => router.push({ pathname: "/try-session/[orderId]", params: { orderId: order.id } })}
          >
            <View style={styles.tryPulse}>
              <Feather name="clock" size={18} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.tryBannerTitle}>Try Session Active</Text>
              <Text style={styles.tryBannerSub}>Tap to manage your try session timer</Text>
            </View>
            <Feather name="chevron-right" size={18} color="#fff" />
          </Pressable>
        )}

        {/* Status card */}
        <View style={styles.statusCard}>
          <View style={[styles.statusIcon, { backgroundColor: statusInfo.color + "18" }]}>
            <Feather name={statusInfo.icon as any} size={22} color={statusInfo.color} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.statusMeta}>Current Status</Text>
            <Text style={[styles.statusVal, { color: statusInfo.color }]}>{statusInfo.label}</Text>
          </View>
        </View>

        {/* Progress */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Order Progress</Text>
          {STATUS_STEPS.slice(0, 6).map((step, idx) => {
            const done = currentStep >= idx;
            const active = currentStep === idx;
            const info = STATUS_INFO[step];
            return (
              <View key={step} style={styles.stepRow}>
                <View style={styles.stepLeft}>
                  <View style={[styles.stepDot, done && styles.stepDotDone, active && styles.stepDotActive]}>
                    {done && <Feather name="check" size={10} color="#fff" />}
                  </View>
                  {idx < 5 && (
                    <View style={[styles.stepLine, done && idx < currentStep && styles.stepLineDone]} />
                  )}
                </View>
                <Text style={[
                  styles.stepLabel,
                  done && styles.stepLabelDone,
                  active && styles.stepLabelActive,
                ]}>
                  {info?.label ?? step}
                </Text>
              </View>
            );
          })}
        </View>

        {/* Live tracking */}
        {tracking.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Live Tracking</Text>
            {tracking.map((ev, idx) => (
              <View key={ev.id ?? idx} style={styles.trackRow}>
                <View style={styles.trackDotCol}>
                  <View style={[styles.trackDot, idx === 0 && styles.trackDotActive]} />
                  {idx < tracking.length - 1 && <View style={styles.trackLine} />}
                </View>
                <View style={styles.trackInfo}>
                  <Text style={styles.trackStatus}>{ev.status ?? ev.description}</Text>
                  {ev.location && <Text style={styles.trackLocation}>{ev.location}</Text>}
                  <Text style={styles.trackTime}>
                    {new Date(ev.timestamp).toLocaleString("en-IN", {
                      day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
                    })}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Items */}
        {(order.items ?? []).length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Items</Text>
            {(order.items ?? []).map((item) => (
              <View key={item.id} style={styles.itemRow}>
                <View style={styles.itemDot} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName} numberOfLines={1}>
                    {item.variant?.product?.name ?? "Item"}
                  </Text>
                  <Text style={styles.itemMeta}>
                    {[item.variant?.size, item.variant?.color].filter(Boolean).join(" · ")}
                    {" "}× {item.quantity}
                  </Text>
                </View>
                <Text style={styles.itemPrice}>
                  ₹{((item.variant?.price ?? 0) * item.quantity).toLocaleString("en-IN")}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Address */}
        {order.address && (
          <View style={styles.section}>
            <View style={styles.sectionRow}>
              <Feather name="map-pin" size={15} color={Colors.primary} />
              <Text style={styles.sectionTitle}>Delivery Address</Text>
            </View>
            <Text style={styles.addrLine}>{order.address.addressLine1}</Text>
            {order.address.addressLine2 ? <Text style={styles.addrLine}>{order.address.addressLine2}</Text> : null}
            <Text style={styles.addrLine}>
              {order.address.city}{order.address.state ? `, ${order.address.state}` : ""} — {order.address.pincode}
            </Text>
          </View>
        )}

        {/* Actions */}
        <View style={styles.actions}>
          {isCancellable && (
            <Pressable style={styles.cancelBtn} onPress={handleCancel}>
              <Feather name="x-circle" size={16} color={Colors.danger} />
              <Text style={styles.cancelText}>Cancel Order</Text>
            </Pressable>
          )}
          {isDelivered && (
            <Pressable
              style={styles.tryStartBtn}
              onPress={() =>
                router.push({ pathname: "/try-session/[orderId]", params: { orderId: order.id } })
              }
            >
              <Feather name="clock" size={16} color="#fff" />
              <Text style={styles.tryStartText}>Start Try Session</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  errorText: { fontSize: 16, fontFamily: "Inter_500Medium", color: Colors.textSecondary },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  back: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontFamily: "Inter_700Bold", color: Colors.text },
  headerSub: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  totalAmt: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.primary },
  scroll: { paddingHorizontal: 16, paddingTop: 16, gap: 14 },
  tryBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: Colors.success,
    borderRadius: 16,
    padding: 16,
  },
  tryPulse: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.25)",
    alignItems: "center", justifyContent: "center",
  },
  tryBannerTitle: { fontSize: 15, fontFamily: "Inter_700Bold", color: "#fff" },
  tryBannerSub: { fontSize: 12, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.85)" },
  statusCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statusIcon: { width: 50, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center" },
  statusMeta: { fontSize: 12, fontFamily: "Inter_500Medium", color: Colors.textSecondary },
  statusVal: { fontSize: 17, fontFamily: "Inter_700Bold", marginTop: 2 },
  section: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 12,
  },
  sectionRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitle: { fontSize: 15, fontFamily: "Inter_700Bold", color: Colors.text },
  stepRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  stepLeft: { alignItems: "center", width: 20 },
  stepDot: {
    width: 20, height: 20, borderRadius: 10,
    borderWidth: 2, borderColor: Colors.border,
    alignItems: "center", justifyContent: "center",
    backgroundColor: Colors.surface,
  },
  stepDotDone: { backgroundColor: Colors.success, borderColor: Colors.success },
  stepDotActive: { borderColor: Colors.primary, backgroundColor: Colors.primary },
  stepLine: { width: 2, height: 26, backgroundColor: Colors.border, marginVertical: 2 },
  stepLineDone: { backgroundColor: Colors.success },
  stepLabel: {
    flex: 1, fontSize: 14, fontFamily: "Inter_400Regular",
    color: Colors.textSecondary, paddingTop: 2, paddingBottom: 22,
  },
  stepLabelDone: { color: Colors.text, fontFamily: "Inter_500Medium" },
  stepLabelActive: { color: Colors.primary, fontFamily: "Inter_700Bold" },
  trackRow: { flexDirection: "row", gap: 12 },
  trackDotCol: { alignItems: "center", width: 16 },
  trackDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: Colors.border, marginTop: 4 },
  trackDotActive: { backgroundColor: Colors.primary },
  trackLine: { width: 2, flex: 1, backgroundColor: Colors.border, minHeight: 20, marginVertical: 4 },
  trackInfo: { flex: 1, paddingBottom: 16, gap: 2 },
  trackStatus: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: Colors.text },
  trackLocation: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  trackTime: { fontSize: 11, fontFamily: "Inter_400Regular", color: Colors.textTertiary },
  itemRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  itemDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: Colors.primary },
  itemName: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium", color: Colors.text },
  itemMeta: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  itemPrice: { fontSize: 14, fontFamily: "Inter_700Bold", color: Colors.primary },
  addrLine: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary, lineHeight: 20 },
  actions: { gap: 10 },
  cancelBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Colors.danger,
    backgroundColor: Colors.danger + "08",
  },
  cancelText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: Colors.danger },
  tryStartBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: Colors.success,
  },
  tryStartText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#fff" },
});
