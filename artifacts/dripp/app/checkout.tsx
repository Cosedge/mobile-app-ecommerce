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
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { api } from "@/lib/api";
import { useCart } from "@/context/CartContext";

type Address = {
  id: string;
  label?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state?: string;
  pincode: string;
  isDefault?: boolean;
};

export default function CheckoutScreen() {
  const insets = useSafeAreaInsets();
  const { items, clearCart } = useCart();
  const qc = useQueryClient();
  const [selectedAddress, setSelectedAddress] = useState<string | null>(null);
  const [placingOrder, setPlacingOrder] = useState(false);
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const { data: addrData, isLoading: addrLoading } = useQuery({
    queryKey: ["addresses"],
    queryFn: () => api.get<any>("/addresses"),
  });

  const addresses: Address[] = addrData
    ? Array.isArray(addrData)
      ? addrData
      : addrData.addresses ?? []
    : [];

  useEffect(() => {
    if (addresses.length > 0 && !selectedAddress) {
      const def = addresses.find((a) => a.isDefault) ?? addresses[0];
      setSelectedAddress(def.id);
    }
  }, [addresses]);

  const subtotal = items.reduce((s, i) => s + (i.variant?.price ?? 0) * i.quantity, 0);
  const deliveryFee = 0;
  const total = subtotal + deliveryFee;

  const handlePlaceOrder = async () => {
    if (!selectedAddress) {
      Alert.alert("Select Address", "Please select a delivery address");
      return;
    }
    setPlacingOrder(true);
    try {
      // Step 1: Create checkout / order
      const orderRes = await api.post<any>("/checkout", {
        addressId: selectedAddress,
        items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      });

      const orderId: string = orderRes.orderId ?? orderRes.id ?? orderRes.order?.id;

      // Step 2: Create Razorpay payment order
      const paymentRes = await api.post<any>("/payments/razorpay/create", {
        orderId,
        amount: total,
      });

      const razorpayOrderId = paymentRes.razorpayOrderId ?? paymentRes.id;

      // Step 3: On real device, open Razorpay SDK here.
      // For now, simulate success by verifying with the server.
      Alert.alert(
        "Proceed to Payment",
        `Order Total: ₹${total.toLocaleString("en-IN")}\n\nOn your device, the Razorpay payment sheet will open automatically.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Simulate Payment",
            onPress: async () => {
              try {
                await api.post("/payments/razorpay/verify", {
                  orderId,
                  razorpayOrderId,
                  razorpayPaymentId: `pay_simulated_${Date.now()}`,
                  razorpaySignature: "simulated_signature",
                });
                await clearCart();
                qc.invalidateQueries({ queryKey: ["orders"] });
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                router.replace({ pathname: "/order/[id]", params: { id: orderId } });
              } catch (e: any) {
                Alert.alert("Payment Error", e.message ?? "Payment verification failed");
              }
            },
          },
        ]
      );
    } catch (e: any) {
      Alert.alert("Checkout Error", e.message ?? "Could not place order. Please try again.");
    } finally {
      setPlacingOrder(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable style={styles.back} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </Pressable>
        <Text style={styles.title}>Checkout</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: bottomPad + 120 }]}>

        {/* Delivery address */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Feather name="map-pin" size={16} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Delivery Address</Text>
            <Pressable
              style={styles.addLink}
              onPress={() => router.push("/addresses")}
            >
              <Text style={styles.addLinkText}>+ Add New</Text>
            </Pressable>
          </View>

          {addrLoading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator color={Colors.primary} />
            </View>
          ) : addresses.length === 0 ? (
            <Pressable style={styles.addAddrCard} onPress={() => router.push("/addresses")}>
              <Feather name="plus-circle" size={22} color={Colors.primary} />
              <Text style={styles.addAddrText}>Add a delivery address</Text>
            </Pressable>
          ) : (
            <View style={styles.addrList}>
              {addresses.map((a) => (
                <Pressable
                  key={a.id}
                  style={[styles.addrCard, selectedAddress === a.id && styles.addrCardActive]}
                  onPress={() => {
                    setSelectedAddress(a.id);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                >
                  <View style={[
                    styles.addrRadio,
                    selectedAddress === a.id && styles.addrRadioActive,
                  ]}>
                    {selectedAddress === a.id && <View style={styles.addrRadioDot} />}
                  </View>
                  <View style={{ flex: 1 }}>
                    {a.label && <Text style={styles.addrLabel}>{a.label}</Text>}
                    <Text style={styles.addrLine}>{a.addressLine1}</Text>
                    {a.addressLine2 ? <Text style={styles.addrLine}>{a.addressLine2}</Text> : null}
                    <Text style={styles.addrLine}>
                      {a.city}{a.state ? `, ${a.state}` : ""} — {a.pincode}
                    </Text>
                  </View>
                  {a.isDefault && (
                    <View style={styles.defaultBadge}>
                      <Text style={styles.defaultBadgeText}>Default</Text>
                    </View>
                  )}
                </Pressable>
              ))}
            </View>
          )}
        </View>

        {/* Order items */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Feather name="package" size={16} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Order Items ({items.length})</Text>
          </View>
          <View style={styles.itemsList}>
            {items.map((item) => (
              <View key={item.id} style={styles.itemRow}>
                <View style={styles.itemDot} />
                <Text style={styles.itemName} numberOfLines={1}>
                  {item.variant?.product?.name ?? "Item"}
                  {item.variant?.size ? ` · ${item.variant.size}` : ""}
                  {item.variant?.color ? ` · ${item.variant.color}` : ""}
                </Text>
                <Text style={styles.itemQty}>×{item.quantity}</Text>
                <Text style={styles.itemPrice}>
                  ₹{((item.variant?.price ?? 0) * item.quantity).toLocaleString("en-IN")}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Price breakdown */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Feather name="tag" size={16} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Price Details</Text>
          </View>
          <View style={styles.priceBreakdown}>
            <View style={styles.priceRow}>
              <Text style={styles.priceLabel}>Subtotal</Text>
              <Text style={styles.priceVal}>₹{subtotal.toLocaleString("en-IN")}</Text>
            </View>
            <View style={styles.priceRow}>
              <Text style={styles.priceLabel}>Delivery</Text>
              <Text style={[styles.priceVal, { color: Colors.success }]}>FREE</Text>
            </View>
            <View style={[styles.priceRow, styles.priceTotalRow]}>
              <Text style={styles.priceTotalLabel}>Total</Text>
              <Text style={styles.priceTotalVal}>₹{total.toLocaleString("en-IN")}</Text>
            </View>
          </View>
        </View>

        {/* DRIPP promise */}
        <View style={styles.promiseCard}>
          <Feather name="clock" size={20} color={Colors.success} />
          <View style={{ flex: 1 }}>
            <Text style={styles.promiseTitle}>60-Minute Try Session</Text>
            <Text style={styles.promiseSub}>
              After delivery, you get 60 minutes to try every item. Keep what you love, return the rest — free of charge.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* CTA */}
      <View style={[styles.footer, { paddingBottom: bottomPad + 12 }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.footerLabel}>Total payable</Text>
          <Text style={styles.footerTotal}>₹{total.toLocaleString("en-IN")}</Text>
        </View>
        <Pressable
          style={({ pressed }) => [
            styles.payBtn,
            { opacity: pressed || placingOrder ? 0.85 : 1 },
          ]}
          onPress={handlePlaceOrder}
          disabled={placingOrder || items.length === 0}
        >
          {placingOrder ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Text style={styles.payBtnText}>Pay with Razorpay</Text>
              <Feather name="arrow-right" size={17} color="#fff" />
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
  },
  back: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 22, fontFamily: "Inter_700Bold", color: Colors.text },
  scroll: { paddingHorizontal: 16, gap: 16 },
  section: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    gap: 14,
  },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitle: { flex: 1, fontSize: 15, fontFamily: "Inter_700Bold", color: Colors.text },
  addLink: {},
  addLinkText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: Colors.primary },
  loadingBox: { alignItems: "center", paddingVertical: 16 },
  addAddrCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: Colors.primary,
  },
  addAddrText: { fontSize: 14, fontFamily: "Inter_500Medium", color: Colors.primary },
  addrList: { gap: 10 },
  addrCard: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  addrCardActive: { borderColor: Colors.primary, backgroundColor: Colors.primary + "06" },
  addrRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  addrRadioActive: { borderColor: Colors.primary },
  addrRadioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.primary,
  },
  addrLabel: { fontSize: 13, fontFamily: "Inter_700Bold", color: Colors.text, marginBottom: 3 },
  addrLine: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.textSecondary, lineHeight: 19 },
  defaultBadge: {
    backgroundColor: Colors.success + "18",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: "flex-start",
  },
  defaultBadgeText: { fontSize: 10, fontFamily: "Inter_600SemiBold", color: Colors.success },
  itemsList: { gap: 10 },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  itemDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.border },
  itemName: { flex: 1, fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.text },
  itemQty: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.textSecondary },
  itemPrice: { fontSize: 13, fontFamily: "Inter_700Bold", color: Colors.primary },
  priceBreakdown: { gap: 10 },
  priceRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  priceLabel: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  priceVal: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.text },
  priceTotalRow: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 10,
    marginTop: 2,
  },
  priceTotalLabel: { fontSize: 16, fontFamily: "Inter_700Bold", color: Colors.text },
  priceTotalVal: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.primary },
  promiseCard: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
    backgroundColor: Colors.success + "12",
    borderRadius: 14,
    padding: 16,
  },
  promiseTitle: { fontSize: 14, fontFamily: "Inter_700Bold", color: Colors.text, marginBottom: 4 },
  promiseSub: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 14,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  footerLabel: { fontSize: 12, fontFamily: "Inter_500Medium", color: Colors.textSecondary },
  footerTotal: { fontSize: 22, fontFamily: "Inter_700Bold", color: Colors.primary },
  payBtn: {
    flex: 1,
    backgroundColor: Colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
    borderRadius: 14,
  },
  payBtnText: { color: "#fff", fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
