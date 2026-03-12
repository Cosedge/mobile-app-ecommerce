import React, { useState, useEffect } from "react";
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
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { api } from "@/lib/api";
import { useCart } from "@/context/CartContext";

type Address = {
  id: string;
  label: string;
  addressLine1: string;
  city: string;
  pincode: string;
};

export default function CheckoutScreen() {
  const insets = useSafeAreaInsets();
  const { items, clearCart } = useCart();
  const [selectedAddress, setSelectedAddress] = useState<string | null>(null);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [paymentStep, setPaymentStep] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);

  const { data: addressData, isLoading: addressLoading } = useQuery({
    queryKey: ["addresses"],
    queryFn: () => api.get<{ addresses: Address[] }>("/addresses"),
  });

  const addresses = addressData?.addresses || [];

  useEffect(() => {
    if (addresses.length > 0 && !selectedAddress) {
      setSelectedAddress(addresses[0].id);
    }
  }, [addresses]);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const total = items.reduce((sum, item) => {
    return sum + (item.variant?.price || 0) * item.quantity;
  }, 0);

  const handlePlaceOrder = async () => {
    if (!selectedAddress) {
      Alert.alert("Select Address", "Please select a delivery address");
      return;
    }
    setPlacingOrder(true);
    try {
      const checkoutRes = await api.post<{ orderId: string; amount: number; deliveryETA: string }>(
        "/checkout",
        { addressId: selectedAddress }
      );
      setOrderId(checkoutRes.orderId);

      // Create Razorpay order
      const paymentRes = await api.post<{ razorpayOrderId: string; paymentLink?: string }>(
        "/payments/razorpay/create",
        { orderId: checkoutRes.orderId }
      );

      // In MVP, simulate payment success
      await api.post("/payments/razorpay/verify", {
        orderId: checkoutRes.orderId,
        razorpayOrderId: paymentRes.razorpayOrderId,
        paymentStatus: "SUCCESS",
      });

      await clearCart();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      router.replace({
        pathname: "/order/[id]",
        params: { id: checkoutRes.orderId },
      });
    } catch (e: any) {
      Alert.alert("Order Failed", e.message || "Something went wrong. Please try again.");
    } finally {
      setPlacingOrder(false);
    }
  };

  if (items.length === 0) {
    return (
      <View style={[styles.container, { paddingTop: topPad }]}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </Pressable>
        <View style={styles.center}>
          <Text style={styles.emptyText}>Your cart is empty</Text>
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
        <Text style={styles.title}>Checkout</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPad + 120 }]}
      >
        {/* Delivery Address */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Delivery Address</Text>
            <Pressable onPress={() => router.push("/addresses")}>
              <Text style={styles.addLink}>+ Add New</Text>
            </Pressable>
          </View>

          {addressLoading ? (
            <ActivityIndicator size="small" color={Colors.primary} style={{ padding: 16 }} />
          ) : addresses.length === 0 ? (
            <Pressable
              style={styles.addAddressCard}
              onPress={() => router.push("/addresses")}
            >
              <Feather name="plus-circle" size={20} color={Colors.primary} />
              <Text style={styles.addAddressText}>Add a delivery address</Text>
            </Pressable>
          ) : (
            addresses.map((addr) => (
              <Pressable
                key={addr.id}
                style={[
                  styles.addressCard,
                  selectedAddress === addr.id && styles.addressCardSelected,
                ]}
                onPress={() => setSelectedAddress(addr.id)}
              >
                <View style={styles.addressRadio}>
                  <View
                    style={[
                      styles.radioOuter,
                      selectedAddress === addr.id && styles.radioOuterSelected,
                    ]}
                  >
                    {selectedAddress === addr.id && <View style={styles.radioInner} />}
                  </View>
                </View>
                <View style={styles.addressContent}>
                  <Text style={styles.addressLabel}>{addr.label}</Text>
                  <Text style={styles.addressText}>{addr.addressLine1}</Text>
                  <Text style={styles.addressText}>
                    {addr.city}, {addr.pincode}
                  </Text>
                </View>
              </Pressable>
            ))
          )}
        </View>

        {/* Order Summary */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Order Summary</Text>
          <View style={styles.summaryCard}>
            {items.map((item) => (
              <View key={item.id} style={styles.summaryRow}>
                <Text style={styles.summaryItemName} numberOfLines={1}>
                  {item.variant?.product?.name || "Item"}{" "}
                  {item.variant?.size ? `(${item.variant.size})` : ""}
                  {" "}× {item.quantity}
                </Text>
                <Text style={styles.summaryItemPrice}>
                  ₹{((item.variant?.price || 0) * item.quantity).toLocaleString()}
                </Text>
              </View>
            ))}
            <View style={styles.summaryDivider} />
            <View style={styles.summaryRow}>
              <Text style={styles.summaryTotal}>Total</Text>
              <Text style={styles.summaryTotalAmount}>₹{total.toLocaleString()}</Text>
            </View>
          </View>
        </View>

        {/* Delivery Info */}
        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Feather name="truck" size={16} color={Colors.primary} />
            <Text style={styles.infoText}>Delivery in ~30 minutes</Text>
          </View>
          <View style={styles.infoRow}>
            <Feather name="clock" size={16} color={Colors.success} />
            <Text style={styles.infoText}>60-min try session after delivery</Text>
          </View>
          <View style={styles.infoRow}>
            <Feather name="refresh-cw" size={16} color={Colors.primary} />
            <Text style={styles.infoText}>Return what you don't love — free</Text>
          </View>
        </View>
      </ScrollView>

      {/* Place Order */}
      <View style={[styles.footer, { paddingBottom: bottomPad + 16 }]}>
        <View style={styles.footerTotal}>
          <Text style={styles.footerTotalLabel}>Pay</Text>
          <Text style={styles.footerTotalAmount}>₹{total.toLocaleString()}</Text>
        </View>
        <Pressable
          style={({ pressed }) => [
            styles.placeOrderBtn,
            { opacity: pressed || placingOrder ? 0.85 : 1 },
          ]}
          onPress={handlePlaceOrder}
          disabled={placingOrder}
        >
          {placingOrder ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Feather name="credit-card" size={18} color="#fff" />
              <Text style={styles.placeOrderText}>Pay with Razorpay</Text>
            </>
          )}
        </Pressable>
      </View>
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
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  scrollContent: {
    paddingHorizontal: 20,
    gap: 20,
  },
  section: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  addLink: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.primary,
  },
  addAddressCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.primary,
    borderStyle: "dashed",
  },
  addAddressText: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: Colors.primary,
  },
  addressCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  addressCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary + "06",
  },
  addressRadio: {
    paddingTop: 2,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  radioOuterSelected: {
    borderColor: Colors.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.primary,
  },
  addressContent: {
    flex: 1,
    gap: 2,
  },
  addressLabel: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  addressText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  summaryCard: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 10,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  summaryItemName: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginRight: 8,
  },
  summaryItemPrice: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: Colors.border,
  },
  summaryTotal: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  summaryTotalAmount: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: Colors.primary,
  },
  infoCard: {
    backgroundColor: Colors.primary + "08",
    borderRadius: 12,
    padding: 16,
    gap: 10,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  infoText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.text,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: 12,
  },
  footerTotal: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  footerTotalLabel: {
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
  footerTotalAmount: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.primary,
  },
  placeOrderBtn: {
    backgroundColor: Colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 16,
    borderRadius: 14,
  },
  placeOrderText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    fontSize: 18,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
});
