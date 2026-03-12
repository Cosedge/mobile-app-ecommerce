import React, { useState } from "react";
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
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
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { api } from "@/lib/api";

type Address = {
  id: string;
  label: string;
  addressLine1: string;
  city: string;
  pincode: string;
};

type AddressForm = {
  label: string;
  addressLine1: string;
  city: string;
  pincode: string;
};

const EMPTY_FORM: AddressForm = {
  label: "Home",
  addressLine1: "",
  city: "",
  pincode: "",
};

const LABELS = ["Home", "Work", "Other"];

function AddressModal({
  visible,
  onClose,
  editing,
}: {
  visible: boolean;
  onClose: () => void;
  editing?: Address;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState<AddressForm>(
    editing
      ? { label: editing.label, addressLine1: editing.addressLine1, city: editing.city, pincode: editing.pincode }
      : EMPTY_FORM
  );
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (editing) {
      setForm({ label: editing.label, addressLine1: editing.addressLine1, city: editing.city, pincode: editing.pincode });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [editing, visible]);

  const handleSave = async () => {
    if (!form.addressLine1.trim() || !form.city.trim() || !form.pincode.trim()) {
      Alert.alert("Missing Fields", "Please fill in all required fields");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await api.patch(`/addresses/${editing.id}`, form);
      } else {
        await api.post("/addresses", form);
      }
      await qc.invalidateQueries({ queryKey: ["addresses"] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onClose();
    } catch (e: any) {
      Alert.alert("Error", e.message || "Failed to save address");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="formSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: Colors.surface }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={modalStyles.header}>
          <Text style={modalStyles.title}>{editing ? "Edit Address" : "New Address"}</Text>
          <Pressable onPress={onClose}>
            <Feather name="x" size={22} color={Colors.text} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={modalStyles.form}>
          {/* Label */}
          <View style={modalStyles.field}>
            <Text style={modalStyles.fieldLabel}>Label</Text>
            <View style={modalStyles.labelRow}>
              {LABELS.map((l) => (
                <Pressable
                  key={l}
                  style={[modalStyles.labelChip, form.label === l && modalStyles.labelChipActive]}
                  onPress={() => setForm({ ...form, label: l })}
                >
                  <Text style={[modalStyles.labelChipText, form.label === l && modalStyles.labelChipTextActive]}>
                    {l}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={modalStyles.field}>
            <Text style={modalStyles.fieldLabel}>Street Address *</Text>
            <TextInput
              style={modalStyles.input}
              placeholder="e.g. Sector 104, House No. 5"
              placeholderTextColor={Colors.textTertiary}
              value={form.addressLine1}
              onChangeText={(v) => setForm({ ...form, addressLine1: v })}
              multiline
            />
          </View>

          <View style={modalStyles.fieldRow}>
            <View style={[modalStyles.field, { flex: 1 }]}>
              <Text style={modalStyles.fieldLabel}>City *</Text>
              <TextInput
                style={modalStyles.input}
                placeholder="Noida"
                placeholderTextColor={Colors.textTertiary}
                value={form.city}
                onChangeText={(v) => setForm({ ...form, city: v })}
              />
            </View>
            <View style={[modalStyles.field, { flex: 1 }]}>
              <Text style={modalStyles.fieldLabel}>Pincode *</Text>
              <TextInput
                style={modalStyles.input}
                placeholder="201301"
                placeholderTextColor={Colors.textTertiary}
                value={form.pincode}
                onChangeText={(v) => setForm({ ...form, pincode: v.slice(0, 6) })}
                keyboardType="number-pad"
                maxLength={6}
              />
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [
              modalStyles.saveBtn,
              { opacity: pressed || saving ? 0.85 : 1 },
            ]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={modalStyles.saveBtnText}>Save Address</Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function AddressesScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [editingAddress, setEditingAddress] = useState<Address | undefined>(undefined);

  const { data, isLoading } = useQuery({
    queryKey: ["addresses"],
    queryFn: () => api.get<{ addresses: Address[] }>("/addresses"),
  });

  const addresses = data?.addresses || [];

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const handleDelete = (addr: Address) => {
    Alert.alert("Delete Address", `Remove "${addr.label}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await api.delete(`/addresses/${addr.id}`);
            await qc.invalidateQueries({ queryKey: ["addresses"] });
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          } catch (e: any) {
            Alert.alert("Error", e.message || "Failed to delete");
          }
        },
      },
    ]);
  };

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </Pressable>
        <Text style={styles.title}>Addresses</Text>
        <Pressable
          style={styles.addBtn}
          onPress={() => { setEditingAddress(undefined); setShowModal(true); }}
        >
          <Feather name="plus" size={22} color={Colors.primary} />
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : addresses.length === 0 ? (
        <View style={styles.center}>
          <Feather name="map-pin" size={48} color={Colors.textTertiary} />
          <Text style={styles.emptyTitle}>No saved addresses</Text>
          <Text style={styles.emptySubtitle}>Add your delivery addresses</Text>
          <Pressable
            style={styles.addFirstBtn}
            onPress={() => { setEditingAddress(undefined); setShowModal(true); }}
          >
            <Text style={styles.addFirstBtnText}>Add Address</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={addresses}
          keyExtractor={(a) => a.id}
          contentContainerStyle={[styles.list, { paddingBottom: bottomPad + 40 }]}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <View style={styles.addressCard}>
              <View style={styles.iconWrap}>
                <Feather
                  name={item.label === "Home" ? "home" : item.label === "Work" ? "briefcase" : "map-pin"}
                  size={18}
                  color={Colors.primary}
                />
              </View>
              <View style={styles.addressContent}>
                <Text style={styles.addressLabel}>{item.label}</Text>
                <Text style={styles.addressText}>{item.addressLine1}</Text>
                <Text style={styles.addressText}>{item.city}, {item.pincode}</Text>
              </View>
              <View style={styles.addressActions}>
                <Pressable
                  style={styles.actionBtn}
                  onPress={() => { setEditingAddress(item); setShowModal(true); }}
                >
                  <Feather name="edit-2" size={16} color={Colors.primary} />
                </Pressable>
                <Pressable style={styles.actionBtn} onPress={() => handleDelete(item)}>
                  <Feather name="trash-2" size={16} color={Colors.danger} />
                </Pressable>
              </View>
            </View>
          )}
        />
      )}

      <AddressModal
        visible={showModal}
        onClose={() => setShowModal(false)}
        editing={editingAddress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 12,
  },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, fontSize: 22, fontFamily: "Inter_700Bold", color: Colors.text },
  addBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  center: {
    flex: 1, alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 32,
  },
  emptyTitle: { fontSize: 20, fontFamily: "Inter_600SemiBold", color: Colors.text, marginTop: 8 },
  emptySubtitle: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary, textAlign: "center" },
  addFirstBtn: {
    marginTop: 12,
    backgroundColor: Colors.primary,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
  },
  addFirstBtnText: { color: "#fff", fontSize: 15, fontFamily: "Inter_600SemiBold" },
  list: { paddingHorizontal: 20, paddingTop: 8, gap: 12 },
  addressCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.primary + "12",
    alignItems: "center",
    justifyContent: "center",
  },
  addressContent: { flex: 1, gap: 2 },
  addressLabel: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: Colors.text },
  addressText: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.textSecondary, lineHeight: 20 },
  addressActions: { flexDirection: "row", gap: 4 },
  actionBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
});

const modalStyles = StyleSheet.create({
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: { fontSize: 20, fontFamily: "Inter_700Bold", color: Colors.text },
  form: { padding: 20, gap: 20 },
  field: { gap: 8 },
  fieldRow: { flexDirection: "row", gap: 12 },
  fieldLabel: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  input: {
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.text,
    backgroundColor: Colors.surfaceSecondary,
  },
  labelRow: { flexDirection: "row", gap: 8 },
  labelChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  labelChipActive: { borderColor: Colors.primary, backgroundColor: Colors.primary + "10" },
  labelChipText: { fontSize: 14, fontFamily: "Inter_500Medium", color: Colors.text },
  labelChipTextActive: { color: Colors.primary, fontFamily: "Inter_600SemiBold" },
  saveBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 8,
  },
  saveBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
});
