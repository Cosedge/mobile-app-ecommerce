import React, { useEffect, useState, useCallback } from "react";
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
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { api } from "@/lib/api";

type TryItem = {
  id: string;
  variantId: string;
  quantity: number;
  variant?: {
    size?: string;
    color?: string;
    price: number;
    product?: { name: string };
  };
};

type TrySession = {
  tryStartTime: string;
  tryEndTime: string;
  remainingTime: number;
  items: TryItem[];
  maxSelectableItems: number;
};

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

function getTimerColor(remaining: number, total: number) {
  const ratio = remaining / total;
  if (ratio > 0.5) return Colors.timerGreen;
  if (ratio > 0.25) return Colors.timerYellow;
  return Colors.timerRed;
}

export default function TrySessionScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const insets = useSafeAreaInsets();
  const [keptItems, setKeptItems] = useState<Set<string>>(new Set());
  const [remaining, setRemaining] = useState<number | null>(null);
  const [totalDuration] = useState(60 * 60); // 60 minutes
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["try-session", orderId],
    queryFn: () => api.get<TrySession>(`/try-session/${orderId}`),
  });

  useEffect(() => {
    if (data?.remainingTime !== undefined) {
      setRemaining(data.remainingTime);
    }
  }, [data?.remainingTime]);

  useEffect(() => {
    if (remaining === null || remaining <= 0) return;
    const interval = setInterval(() => {
      setRemaining((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [remaining]);

  const toggleKeep = useCallback((variantId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setKeptItems((prev) => {
      const next = new Set(prev);
      if (next.has(variantId)) {
        next.delete(variantId);
      } else {
        next.add(variantId);
      }
      return next;
    });
  }, []);

  const handleSubmit = async () => {
    Alert.alert(
      "Confirm Decision",
      `You're keeping ${keptItems.size} item(s). Everything else will be returned. This cannot be undone.`,
      [
        { text: "Review Again", style: "cancel" },
        {
          text: "Confirm",
          onPress: async () => {
            setSubmitting(true);
            try {
              const keptVariants = Array.from(keptItems).map((variantId) => ({
                variantId,
                quantity: 1,
              }));
              const res = await api.post<{
                keptAmount: number;
                refundAmount: number;
                returnedItems: TryItem[];
              }>("/returns", {
                orderId,
                keptVariants,
              });
              setSubmitted(true);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              Alert.alert(
                "Done!",
                `Items kept: ₹${res.keptAmount?.toLocaleString() ?? 0}\nRefund: ₹${res.refundAmount?.toLocaleString() ?? 0}`,
                [{ text: "OK", onPress: () => router.replace("/(tabs)/orders") }]
              );
            } catch (e: any) {
              Alert.alert("Error", e.message || "Failed to submit decision");
            } finally {
              setSubmitting(false);
            }
          },
        },
      ]
    );
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const session = data;
  const items = session?.items || [];
  const timerColor = remaining !== null ? getTimerColor(remaining, totalDuration) : Colors.timerGreen;

  if (isLoading) {
    return (
      <View style={[styles.container, { paddingTop: topPad }]}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </View>
    );
  }

  if (submitted) {
    return (
      <View style={[styles.container, styles.center, { paddingTop: topPad }]}>
        <Feather name="check-circle" size={64} color={Colors.success} />
        <Text style={styles.submittedTitle}>All done!</Text>
        <Text style={styles.submittedSub}>Return pickup will be scheduled shortly</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </Pressable>
        <Text style={styles.title}>Try Session</Text>
      </View>

      {/* Timer */}
      <View style={[styles.timerCard, { borderColor: timerColor + "40" }]}>
        <Text style={styles.timerLabel}>Time Remaining</Text>
        <Text style={[styles.timerValue, { color: timerColor }]}>
          {remaining !== null ? formatTime(remaining) : "--:--"}
        </Text>
        {remaining !== null && remaining < 600 && (
          <View style={styles.urgentBadge}>
            <Feather name="alert-circle" size={14} color={Colors.timerRed} />
            <Text style={styles.urgentText}>Less than 10 minutes left!</Text>
          </View>
        )}
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${((remaining ?? 0) / totalDuration) * 100}%`,
                backgroundColor: timerColor,
              },
            ]}
          />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: bottomPad + 120 }]}
      >
        {/* Instructions */}
        <View style={styles.instructionCard}>
          <Text style={styles.instructionTitle}>What would you like to keep?</Text>
          <Text style={styles.instructionText}>
            Select the items you want to keep. Everything else will be automatically returned when the session ends.
          </Text>
        </View>

        {/* Items */}
        {items.map((item) => {
          const isKept = keptItems.has(item.variantId);
          return (
            <Pressable
              key={item.id}
              style={[styles.itemCard, isKept && styles.itemCardKept]}
              onPress={() => toggleKeep(item.variantId)}
            >
              <View style={styles.itemInfo}>
                <Text style={styles.itemName} numberOfLines={1}>
                  {item.variant?.product?.name || "Item"}
                </Text>
                {item.variant?.size && (
                  <Text style={styles.itemMeta}>Size: {item.variant.size}</Text>
                )}
                {item.variant?.color && (
                  <Text style={styles.itemMeta}>Color: {item.variant.color}</Text>
                )}
                <Text style={styles.itemPrice}>
                  ₹{item.variant?.price?.toLocaleString() ?? "0"}
                </Text>
              </View>
              <View style={[styles.keepToggle, isKept && styles.keepToggleActive]}>
                {isKept ? (
                  <Feather name="heart" size={20} color="#fff" />
                ) : (
                  <Feather name="heart" size={20} color={Colors.textTertiary} />
                )}
              </View>
            </Pressable>
          );
        })}

        {items.length === 0 && (
          <View style={styles.emptyItems}>
            <Text style={styles.emptyText}>No items in this session</Text>
          </View>
        )}

        {/* Summary */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <Feather name="heart" size={16} color={Colors.success} />
            <Text style={styles.summaryText}>Keeping: {keptItems.size} items</Text>
          </View>
          <View style={styles.summaryRow}>
            <Feather name="refresh-cw" size={16} color={Colors.primary} />
            <Text style={styles.summaryText}>Returning: {items.length - keptItems.size} items</Text>
          </View>
        </View>
      </ScrollView>

      {/* Submit */}
      <View style={[styles.footer, { paddingBottom: bottomPad + 16 }]}>
        <Pressable
          style={({ pressed }) => [
            styles.submitBtn,
            { opacity: pressed || submitting ? 0.85 : 1 },
          ]}
          onPress={handleSubmit}
          disabled={submitting || remaining === 0}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Feather name="check" size={18} color="#fff" />
              <Text style={styles.submitBtnText}>
                Finalize — Keep {keptItems.size} Item{keptItems.size !== 1 ? "s" : ""}
              </Text>
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 22, fontFamily: "Inter_700Bold", color: Colors.text },
  timerCard: {
    marginHorizontal: 20,
    marginBottom: 16,
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
    gap: 8,
    borderWidth: 2,
    borderColor: Colors.timerGreen + "40",
  },
  timerLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  timerValue: {
    fontSize: 56,
    fontFamily: "Inter_700Bold",
    letterSpacing: -2,
  },
  urgentBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.timerRed + "18",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  urgentText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.timerRed,
  },
  progressBar: {
    width: "100%",
    height: 6,
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: 3,
    overflow: "hidden",
    marginTop: 4,
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
  },
  scroll: {
    paddingHorizontal: 20,
    gap: 12,
  },
  instructionCard: {
    backgroundColor: Colors.primary + "08",
    borderRadius: 12,
    padding: 16,
    gap: 6,
  },
  instructionTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  instructionText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    lineHeight: 22,
  },
  itemCard: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  itemCardKept: {
    borderColor: Colors.success,
    backgroundColor: Colors.success + "08",
  },
  itemInfo: { flex: 1, gap: 3 },
  itemName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  itemMeta: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
  },
  itemPrice: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: Colors.primary,
    marginTop: 4,
  },
  keepToggle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  keepToggleActive: {
    backgroundColor: Colors.success,
  },
  emptyItems: { padding: 40, alignItems: "center" },
  emptyText: { fontSize: 16, fontFamily: "Inter_500Medium", color: Colors.textSecondary },
  summaryCard: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 10,
  },
  summaryRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  summaryText: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: Colors.text,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  submitBtn: {
    backgroundColor: Colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 16,
    borderRadius: 14,
  },
  submitBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
  submittedTitle: { fontSize: 24, fontFamily: "Inter_700Bold", color: Colors.text },
  submittedSub: { fontSize: 15, fontFamily: "Inter_400Regular", color: Colors.textSecondary, textAlign: "center" },
});
