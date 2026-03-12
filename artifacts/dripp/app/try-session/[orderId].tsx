import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  Alert,
  Animated,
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

const SESSION_MINUTES = 60;
const SESSION_SECONDS = SESSION_MINUTES * 60;

type TryItem = {
  id: string;
  variantId?: string;
  variant?: {
    size?: string;
    color?: string;
    price?: number;
    product?: { name: string };
  };
  decision?: "KEEP" | "RETURN" | null;
};

type TrySession = {
  id: string;
  orderId: string;
  status: "ACTIVE" | "ENDED" | "EXPIRED";
  startedAt: string;
  expiresAt: string;
  items: TryItem[];
};

export default function TrySessionScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [timeLeft, setTimeLeft] = useState(SESSION_SECONDS);
  const [sessionStarted, setSessionStarted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [decisions, setDecisions] = useState<Record<string, "KEEP" | "RETURN">>({});
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const { data: session, isLoading, refetch } = useQuery({
    queryKey: ["try-session", orderId],
    queryFn: () => api.get<any>(`/try-session/${orderId}`).then((d) => {
      if (!d) return null;
      if ("session" in d) return d.session as TrySession;
      return d as TrySession;
    }),
    enabled: !!orderId,
    refetchInterval: 30000,
  });

  // Compute time left from server expiresAt if available
  useEffect(() => {
    if (session?.expiresAt) {
      const expire = new Date(session.expiresAt).getTime();
      const now = Date.now();
      const remaining = Math.max(0, Math.floor((expire - now) / 1000));
      setTimeLeft(remaining);
      if (session.status === "ACTIVE") setSessionStarted(true);
    }
    // Pre-fill decisions
    if (session?.items) {
      const preDecisions: Record<string, "KEEP" | "RETURN"> = {};
      session.items.forEach((it: TryItem) => {
        if (it.decision) preDecisions[it.id] = it.decision;
      });
      setDecisions((prev) => ({ ...preDecisions, ...prev }));
    }
  }, [session]);

  // Countdown timer
  useEffect(() => {
    if (!sessionStarted || timeLeft <= 0) return;
    const interval = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(interval);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          Alert.alert(
            "Time's Up!",
            "Your 60-minute try session has ended. Please finalise your decisions.",
            [{ text: "OK" }]
          );
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [sessionStarted]);

  // Pulse animation when time running low
  useEffect(() => {
    if (timeLeft > 0 && timeLeft <= 300) {
      const anim = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.04, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ])
      );
      anim.start();
      return () => anim.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [timeLeft]);

  const handleStartSession = async () => {
    try {
      await api.post(`/try-session/start`, { orderId });
      const expire = new Date(Date.now() + SESSION_SECONDS * 1000).toISOString();
      setTimeLeft(SESSION_SECONDS);
      setSessionStarted(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      refetch();
    } catch (e: any) {
      // If already started, still begin the timer
      setSessionStarted(true);
      Alert.alert("Session Active", "Your try session timer has started!");
    }
  };

  const toggleDecision = (itemId: string, decision: "KEEP" | "RETURN") => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setDecisions((prev) =>
      prev[itemId] === decision ? { ...prev, [itemId]: undefined as any } : { ...prev, [itemId]: decision }
    );
  };

  const handleFinalise = async () => {
    const items = session?.items ?? [];
    const undecided = items.filter((it) => !decisions[it.id]);
    if (undecided.length > 0) {
      Alert.alert(
        "Undecided Items",
        `You have ${undecided.length} item(s) without a decision. Undecided items will be marked for return.`,
        [
          { text: "Review Again", style: "cancel" },
          { text: "Continue", onPress: () => submitDecisions(true) },
        ]
      );
      return;
    }
    await submitDecisions(false);
  };

  const submitDecisions = async (markUndecidedAsReturn: boolean) => {
    setSubmitting(true);
    try {
      const items = session?.items ?? [];
      const payload = items.map((it) => ({
        itemId: it.id,
        decision: decisions[it.id] ?? (markUndecidedAsReturn ? "RETURN" : "KEEP"),
      }));

      // End try session
      await api.post(`/try-session/end`, { orderId, items: payload });

      const returns = payload.filter((p) => p.decision === "RETURN");
      if (returns.length > 0) {
        await api.post("/returns", {
          orderId,
          items: returns.map((r) => ({ itemId: r.itemId })),
        });
      }

      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["order", orderId] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      const kept = payload.filter((p) => p.decision === "KEEP").length;
      Alert.alert(
        "All Done! 🎉",
        `You're keeping ${kept} item${kept !== 1 ? "s" : ""}${returns.length > 0 ? ` and returning ${returns.length}` : ""}. We'll process your return pickup shortly.`,
        [{ text: "View Orders", onPress: () => router.replace("/(tabs)/orders") }]
      );
    } catch (e: any) {
      Alert.alert("Error", e.message ?? "Could not finalise session");
    } finally {
      setSubmitting(false);
    }
  };

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const progress = timeLeft / SESSION_SECONDS;
  const timerColor =
    progress > 0.4 ? Colors.success : progress > 0.15 ? Colors.warning : Colors.danger;

  const items: TryItem[] = session?.items ?? [];
  const keptCount = Object.values(decisions).filter((d) => d === "KEEP").length;
  const returnCount = Object.values(decisions).filter((d) => d === "RETURN").length;

  if (isLoading) {
    return (
      <View style={[styles.root, { paddingTop: topPad }]}>
        <View style={styles.header}>
          <Pressable style={styles.back} onPress={() => router.back()}>
            <Feather name="arrow-left" size={22} color={Colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>Try Session</Text>
        </View>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable style={styles.back} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Try Session</Text>
        <Text style={styles.orderRef}>#{(orderId ?? "").slice(-6).toUpperCase()}</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: bottomPad + 100 }]}
      >
        {/* Timer card */}
        <Animated.View style={[styles.timerCard, { transform: [{ scale: pulseAnim }] }]}>
          {!sessionStarted ? (
            <View style={styles.startWrap}>
              <View style={styles.startIcon}>
                <Feather name="clock" size={36} color={Colors.primary} />
              </View>
              <Text style={styles.startTitle}>Ready to try on?</Text>
              <Text style={styles.startSub}>
                You have 60 minutes to try every item. Keep what you love, return the rest — free.
              </Text>
              <Pressable style={styles.startBtn} onPress={handleStartSession}>
                <Feather name="play" size={18} color="#fff" />
                <Text style={styles.startBtnText}>Start 60-Min Timer</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Text style={styles.timerLabel}>Time Remaining</Text>
              <Text style={[styles.timerDisplay, { color: timerColor }]}>
                {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
              </Text>
              {/* Progress bar */}
              <View style={styles.progressBg}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${progress * 100}%` as any, backgroundColor: timerColor },
                  ]}
                />
              </View>
              <Text style={styles.timerSub}>
                {timeLeft === 0
                  ? "Session expired — please finalise"
                  : progress < 0.4
                  ? "⚡ Less than 25 mins left!"
                  : "Try everything and decide below"}
              </Text>
            </>
          )}
        </Animated.View>

        {/* Decision summary */}
        {sessionStarted && items.length > 0 && (
          <View style={styles.summaryRow}>
            <View style={[styles.summaryCard, { backgroundColor: Colors.success + "14" }]}>
              <Feather name="heart" size={18} color={Colors.success} />
              <Text style={[styles.summaryCount, { color: Colors.success }]}>{keptCount}</Text>
              <Text style={styles.summaryLabel}>Keeping</Text>
            </View>
            <View style={[styles.summaryCard, { backgroundColor: Colors.danger + "10" }]}>
              <Feather name="refresh-cw" size={18} color={Colors.danger} />
              <Text style={[styles.summaryCount, { color: Colors.danger }]}>{returnCount}</Text>
              <Text style={styles.summaryLabel}>Returning</Text>
            </View>
            <View style={[styles.summaryCard, { backgroundColor: Colors.warning + "14" }]}>
              <Feather name="help-circle" size={18} color={Colors.warning} />
              <Text style={[styles.summaryCount, { color: Colors.warning }]}>
                {items.length - keptCount - returnCount}
              </Text>
              <Text style={styles.summaryLabel}>Undecided</Text>
            </View>
          </View>
        )}

        {/* Items decisions */}
        {sessionStarted && items.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Make your decisions</Text>
            {items.map((item) => {
              const kept = decisions[item.id] === "KEEP";
              const returned = decisions[item.id] === "RETURN";
              return (
                <View key={item.id} style={styles.itemCard}>
                  <View style={styles.itemInfo}>
                    <Text style={styles.itemName} numberOfLines={1}>
                      {item.variant?.product?.name ?? "Item"}
                    </Text>
                    <Text style={styles.itemMeta}>
                      {[item.variant?.size, item.variant?.color].filter(Boolean).join(" · ")}
                    </Text>
                    {item.variant?.price != null && (
                      <Text style={styles.itemPrice}>₹{item.variant.price.toLocaleString("en-IN")}</Text>
                    )}
                  </View>
                  <View style={styles.itemBtns}>
                    <Pressable
                      style={[styles.keepBtn, kept && styles.keepBtnActive]}
                      onPress={() => toggleDecision(item.id, "KEEP")}
                    >
                      <Feather name="heart" size={14} color={kept ? "#fff" : Colors.success} />
                      <Text style={[styles.keepBtnText, kept && { color: "#fff" }]}>Keep</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.returnBtn, returned && styles.returnBtnActive]}
                      onPress={() => toggleDecision(item.id, "RETURN")}
                    >
                      <Feather name="refresh-cw" size={14} color={returned ? "#fff" : Colors.danger} />
                      <Text style={[styles.returnBtnText, returned && { color: "#fff" }]}>Return</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Info card if no items */}
        {sessionStarted && items.length === 0 && (
          <View style={styles.section}>
            <View style={styles.noItems}>
              <Feather name="package" size={32} color={Colors.textTertiary} />
              <Text style={styles.noItemsText}>Loading your items…</Text>
            </View>
          </View>
        )}

        {/* DRIPP promise */}
        <View style={styles.promiseCard}>
          <Feather name="shield" size={18} color={Colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.promiseTitle}>100% Free Returns</Text>
            <Text style={styles.promiseSub}>
              No questions asked. Our team will pick up returns within 24 hours.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Finalise CTA */}
      {sessionStarted && (
        <View style={[styles.footer, { paddingBottom: bottomPad + 12 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.footerInfo}>
              {keptCount + returnCount}/{items.length} items decided
            </Text>
          </View>
          <Pressable
            style={({ pressed }) => [
              styles.finaliseBtn,
              { opacity: pressed || submitting ? 0.85 : 1 },
            ]}
            onPress={handleFinalise}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Feather name="check-circle" size={17} color="#fff" />
                <Text style={styles.finaliseBtnText}>Finalise Session</Text>
              </>
            )}
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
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
  headerTitle: { flex: 1, fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.text },
  orderRef: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.textSecondary },
  scroll: { paddingHorizontal: 16, paddingTop: 16, gap: 14 },
  timerCard: {
    backgroundColor: Colors.surface,
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 12,
  },
  startWrap: { alignItems: "center", gap: 14, paddingVertical: 8 },
  startIcon: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: Colors.background,
    alignItems: "center", justifyContent: "center",
  },
  startTitle: { fontSize: 22, fontFamily: "Inter_700Bold", color: Colors.text },
  startSub: {
    fontSize: 14, fontFamily: "Inter_400Regular",
    color: Colors.textSecondary, textAlign: "center", lineHeight: 20,
  },
  startBtn: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.primary,
    paddingHorizontal: 32,
    paddingVertical: 15,
    borderRadius: 16,
  },
  startBtnText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: "#fff" },
  timerLabel: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.textSecondary, letterSpacing: 0.5 },
  timerDisplay: { fontSize: 72, fontFamily: "Inter_700Bold", letterSpacing: -2 },
  progressBg: {
    width: "100%",
    height: 6,
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: { height: 6, borderRadius: 3 },
  timerSub: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.textSecondary, textAlign: "center" },
  summaryRow: { flexDirection: "row", gap: 10 },
  summaryCard: {
    flex: 1, borderRadius: 14, alignItems: "center",
    justifyContent: "center", paddingVertical: 16, gap: 4,
  },
  summaryCount: { fontSize: 26, fontFamily: "Inter_700Bold" },
  summaryLabel: { fontSize: 12, fontFamily: "Inter_500Medium", color: Colors.textSecondary },
  section: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 12,
  },
  sectionTitle: { fontSize: 15, fontFamily: "Inter_700Bold", color: Colors.text },
  itemCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  itemInfo: { flex: 1, gap: 3 },
  itemName: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.text },
  itemMeta: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  itemPrice: { fontSize: 13, fontFamily: "Inter_700Bold", color: Colors.primary },
  itemBtns: { flexDirection: "row", gap: 8 },
  keepBtn: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10,
    borderWidth: 1.5, borderColor: Colors.success,
    backgroundColor: Colors.surface,
  },
  keepBtnActive: { backgroundColor: Colors.success },
  keepBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: Colors.success },
  returnBtn: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10,
    borderWidth: 1.5, borderColor: Colors.danger,
    backgroundColor: Colors.surface,
  },
  returnBtnActive: { backgroundColor: Colors.danger },
  returnBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: Colors.danger },
  noItems: { alignItems: "center", paddingVertical: 24, gap: 10 },
  noItemsText: { fontSize: 15, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  promiseCard: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
    backgroundColor: Colors.primary + "08",
    borderRadius: 14,
    padding: 16,
  },
  promiseTitle: { fontSize: 14, fontFamily: "Inter_700Bold", color: Colors.text, marginBottom: 4 },
  promiseSub: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary, lineHeight: 18 },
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
  footerInfo: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.textSecondary },
  finaliseBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 15,
    borderRadius: 14,
  },
  finaliseBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#fff" },
});
