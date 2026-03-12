import React, { useRef, useState, useEffect } from "react";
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
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";

const OTP_LENGTH = 6;

export default function VerifyScreen() {
  const { phone } = useLocalSearchParams<{ phone: string }>();
  const { sendOtp, verifyOtp } = useAuth();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [loading, setLoading] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(30);
  const inputRefs = useRef<(TextInput | null)[]>([]);
  const otpString = otp.join("");

  useEffect(() => {
    if (resendCountdown > 0) {
      const t = setTimeout(() => setResendCountdown((c) => c - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [resendCountdown]);

  const handleChange = (text: string, index: number) => {
    const digit = text.replace(/\D/g, "").slice(-1);
    const next = [...otp];
    next[index] = digit;
    setOtp(next);
    if (digit && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
    if (next.join("").length === OTP_LENGTH) {
      handleVerify(next.join(""));
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === "Backspace" && !otp[index] && index > 0) {
      const next = [...otp];
      next[index - 1] = "";
      setOtp(next);
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerify = async (code?: string) => {
    const pin = code ?? otpString;
    if (pin.length < OTP_LENGTH) return;
    setLoading(true);
    try {
      await verifyOtp(phone ?? "", pin);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/(tabs)/");
    } catch (e: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Invalid OTP", e.message ?? "The code you entered is incorrect. Please try again.");
      setOtp(Array(OTP_LENGTH).fill(""));
      setTimeout(() => inputRefs.current[0]?.focus(), 100);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    try {
      await sendOtp(phone ?? "");
      setResendCountdown(30);
      setOtp(Array(OTP_LENGTH).fill(""));
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      Alert.alert("OTP Sent", "A new OTP has been sent to your number");
    } catch (e: any) {
      Alert.alert("Error", e.message ?? "Could not resend OTP");
    }
  };

  const maskedPhone = phone
    ? `+91 ${phone.slice(0, 2)}****${phone.slice(-4)}`
    : "";

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: topPad }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Pressable style={styles.back} onPress={() => router.back()}>
        <Feather name="arrow-left" size={22} color={Colors.text} />
      </Pressable>

      <View style={styles.content}>
        <View style={styles.iconWrap}>
          <Feather name="message-circle" size={40} color={Colors.primary} />
        </View>

        <View style={styles.textGroup}>
          <Text style={styles.heading}>Verify OTP</Text>
          <Text style={styles.sub}>
            Enter the 6-digit code sent to{"\n"}
            <Text style={{ color: Colors.text, fontFamily: "Inter_600SemiBold" }}>{maskedPhone}</Text>
          </Text>
        </View>

        {/* OTP boxes */}
        <View style={styles.otpRow}>
          {otp.map((digit, i) => (
            <TextInput
              key={i}
              ref={(ref) => { inputRefs.current[i] = ref; }}
              style={[styles.otpBox, digit.length > 0 && styles.otpBoxFilled]}
              value={digit}
              onChangeText={(t) => handleChange(t, i)}
              onKeyPress={(e) => handleKeyPress(e, i)}
              keyboardType="number-pad"
              maxLength={1}
              textAlign="center"
              autoFocus={i === 0}
              selectTextOnFocus
            />
          ))}
        </View>

        {/* Verify button */}
        <Pressable
          style={({ pressed }) => [
            styles.verifyBtn,
            otpString.length < OTP_LENGTH && styles.verifyBtnDisabled,
            { opacity: pressed || loading ? 0.85 : 1 },
          ]}
          onPress={() => handleVerify()}
          disabled={loading || otpString.length < OTP_LENGTH}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.verifyBtnText}>Verify & Continue</Text>
          )}
        </Pressable>

        {/* Resend */}
        <View style={styles.resendRow}>
          <Text style={styles.resendLabel}>Didn't receive it?</Text>
          {resendCountdown > 0 ? (
            <Text style={styles.resendTimer}>Resend in {resendCountdown}s</Text>
          ) : (
            <Pressable onPress={handleResend}>
              <Text style={styles.resendLink}>Resend OTP</Text>
            </Pressable>
          )}
        </View>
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
    paddingHorizontal: 28,
    justifyContent: "center",
    gap: 24,
    paddingBottom: 60,
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
  },
  textGroup: { alignItems: "center", gap: 8 },
  heading: { fontSize: 26, fontFamily: "Inter_700Bold", color: Colors.text },
  sub: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    textAlign: "center",
    lineHeight: 22,
  },
  otpRow: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  otpBox: {
    flex: 1,
    height: 58,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Colors.border,
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    textAlign: "center",
  },
  otpBoxFilled: { borderColor: Colors.primary, backgroundColor: Colors.primary + "06" },
  verifyBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
  },
  verifyBtnDisabled: { opacity: 0.45 },
  verifyBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
  resendRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6 },
  resendLabel: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  resendTimer: { fontSize: 14, fontFamily: "Inter_500Medium", color: Colors.textSecondary },
  resendLink: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.primary },
});
