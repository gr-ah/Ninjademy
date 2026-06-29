import { useMemo } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { ClientQuestion } from "@/lib/session-store";
import { useTheme, type Colors } from "@/lib/theme";

interface QuestionCardProps {
  question: ClientQuestion;
  selectedAnswer: string | null;
  onSelect: (answer: string) => void;
  disabled: boolean;
  accentColor?: string;
}

export function QuestionCard({ question, selectedAnswer, onSelect, disabled, accentColor }: QuestionCardProps) {
  const { colors } = useTheme();
  const accent = accentColor ?? colors.brand;
  switch (question.type) {
    case "multiple-choice":
      return (
        <MultipleChoice
          options={question.options ?? []}
          selectedAnswer={selectedAnswer}
          onSelect={onSelect}
          disabled={disabled}
          accentColor={accent}
        />
      );
    case "true-false":
      return (
        <TrueFalse
          selectedAnswer={selectedAnswer}
          onSelect={onSelect}
          disabled={disabled}
          accentColor={accent}
        />
      );
    case "fill-in":
      return (
        <FillIn value={selectedAnswer ?? ""} onSelect={onSelect} disabled={disabled} accentColor={accent} />
      );
    default:
      return null;
  }
}

function MultipleChoice({
  options,
  selectedAnswer,
  onSelect,
  disabled,
  accentColor,
}: {
  options: string[];
  selectedAnswer: string | null;
  onSelect: (a: string) => void;
  disabled: boolean;
  accentColor: string;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.optionList}>
      {options.map((opt, i) => {
        const selected = selectedAnswer === opt;
        return (
          <Pressable
            key={opt}
            testID={`option-${i}`}
            onPress={() => !disabled && onSelect(opt)}
            style={[
              styles.optionBtn,
              selected && { borderColor: accentColor, borderWidth: 2 },
            ]}
          >
            <Text style={[styles.optionText, selected && { color: accentColor, fontWeight: "700" }]}>{opt}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function TrueFalse({
  selectedAnswer,
  onSelect,
  disabled,
  accentColor,
}: {
  selectedAnswer: string | null;
  onSelect: (a: string) => void;
  disabled: boolean;
  accentColor: string;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.tfRow}>
      {(["true", "false"] as const).map((val) => {
        const selected = selectedAnswer === val;
        return (
          <Pressable
            key={val}
            onPress={() => !disabled && onSelect(val)}
            style={[
              styles.tfBtn,
              selected && { borderColor: accentColor, borderWidth: 2 },
            ]}
          >
            <Text style={[styles.tfText, selected && { color: accentColor, fontWeight: "700" }]}>
              {val.charAt(0).toUpperCase() + val.slice(1)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function FillIn({
  value,
  onSelect,
  disabled,
  accentColor,
}: {
  value: string;
  onSelect: (a: string) => void;
  disabled: boolean;
  accentColor: string;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <TextInput
      value={value}
      onChangeText={onSelect}
      editable={!disabled}
      placeholder="Type your answer…"
      placeholderTextColor={colors.textFaint}
      style={[styles.fillIn, { borderColor: value ? accentColor : colors.border }]}
    />
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    optionList: { gap: 8 },
    optionBtn: {
      padding: 14,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surfaceRaised,
    },
    optionText: { fontSize: 14, color: c.text },
    tfRow: { flexDirection: "row", gap: 12 },
    tfBtn: {
      flex: 1,
      paddingVertical: 14,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surfaceRaised,
      alignItems: "center",
    },
    tfText: { fontSize: 14, fontWeight: "500", color: c.text },
    fillIn: {
      borderWidth: 1,
      borderRadius: 8,
      backgroundColor: c.surfaceRaised,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 14,
      color: c.text,
    },
  });
