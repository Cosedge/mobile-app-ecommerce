import React, { useState, useRef } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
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

export default function LoginScreen() {
  const { sendOtp } = useAuth();
  const insets = useSafeAreaInsets();
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const isValid = phone.replace(/\s/g, "").length >= 10;

  const handleSend = async () => {
    const cleaned = phone.replace(/\D/g, "");
    if (cleaned.length < 10) {
      Alert.alert("Invalid Number", "Please enter a valid 10-digit mobile number");
      return;
    }
    setLoading(true);
    try {
      await sendOtp(cleaned);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.push({ pathname: "/(auth)/verify", params: { phone: cleaned } });
    } catch (e: any) {
      Alert.alert("Error", e.message ?? "Could not send OTP. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: topPad }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Back */}
      <Pressable style={styles.back} onPress={() => router.back()}>
        <Feather name="arrow-left" size={22} color={Colors.text} />
      </Pressable>

      <View style={styles.content}>
        {/* Brand */}
        <View style={styles.brandWrap}>
          <Text style={styles.logo}>DRIPP</Text>
          <Text style={styles.tagline}>Try before you buy</Text>
        </View>

        {/* Form */}
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Enter your mobile</Text>
          <Text style={styles.formSub}>
            We'll send a one-time code to verify your number.
          </Text>

          <View style={styles.phoneRow}>
            <View style={styles.countryCode}>
              <Text style={styles.flag}>🇮🇳</Text>
              <Text style={styles.countryNum}>+91</Text>
            </View>
            <TextInput
              ref={inputRef}
              style={styles.phoneInput}
              value={phone}
              onChangeText={(v) => setPhone(v.replace(/\D/g, "").slice(0, 10))}
              placeholder="9876543210"
              placeholderTextColor={Colors.textTertiary}
              keyboardType="phone-pad"
              returnKeyType="done"
              onSubmitEditing={handleSend}
              autoFocus
              maxLength={10}
            />
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.sendBtn,
              !isValid && styles.sendBtnDisabled,
              { opacity: pressed ? 0.85 : 1 },
            ]}
            onPress={handleSend}
            disabled={loading || !isValid}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Text style={styles.sendBtnText}>Send OTP</Text>
                <Feather name="arrow-right" size={17} color="#fff" />
              </>
            )}
          </Pressable>
        </View>

        {/* Features */}
        <View style={styles.features}>
          <View style={styles.featureItem}>
            <View style={styles.featureIcon}>
              <Feather name="clock" size={16} color={Colors.success} />
            </View>
            <Text style={styles.featureText}>60-min try window</Text>
          </View>
          <View style={styles.featureItem}>
            <View style={styles.featureIcon}>
              <Feather name="truck" size={16} color={Colors.primary} />
            </View>
            <Text style={styles.featureText}>30-min delivery</Text>
          </View>
          <View style={styles.featureItem}>
            <View style={styles.featureIcon}>
              <Feather name="refresh-cw" size={16} color={Colors.primary} />
            </View>
            <Text style={styles.featureText}>Free returns</Text>
          </View>
        </View>

        <Text style={styles.terms}>
          By continuing, you agree to our Terms of Service & Privacy Policy
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  back: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 12,
    marginTop: 4,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 24,
    gap: 24,
    justifyContent: "center",
    paddingBottom: 40,
  },
  brandWrap: { alignItems: "center", gap: 6 },
  logo: { fontSize: 36, fontFamily: "Inter_700Bold", letterSpacing: 6, color: Colors.primary },
  tagline: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  formCard: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 16,
  },
  formTitle: { fontSize: 22, fontFamily: "Inter_700Bold", color: Colors.text },
  formSub: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary, lineHeight: 20 },
  phoneRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: Colors.background,
  },
  countryCode: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRightWidth: 1,
    borderRightColor: Colors.border,
    backgroundColor: Colors.surfaceSecondary,
  },
  flag: { fontSize: 16 },
  countryNum: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: Colors.text },
  phoneInput: {
    flex: 1,
    fontSize: 18,
    fontFamily: "Inter_500Medium",
    color: Colors.text,
    paddingHorizontal: 16,
    paddingVertical: 14,
    letterSpacing: 1,
  },
  sendBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 16,
    borderRadius: 14,
  },
  sendBtnDisabled: { opacity: 0.5 },
  sendBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
  features: {
    flexDirection: "row",
    justifyContent: "space-around",
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  featureItem: { alignItems: "center", gap: 8 },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  featureText: { fontSize: 11, fontFamily: "Inter_500Medium", color: Colors.text, textAlign: "center" },
  terms: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.textTertiary,
    textAlign: "center",
    lineHeight: 16,
  },
});
