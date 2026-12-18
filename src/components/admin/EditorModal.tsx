import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { errorMessage } from "@/lib/errors";
import { layout, makeStyles, spacing } from '@/theme';

import { AppText } from "../AppText";
import { Button } from "../Button";
import { ModalHeaderBase } from "./ModalHeaderBase";
import { AdminForm } from "./AdminForm";
import { type Field, FormError, fromDraft, toDraft, type Draft } from "./form";

type Props = {
  visible: boolean;
  title: string;
  fields: Field[];
  initial: Record<string, unknown> | null; // null = new item
  readOnlyKeys?: string[];
  note?: string;
  onSave: (payload: Record<string, unknown>) => Promise<unknown>;
  onDelete?: () => Promise<unknown>;
  onClose: () => void;
};

// Full-screen editor used by all admin lists (banners, boosts, flags ...).
// The form is only mounted while open, so every opening starts fresh.
export function EditorModal(props: Props) {
  return (
    <Modal
      visible={props.visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={props.onClose}
    >
      {props.visible ? <EditorBody {...props} /> : null}
    </Modal>
  );
}

function EditorBody({
  title,
  fields,
  initial,
  readOnlyKeys,
  note,
  onSave,
  onDelete,
  onClose,
}: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [draft, setDraft] = useState<Draft>(() => toDraft(fields, initial));
  const [busy, setBusy] = useState<null | "save" | "delete">(null);

  async function save() {
    let payload: Record<string, unknown>;
    try {
      payload = fromDraft(fields, draft);
    } catch (e) {
      Alert.alert(e instanceof FormError ? e.message : errorMessage(e));
      return;
    }
    setBusy("save");
    try {
      await onSave(payload);
      onClose();
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  function remove() {
    if (!onDelete) return;
    Alert.alert(t("admin.deleteConfirm"), undefined, [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("admin.delete"),
        style: "destructive",
        onPress: async () => {
          setBusy("delete");
          try {
            await onDelete();
            onClose();
          } catch (e) {
            Alert.alert(errorMessage(e));
          } finally {
            setBusy(null);
          }
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.header}>
          <ModalHeaderBase title={title} onClose={onClose} />
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {note ? <AppText variant="secondary">{note}</AppText> : null}
          <AdminForm
            fields={fields}
            draft={draft}
            onChange={setDraft}
            readOnlyKeys={readOnlyKeys}
          />
          <Button
            title={t("common.save")}
            onPress={save}
            loading={busy === "save"}
            disabled={busy !== null}
          />
          {onDelete ? (
            <Button
              title={t("admin.delete")}
              variant="danger"
              onPress={remove}
              loading={busy === "delete"}
              disabled={busy !== null}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: { paddingHorizontal: layout.screenPadding },
  content: {
    padding: layout.screenPadding,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
}));
