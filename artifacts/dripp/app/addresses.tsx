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
  label?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state?: string;
  pincode: string;
  isDefault?: boolean;
};

type AddressForm = Omit<Address, "id" | "isDefault">;
const EMPTY_FORM: AddressForm = {
  label: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  pincode: "",
};

export default function AddressesScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AddressForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["addresses"],
    queryFn: () => api.get<any>("/addresses"),
  });

  const addresses: Address[] = data
    ? Array.isArray(data)
      ? data
      : data.addresses ?? []
    : [];

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEdit = (a: Address) => {
    setEditingId(a.id);
    setForm({
      label: a.label ?? "",
      addressLine1: a.addressLine1,
      addressLine2: a.addressLine2 ?? "",
      city: a.city,
      state: a.state ?? "",
      pincode: a.pincode,
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.addressLine1.trim() || !form.city.trim() || !form.pincode.trim()) {
      Alert.alert("Required Fields", "Please fill in address, city, and pincode");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        label: form.label || undefined,
        addressLine1: form.addressLine1.trim(),
        addressLine2: form.addressLine2?.trim() || undefined,
        city: form.city.trim(),
        state: form.state?.trim() || undefined,
        pincode: form.pincode.trim(),
      };
      if (editingId) {
        await api.patch(`/addresses/${editingId}`, payload);
      } else {
        await api.post("/addresses", payload);
      }
      qc.invalidateQueries({ queryKey: ["addresses"] });
      refetch();
      setShowModal(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e: any) {
      Alert.alert("Error", e.message ?? "Could not save address");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert("Delete Address", "Are you sure you want to remove this address?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await api.delete(`/addresses/${id}`);
            qc.invalidateQueries({ queryKey: ["addresses"] });
            refetch();
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          } catch (e: any) {
            Alert.alert("Error", e.message ?? "Could not delete address");
          }
        },
      },
    ]);
  };

  const updateField = (key: keyof AddressForm, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <View style={[styles.root, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable style={styles.back} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </Pressable>
        <Text style={styles.title}>Saved Addresses</Text>
        <Pressable style={styles.addBtn} onPress={openAdd}>
          <Feather name="plus" size={20} color="#fff" />
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          data={addresses}
          keyExtractor={(a) => a.id}
          contentContainerStyle={[styles.list, { paddingBottom: bottomPad + 40 }]}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Feather name="map-pin" size={32} color={Colors.textTertiary} />
              </View>
              <Text style={styles.emptyTitle}>No addresses saved</Text>
              <Text style={styles.emptySub}>Add a delivery address to get started</Text>
              <Pressable style={styles.addFirstBtn} onPress={openAdd}>
                <Feather name="plus" size={16} color="#fff" />
                <Text style={styles.addFirstText}>Add Address</Text>
              </Pressable>
            </View>
          }
          renderItem={({ item }) => (
            <View style={[styles.addrCard, item.isDefault && styles.addrCardDefault]}>
              <View style={styles.addrLeft}>
                <View style={styles.addrIconWrap}>
                  <Feather name="home" size={16} color={Colors.primary} />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  {item.label ? (
                    <View style={styles.labelRow}>
                      <Text style={styles.addrLabel}>{item.label}</Text>
                      {item.isDefault && (
                        <View style={styles.defaultBadge}>
                          <Text style={styles.defaultBadgeText}>Default</Text>
                        </View>
                      )}
                    </View>
                  ) : null}
                  <Text style={styles.addrText}>{item.addressLine1}</Text>
                  {item.addressLine2 ? <Text style={styles.addrText}>{item.addressLine2}</Text> : null}
                  <Text style={styles.addrText}>
                    {item.city}{item.state ? `, ${item.state}` : ""} — {item.pincode}
                  </Text>
                </View>
              </View>
              <View style={styles.addrActions}>
                <Pressable
                  style={styles.editBtn}
                  onPress={() => openEdit(item)}
                  hitSlop={8}
                >
                  <Feather name="edit-2" size={15} color={Colors.primary} />
                </Pressable>
                <Pressable
                  style={styles.deleteBtn}
                  onPress={() => handleDelete(item.id)}
                  hitSlop={8}
                >
                  <Feather name="trash-2" size={15} color={Colors.danger} />
                </Pressable>
              </View>
            </View>
          )}
        />
      )}

      {/* Add/Edit Modal */}
      <Modal
        visible={showModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowModal(false)}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={[styles.modal, { paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 20 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingId ? "Edit Address" : "Add New Address"}
              </Text>
              <Pressable onPress={() => setShowModal(false)}>
                <Feather name="x" size={22} color={Colors.text} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalForm}
            >
              {/* Label */}
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Label (optional)</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={form.label}
                  onChangeText={(v) => updateField("label", v)}
                  placeholder="Home, Work, etc."
                  placeholderTextColor={Colors.textTertiary}
                />
              </View>

              {/* Address Line 1 */}
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Address Line 1 *</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={form.addressLine1}
                  onChangeText={(v) => updateField("addressLine1", v)}
                  placeholder="Flat / House No., Street"
                  placeholderTextColor={Colors.textTertiary}
                />
              </View>

              {/* Address Line 2 */}
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Address Line 2</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={form.addressLine2}
                  onChangeText={(v) => updateField("addressLine2", v)}
                  placeholder="Area, Landmark (optional)"
                  placeholderTextColor={Colors.textTertiary}
                />
              </View>

              {/* City + State */}
              <View style={styles.fieldRow}>
                <View style={[styles.field, { flex: 1 }]}>
                  <Text style={styles.fieldLabel}>City *</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={form.city}
                    onChangeText={(v) => updateField("city", v)}
                    placeholder="Mumbai"
                    placeholderTextColor={Colors.textTertiary}
                  />
                </View>
                <View style={[styles.field, { flex: 1 }]}>
                  <Text style={styles.fieldLabel}>State</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={form.state}
                    onChangeText={(v) => updateField("state", v)}
                    placeholder="Maharashtra"
                    placeholderTextColor={Colors.textTertiary}
                  />
                </View>
              </View>

              {/* Pincode */}
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Pincode *</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={form.pincode}
                  onChangeText={(v) => updateField("pincode", v.replace(/\D/g, "").slice(0, 6))}
                  placeholder="400001"
                  placeholderTextColor={Colors.textTertiary}
                  keyboardType="number-pad"
                  maxLength={6}
                />
              </View>

              {/* Save */}
              <Pressable
                style={({ pressed }) => [styles.saveBtn, { opacity: pressed || saving ? 0.85 : 1 }]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.saveBtnText}>
                    {editingId ? "Update Address" : "Save Address"}
                  </Text>
                )}
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
  title: { flex: 1, fontSize: 20, fontFamily: "Inter_700Bold", color: Colors.text },
  addBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  list: { paddingHorizontal: 16, paddingTop: 16, gap: 12 },
  addrCard: {
    flexDirection: "row",
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 12,
  },
  addrCardDefault: { borderColor: Colors.primary, backgroundColor: Colors.primary + "04" },
  addrLeft: { flex: 1, flexDirection: "row", gap: 12, alignItems: "flex-start" },
  addrIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  addrLabel: { fontSize: 14, fontFamily: "Inter_700Bold", color: Colors.text },
  defaultBadge: {
    backgroundColor: Colors.success + "18",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  defaultBadgeText: { fontSize: 10, fontFamily: "Inter_600SemiBold", color: Colors.success },
  addrText: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.textSecondary, lineHeight: 19 },
  addrActions: { gap: 8, alignItems: "center", justifyContent: "flex-start" },
  editBtn: {
    width: 34, height: 34, borderRadius: 8,
    backgroundColor: Colors.primary + "10",
    alignItems: "center", justifyContent: "center",
  },
  deleteBtn: {
    width: 34, height: 34, borderRadius: 8,
    backgroundColor: Colors.danger + "10",
    alignItems: "center", justifyContent: "center",
  },
  empty: { alignItems: "center", justifyContent: "center", paddingTop: 80, gap: 10, paddingHorizontal: 40 },
  emptyIcon: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: Colors.surfaceSecondary,
    alignItems: "center", justifyContent: "center", marginBottom: 8,
  },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold", color: Colors.text },
  emptySub: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textSecondary, textAlign: "center" },
  addFirstBtn: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  addFirstText: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  modal: { flex: 1, backgroundColor: Colors.background },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.text },
  modalForm: { padding: 20, gap: 14 },
  field: { gap: 6 },
  fieldRow: { flexDirection: "row", gap: 12 },
  fieldLabel: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: Colors.text },
  fieldInput: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.text,
  },
  saveBtn: {
    marginTop: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
  },
  saveBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
});
