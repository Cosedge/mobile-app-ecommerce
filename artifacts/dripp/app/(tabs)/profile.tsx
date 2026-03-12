import React, { useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

type MenuItem = {
  icon: string;
  label: string;
  sub?: string;
  onPress: () => void;
  danger?: boolean;
};

function MenuRow({ icon, label, sub, onPress, danger }: MenuItem) {
  return (
    <Pressable
      style={({ pressed }) => [styles.menuRow, { opacity: pressed ? 0.75 : 1 }]}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
    >
      <View style={[styles.menuIcon, danger && styles.menuIconDanger]}>
        <Feather name={icon as any} size={18} color={danger ? Colors.danger : Colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.menuLabel, danger && { color: Colors.danger }]}>{label}</Text>
        {sub && <Text style={styles.menuSub}>{sub}</Text>}
      </View>
      <Feather name="chevron-right" size={16} color={Colors.textTertiary} />
    </Pressable>
  );
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, isGuest, logout, refreshUser } = useAuth();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [editMode, setEditMode] = useState(false);
  const [name, setName] = useState(user?.name ?? "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.patch("/users/me", { name });
      await refreshUser();
      setEditMode(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e: any) {
      Alert.alert("Error", e.message ?? "Could not update profile");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          await logout();
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        },
      },
    ]);
  };

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <Text style={styles.title}>Profile</Text>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: bottomPad + 100 }]}
      >
        {/* Avatar + info */}
        <View style={styles.avatarCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {isGuest ? "G" : (user?.name ?? user?.phone ?? "U").charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            {isGuest ? (
              <>
                <Text style={styles.guestLabel}>Guest Mode</Text>
                <Text style={styles.guestSub}>Sign in to unlock full features</Text>
                <Pressable
                  style={styles.signInBtn}
                  onPress={() => router.push("/(auth)/login")}
                >
                  <Text style={styles.signInText}>Sign In / Register</Text>
                  <Feather name="arrow-right" size={14} color={Colors.primary} />
                </Pressable>
              </>
            ) : editMode ? (
              <View style={styles.editRow}>
                <TextInput
                  style={styles.nameInput}
                  value={name}
                  onChangeText={setName}
                  placeholder="Your name"
                  placeholderTextColor={Colors.textTertiary}
                  autoFocus
                />
                <Pressable
                  style={[styles.saveBtn, { opacity: saving ? 0.75 : 1 }]}
                  onPress={handleSave}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.saveBtnText}>Save</Text>
                  )}
                </Pressable>
                <Pressable style={styles.cancelEdit} onPress={() => {
                  setEditMode(false);
                  setName(user?.name ?? "");
                }}>
                  <Feather name="x" size={18} color={Colors.textSecondary} />
                </Pressable>
              </View>
            ) : (
              <>
                <Text style={styles.userName}>{user?.name || "No name set"}</Text>
                <Text style={styles.userPhone}>{user?.phone}</Text>
                <Pressable onPress={() => {
                  setEditMode(true);
                  setName(user?.name ?? "");
                }}>
                  <Text style={styles.editLink}>Edit name</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>

        {/* DRIPP Promise */}
        <View style={styles.promiseCard}>
          <View style={styles.promiseItem}>
            <Feather name="clock" size={20} color={Colors.success} />
            <Text style={styles.promiseNum}>60 min</Text>
            <Text style={styles.promiseLbl}>Try time</Text>
          </View>
          <View style={styles.promiseDivider} />
          <View style={styles.promiseItem}>
            <Feather name="truck" size={20} color={Colors.primary} />
            <Text style={styles.promiseNum}>30 min</Text>
            <Text style={styles.promiseLbl}>Delivery</Text>
          </View>
          <View style={styles.promiseDivider} />
          <View style={styles.promiseItem}>
            <Feather name="refresh-cw" size={20} color={Colors.primary} />
            <Text style={styles.promiseNum}>Free</Text>
            <Text style={styles.promiseLbl}>Returns</Text>
          </View>
        </View>

        {/* Account section */}
        {!isGuest && (
          <View style={styles.menuSection}>
            <Text style={styles.sectionLabel}>Account</Text>
            <MenuRow
              icon="map-pin"
              label="Saved Addresses"
              sub="Manage your delivery addresses"
              onPress={() => router.push("/addresses")}
            />
            <MenuRow
              icon="shopping-bag"
              label="My Orders"
              sub="Track orders & try sessions"
              onPress={() => router.push("/(tabs)/orders")}
            />
          </View>
        )}

        {/* Help */}
        <View style={styles.menuSection}>
          <Text style={styles.sectionLabel}>Support</Text>
          <MenuRow
            icon="help-circle"
            label="How DRIPP Works"
            sub="Try-before-you-buy explained"
            onPress={() => Alert.alert(
              "How DRIPP Works",
              "1. Browse & add items to your bag\n2. Checkout with Razorpay\n3. We deliver in 30 minutes\n4. You have 60 minutes to try everything\n5. Keep what you love, return the rest — free!\n\nNo upfront payment for kept items."
            )}
          />
          <MenuRow
            icon="refresh-cw"
            label="Returns Policy"
            sub="Free returns, no questions asked"
            onPress={() => Alert.alert(
              "Returns Policy",
              "You can return any item within your 60-minute try session window. Our team will pick up returns within 24 hours of your session ending. Refunds are processed within 3-5 business days."
            )}
          />
        </View>

        {/* Sign out */}
        {!isGuest && (
          <View style={styles.menuSection}>
            <MenuRow
              icon="log-out"
              label="Sign Out"
              onPress={handleLogout}
              danger
            />
          </View>
        )}

        <Text style={styles.version}>DRIPP v1.0.0 · Try Before You Buy</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  title: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  scroll: { paddingHorizontal: 16, gap: 16 },
  avatarCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 16,
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 24, fontFamily: "Inter_700Bold", color: "#fff" },
  guestLabel: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.text },
  guestSub: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  signInBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 8,
    backgroundColor: Colors.primary + "10",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: Colors.primary + "30",
  },
  signInText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: Colors.primary },
  editRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  nameInput: {
    flex: 1,
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: Colors.text,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: Colors.background,
  },
  saveBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    minWidth: 52,
    alignItems: "center",
  },
  saveBtnText: { color: "#fff", fontSize: 13, fontFamily: "Inter_600SemiBold" },
  cancelEdit: { padding: 4 },
  userName: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.text },
  userPhone: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  editLink: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: Colors.primary, marginTop: 4 },
  promiseCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  promiseItem: { flex: 1, alignItems: "center", gap: 5 },
  promiseDivider: { width: 1, height: 36, backgroundColor: Colors.border },
  promiseNum: { fontSize: 15, fontFamily: "Inter_700Bold", color: Colors.text },
  promiseLbl: { fontSize: 11, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  menuSection: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: "hidden",
    gap: 0,
  },
  sectionLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  menuIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: Colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  menuIconDanger: { backgroundColor: Colors.danger + "10" },
  menuLabel: { fontSize: 15, fontFamily: "Inter_500Medium", color: Colors.text },
  menuSub: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary, marginTop: 1 },
  version: {
    textAlign: "center",
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.textTertiary,
    paddingVertical: 8,
  },
});
