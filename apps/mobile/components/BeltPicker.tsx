import { useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { Subject } from "@ninjademy/types";
import { BELTS, levelForBeltIndex, getBeltDifficulty } from "@/lib/belts";
import { getCurriculumTier, gradeLabel } from "@/lib/curriculum";
import { SUBJECTS, SUBJECT_CONFIG } from "@/lib/subject-config";
import { useTheme, type Colors } from "@/lib/theme";

// Coding has no natural K-7 grade mapping this early (see web's
// belt-picker.tsx identical suppression) — its options stay belt-only.
function gradeFor(subject: Subject, beltIndex: number): string {
  return gradeLabel(getCurriculumTier(subject, getBeltDifficulty(levelForBeltIndex(beltIndex))).grade);
}

function optionLabel(subject: Subject, beltIndex: number): string {
  const belt = BELTS[beltIndex]!;
  return subject === "coding" ? belt.name : `${belt.name} · ${gradeFor(subject, beltIndex)}`;
}

interface BeltPickerProps {
  subject: Subject;
  label: string;
  value: number;
  onChange: (beltIndex: number) => void;
}

// React Native has no native <select> — this mirrors web's belt-picker.tsx
// combined "Belt · Grade" dropdown with a Pressable field that opens a
// Modal option list instead (no picker dependency, matching CLAUDE.md's
// no-new-deps rule).
export function BeltPicker({ subject, label, value, onChange }: BeltPickerProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${optionLabel(subject, value)}`}
        style={({ pressed }) => [styles.field, pressed && styles.pressed]}
      >
        <Text style={styles.fieldText}>{optionLabel(subject, value)}</Text>
        <Text style={styles.chevron}>▾</Text>
      </Pressable>
      <Modal transparent animationType="fade" visible={open} onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          {/* Own Pressable claims the touch responder so taps inside the sheet
              (title, gaps between rows) don't bubble up and close the modal. */}
          <Pressable style={styles.sheet} onPress={() => {}} accessibilityRole="radiogroup" aria-label={label}>
            <Text style={styles.sheetTitle}>{label}</Text>
            <ScrollView style={styles.list}>
              {BELTS.map((_, i) => {
                const selected = i === value;
                return (
                  <Pressable
                    key={i}
                    onPress={() => {
                      onChange(i);
                      setOpen(false);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    style={({ pressed }) => [styles.row, selected && styles.rowSelected, pressed && styles.pressed]}
                  >
                    <Text style={[styles.rowText, selected && styles.rowTextSelected]}>
                      {optionLabel(subject, i)}
                    </Text>
                    {selected && <Text style={styles.check}>✓</Text>}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

interface BeltPickerGroupProps {
  beltIndices: Record<Subject, number>;
  onChange: (subject: Subject, beltIndex: number) => void;
}

export function BeltPickerGroup({ beltIndices, onChange }: BeltPickerGroupProps) {
  return (
    <View style={{ gap: 10 }}>
      {SUBJECTS.map((subject) => (
        <BeltPicker
          key={subject}
          subject={subject}
          label={SUBJECT_CONFIG[subject].label}
          value={beltIndices[subject]}
          onChange={(i) => onChange(subject, i)}
        />
      ))}
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    container: { gap: 4 },
    label: { fontSize: 12, color: c.textSecondary },
    field: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      backgroundColor: c.surface,
    },
    fieldText: { fontSize: 14, color: c.text },
    chevron: { fontSize: 12, color: c.textMuted },
    pressed: { opacity: 0.7 },
    backdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,.6)",
      alignItems: "center",
      justifyContent: "center",
      padding: 20,
    },
    sheet: {
      width: "100%",
      maxWidth: 360,
      maxHeight: "70%",
      backgroundColor: c.surfaceRaised,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.border,
      padding: 16,
    },
    sheetTitle: { fontSize: 15, fontWeight: "800", color: c.text, marginBottom: 8 },
    list: { gap: 6 },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 10,
    },
    rowSelected: { backgroundColor: c.brand + "22" },
    rowText: { fontSize: 14, color: c.text },
    rowTextSelected: { fontWeight: "700" },
    check: { fontSize: 14, fontWeight: "800", color: c.brand },
  });
