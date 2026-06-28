import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  type AnswerResult,
  type ChildProfile,
  type PracticeSession,
  SKILLS,
  createPracticeSession,
  getSkillProgress,
  operationSymbol,
  skipExercise,
  submitAnswer,
} from "./src/core/mathPracticeEngine";
import { clearProfile, loadProfile, saveProfile } from "./src/storage/profileStore";
import { cartoonTheme as theme } from "./src/ui/cartoonTheme";

type Feedback = {
  tone: "neutral" | "good" | "bad";
  text: string;
};

type PracticePhase =
  | { name: "answering" }
  | { name: "correct"; result: AnswerResult }
  | { name: "explanation"; result: AnswerResult };

const initialFeedback: Feedback = {
  tone: "neutral",
  text: "Реши пример и набирай серию правильных ответов.",
};

const CORRECT_FEEDBACK_MS = 900;
const statAccents = [theme.color.pink, theme.color.green, theme.color.yellow, theme.color.lavender];

export default function App() {
  const [profile, setProfile] = useState<ChildProfile | null>(null);
  const [session, setSession] = useState<PracticeSession | null>(null);
  const [phase, setPhase] = useState<PracticePhase>({ name: "answering" });
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<Feedback>(initialFeedback);
  const [isReady, setIsReady] = useState(false);
  const actionLockRef = useRef(false);

  useEffect(() => {
    let isMounted = true;

    loadProfile().then((loadedProfile) => {
      if (!isMounted) return;
      setProfile(loadedProfile);
      setSession(createPracticeSession(loadedProfile));
      setIsReady(true);
    });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isReady || !profile) return;
    void saveProfile(profile);
  }, [isReady, profile]);

  useEffect(() => {
    if (phase.name !== "correct") return;

    const timerId = setTimeout(() => {
      setProfile(phase.result.profile);
      setSession(phase.result.session);
      setPhase({ name: "answering" });
      setFeedback(initialFeedback);
      actionLockRef.current = false;
    }, CORRECT_FEEDBACK_MS);

    return () => clearTimeout(timerId);
  }, [phase]);

  const sessionAccuracy = useMemo(() => {
    if (!session?.answered) return 0;
    return Math.round((session.correct / session.answered) * 100);
  }, [session]);

  const isAnswerLocked = phase.name !== "answering";

  const applyAnswerResult = useCallback((result: AnswerResult) => {
    if (result.status === "invalid") {
      setFeedback({
        tone: "bad",
        text: "Введи целое число перед проверкой.",
      });
      actionLockRef.current = false;
      return;
    }

    setAnswer("");
    Keyboard.dismiss();

    if (result.status === "correct") {
      setPhase({ name: "correct", result });
      return;
    }

    setProfile(result.profile);
    setSession(result.session);

    if (result.status === "skipped") {
      setFeedback({
        tone: "neutral",
        text: "Пропустили. Попробуй следующий пример.",
      });
      actionLockRef.current = false;
      return;
    }

    setPhase({ name: "explanation", result });
    setFeedback({ tone: "bad", text: "Разберём правильное решение." });
  }, []);

  const handleSubmit = useCallback(() => {
    if (!session || !profile || isAnswerLocked || actionLockRef.current) return;
    actionLockRef.current = true;
    applyAnswerResult(submitAnswer(session, profile, answer));
  }, [answer, applyAnswerResult, isAnswerLocked, profile, session]);

  const handleSkip = useCallback(() => {
    if (!session || !profile || isAnswerLocked || actionLockRef.current) return;
    actionLockRef.current = true;
    applyAnswerResult(skipExercise(session, profile));
  }, [applyAnswerResult, isAnswerLocked, profile, session]);

  const handleContinue = useCallback(() => {
    if (phase.name !== "explanation") return;
    setSession({ ...phase.result.session, current: phase.result.next });
    setPhase({ name: "answering" });
    setAnswer("");
    setFeedback(initialFeedback);
    actionLockRef.current = false;
  }, [phase]);

  const startFreshSession = useCallback(() => {
    if (!profile) return;
    setSession(createPracticeSession(profile));
    setPhase({ name: "answering" });
    setAnswer("");
    setFeedback(initialFeedback);
    actionLockRef.current = false;
    Keyboard.dismiss();
  }, [profile]);

  const resetProgress = useCallback(async () => {
    const freshProfile = await clearProfile();
    setProfile(freshProfile);
    setSession(createPracticeSession(freshProfile));
    setPhase({ name: "answering" });
    setAnswer("");
    setFeedback({
      tone: "neutral",
      text: "Прогресс сброшен. Начинаем заново.",
    });
    actionLockRef.current = false;
  }, []);

  const confirmResetProgress = useCallback(() => {
    if (Platform.OS === "web") {
      void resetProgress();
      return;
    }

    Alert.alert("Сбросить прогресс?", "Это удалит историю занятий на этом устройстве.", [
      { text: "Отмена", style: "cancel" },
      { text: "Сбросить", style: "destructive", onPress: () => void resetProgress() },
    ]);
  }, [resetProgress]);

  if (!isReady || !profile || !session) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#1769e0" />
          <Text style={styles.loadingText}>Загружаем тренировку...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const currentSkill = SKILLS[session.current.skillId];
  const activeSkills = profile.activeSkillIds;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={styles.backgroundDecor}>
        <View style={[styles.decorCircle, styles.decorCircleSun]} />
        <View style={[styles.decorCircle, styles.decorCircleBlue]} />
        <View style={[styles.decorCircle, styles.decorCirclePink]} />
      </View>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.shell}>
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={styles.eyebrow}>Кроссплатформенный тренажёр</Text>
              <Text adjustsFontSizeToFit numberOfLines={2} style={styles.title}>
                Математика для детей
              </Text>
              <Text style={styles.subtitle}>Решай примеры, собирай серию и прокачивай навыки.</Text>
            </View>
            <View style={styles.headerActions}>
              <View style={styles.mathBadge}>
                <Text style={styles.mathBadgeText}>2+2</Text>
              </View>
              <Pressable style={styles.secondaryButton} onPress={startFreshSession}>
                <Text style={styles.secondaryButtonText}>Новый раунд</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.problemPanel}>
            <View style={styles.skillRow}>
              <Text style={styles.skillTitle}>{currentSkill.title}</Text>
              <Text numberOfLines={1} style={styles.levelPill}>
                Уровень {currentSkill.level}
              </Text>
            </View>

            <View style={styles.problemBox} accessibilityLabel="Текущий пример">
              <Text style={styles.problemPrompt}>Сколько получится?</Text>
              <Text adjustsFontSizeToFit numberOfLines={1} style={styles.problemText}>
                {session.current.left} {operationSymbol(session.current.operation)} {session.current.right}
              </Text>
              <Text style={styles.equalsText}>=</Text>
            </View>

            <TextInput
              accessibilityLabel="Ответ"
              autoCapitalize="none"
              autoCorrect={false}
              inputMode="numeric"
              keyboardType="number-pad"
              onChangeText={setAnswer}
              onSubmitEditing={handleSubmit}
              placeholder="Твой ответ"
              returnKeyType="done"
              style={styles.answerInput}
              value={answer}
              editable={!isAnswerLocked}
            />

            <View style={styles.actionRow}>
              <Pressable
                disabled={!answer.trim() || isAnswerLocked}
                style={[styles.primaryButton, (!answer.trim() || isAnswerLocked) && styles.disabledButton]}
                onPress={handleSubmit}
              >
                <Text style={styles.primaryButtonText}>Проверить</Text>
              </Pressable>
              <Pressable disabled={isAnswerLocked} style={[styles.ghostButton, isAnswerLocked && styles.disabledButton]} onPress={handleSkip}>
                <Text style={styles.ghostButtonText}>Пропустить</Text>
              </Pressable>
            </View>

            <Text style={[styles.feedbackText, styles[`${feedback.tone}Feedback`]]}>{feedback.text}</Text>
          </View>

          <View style={styles.statsGrid}>
            <StatCard accentColor={statAccents[0]} label="Решено" value={String(session.answered)} />
            <StatCard accentColor={statAccents[1]} label="Верно" value={String(session.correct)} />
            <StatCard accentColor={statAccents[2]} label="Точность" value={`${sessionAccuracy}%`} />
            <StatCard accentColor={statAccents[3]} label="Серия" value={String(session.streak)} />
          </View>

          <View style={styles.pathPanel}>
            <View style={styles.pathHeader}>
              <Text style={styles.sectionTitle}>Учебный путь</Text>
              <Pressable onPress={confirmResetProgress}>
                <Text style={styles.resetText}>Сбросить прогресс</Text>
              </Pressable>
            </View>

            {activeSkills.map((skillId) => {
              const skill = SKILLS[skillId];
              const progress = getSkillProgress(profile, skillId);
              const masteryPercent = Math.round(progress.score * 100);
              const accuracyPercent = Math.round(progress.accuracy * 100);

              return (
                <View key={skillId} style={styles.skillCard}>
                  <View style={styles.skillCardHeader}>
                    <Text style={styles.skillCardTitle}>{skill.title}</Text>
                    <Text style={styles.skillMeta}>
                      Точность {accuracyPercent}% • попыток: {progress.attempts}
                    </Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${masteryPercent}%` }]} />
                  </View>
                  <Text style={styles.masteryText}>Освоено на {masteryPercent}%</Text>
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {phase.name !== "answering" ? <FeedbackOverlay phase={phase} onContinue={handleContinue} /> : null}
    </SafeAreaView>
  );
}

function StatCard({ accentColor, label, value }: { accentColor: string; label: string; value: string }) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statDot, { backgroundColor: accentColor }]} />
      <Text style={styles.statLabel}>{label}</Text>
      <Text adjustsFontSizeToFit numberOfLines={1} style={styles.statValue}>
        {value}
      </Text>
    </View>
  );
}

function FeedbackOverlay({
  phase,
  onContinue,
}: {
  phase: Exclude<PracticePhase, { name: "answering" }>;
  onContinue: () => void;
}) {
  const isCorrect = phase.name === "correct";

  return (
    <View
      accessibilityLabel={isCorrect ? "Правильный ответ" : "Объяснение правильного ответа"}
      accessibilityViewIsModal
      accessible
      style={[styles.fullscreenFeedback, isCorrect ? styles.correctOverlay : styles.explanationOverlay]}
    >
      <View pointerEvents="none" style={styles.overlayBubbleOne} />
      <View pointerEvents="none" style={styles.overlayBubbleTwo} />
      <View style={styles.feedbackContent}>
        <Text style={styles.feedbackIcon}>{isCorrect ? "✓" : "!"}</Text>
        <Text adjustsFontSizeToFit numberOfLines={2} style={styles.feedbackTitle}>
          {isCorrect ? "Правильно!" : "Почти. Давай разберём."}
        </Text>
        <Text style={styles.feedbackBody}>
          {isCorrect ? "Супер, следующий пример уже готовится." : phase.result.explanation}
        </Text>

        {!isCorrect ? (
          <Pressable style={styles.overlayButton} onPress={onContinue}>
            <Text style={styles.overlayButtonText}>Понятно, дальше</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.color.sky,
    position: "relative",
  },
  backgroundDecor: {
    bottom: 0,
    left: 0,
    overflow: "hidden",
    position: "absolute",
    right: 0,
    top: 0,
  },
  decorCircle: {
    borderColor: "rgba(255,255,255,0.52)",
    borderWidth: theme.border.thick,
    position: "absolute",
  },
  decorCircleSun: {
    backgroundColor: theme.color.yellow,
    borderRadius: 90,
    height: 180,
    right: -42,
    top: -38,
    width: 180,
  },
  decorCircleBlue: {
    backgroundColor: "rgba(39,119,255,0.22)",
    borderRadius: 72,
    height: 144,
    left: -46,
    top: 170,
    width: 144,
  },
  decorCirclePink: {
    backgroundColor: "rgba(255,138,199,0.34)",
    borderRadius: 66,
    bottom: 92,
    height: 132,
    right: -38,
    width: 132,
  },
  scrollContent: {
    alignItems: "center",
    padding: 18,
    paddingBottom: 34,
  },
  shell: {
    width: "100%",
    maxWidth: 760,
    gap: 18,
  },
  loading: {
    alignItems: "center",
    flex: 1,
    gap: 12,
    justifyContent: "center",
  },
  loadingText: {
    color: theme.color.ink,
    fontSize: 16,
    fontWeight: "900",
  },
  header: {
    alignItems: "flex-start",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    justifyContent: "space-between",
    paddingTop: 14,
  },
  headerCopy: {
    flex: 1,
    minWidth: 260,
  },
  headerActions: {
    alignItems: "flex-end",
    gap: 10,
  },
  eyebrow: {
    color: theme.color.blueDark,
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  title: {
    color: theme.color.ink,
    fontSize: 38,
    fontWeight: "900",
  },
  subtitle: {
    color: theme.color.ink,
    fontSize: 16,
    fontWeight: "800",
    marginTop: 4,
    maxWidth: 430,
  },
  mathBadge: {
    ...theme.shadow.chunky,
    alignItems: "center",
    backgroundColor: theme.color.pink,
    borderColor: theme.color.ink,
    borderRadius: theme.radius.lg,
    borderWidth: theme.border.thick,
    height: 74,
    justifyContent: "center",
    transform: [{ rotate: "4deg" }],
    width: 92,
  },
  mathBadgeText: {
    color: theme.color.card,
    fontSize: 24,
    fontWeight: "900",
  },
  problemPanel: {
    ...theme.shadow.chunky,
    backgroundColor: theme.color.cream,
    borderColor: theme.color.ink,
    borderRadius: theme.radius.xl,
    borderWidth: theme.border.thick,
    gap: 14,
    padding: 18,
  },
  skillRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    justifyContent: "space-between",
  },
  skillTitle: {
    color: theme.color.ink,
    flex: 1,
    fontSize: 20,
    fontWeight: "900",
  },
  levelPill: {
    backgroundColor: theme.color.yellow,
    borderColor: theme.color.ink,
    borderRadius: theme.radius.pill,
    borderWidth: theme.border.thin,
    color: theme.color.ink,
    fontSize: 13,
    fontWeight: "900",
    overflow: "hidden",
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  problemBox: {
    alignItems: "center",
    ...theme.shadow.soft,
    backgroundColor: theme.color.card,
    borderColor: theme.color.ink,
    borderRadius: theme.radius.lg,
    borderWidth: theme.border.thick,
    gap: 4,
    justifyContent: "center",
    minHeight: 176,
    padding: 18,
  },
  problemPrompt: {
    color: theme.color.muted,
    fontSize: 15,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  problemText: {
    color: theme.color.ink,
    fontSize: 66,
    fontWeight: "900",
    textAlign: "center",
  },
  equalsText: {
    color: theme.color.blue,
    fontSize: 36,
    fontWeight: "900",
  },
  answerInput: {
    backgroundColor: theme.color.card,
    borderColor: theme.color.ink,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.thick,
    color: theme.color.ink,
    fontSize: 30,
    fontWeight: "900",
    minHeight: 68,
    paddingHorizontal: 14,
    textAlign: "center",
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
  },
  primaryButton: {
    alignItems: "center",
    ...theme.shadow.chunky,
    backgroundColor: theme.color.blue,
    borderColor: theme.color.ink,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.thick,
    flex: 1,
    justifyContent: "center",
    minHeight: 58,
    paddingHorizontal: 18,
  },
  primaryButtonText: {
    color: theme.color.card,
    fontSize: 17,
    fontWeight: "900",
  },
  secondaryButton: {
    ...theme.shadow.soft,
    backgroundColor: theme.color.card,
    borderColor: theme.color.ink,
    borderRadius: theme.radius.pill,
    borderWidth: theme.border.thin,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  secondaryButtonText: {
    color: theme.color.blueDark,
    fontSize: 14,
    fontWeight: "900",
  },
  ghostButton: {
    alignItems: "center",
    backgroundColor: theme.color.yellow,
    borderColor: theme.color.ink,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.thick,
    justifyContent: "center",
    minHeight: 58,
    paddingHorizontal: 18,
  },
  ghostButtonText: {
    color: theme.color.ink,
    fontSize: 17,
    fontWeight: "900",
  },
  disabledButton: {
    opacity: 0.55,
  },
  feedbackText: {
    fontSize: 16,
    fontWeight: "800",
    minHeight: 22,
    textAlign: "center",
  },
  neutralFeedback: {
    color: theme.color.muted,
  },
  goodFeedback: {
    color: theme.color.greenDark,
  },
  badFeedback: {
    color: theme.color.redDark,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  statCard: {
    ...theme.shadow.soft,
    backgroundColor: theme.color.card,
    borderColor: theme.color.ink,
    borderRadius: theme.radius.lg,
    borderWidth: theme.border.thin,
    flex: 1,
    minWidth: 132,
    padding: 16,
  },
  statDot: {
    backgroundColor: theme.color.pink,
    borderColor: theme.color.ink,
    borderRadius: theme.radius.pill,
    borderWidth: theme.border.thin,
    height: 14,
    marginBottom: 8,
    width: 14,
  },
  statLabel: {
    color: theme.color.muted,
    fontSize: 13,
    fontWeight: "900",
  },
  statValue: {
    color: theme.color.ink,
    fontSize: 32,
    fontWeight: "900",
    marginTop: 4,
  },
  pathPanel: {
    ...theme.shadow.soft,
    backgroundColor: theme.color.card,
    borderColor: theme.color.ink,
    borderRadius: theme.radius.xl,
    borderWidth: theme.border.thick,
    gap: 12,
    padding: 18,
  },
  pathHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  sectionTitle: {
    color: theme.color.ink,
    fontSize: 22,
    fontWeight: "900",
  },
  resetText: {
    color: theme.color.redDark,
    fontSize: 14,
    fontWeight: "900",
  },
  skillCard: {
    backgroundColor: theme.color.cream,
    borderColor: theme.color.ink,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.thin,
    gap: 8,
    padding: 12,
  },
  skillCardHeader: {
    gap: 4,
  },
  skillCardTitle: {
    color: theme.color.ink,
    fontSize: 16,
    fontWeight: "900",
  },
  skillMeta: {
    color: theme.color.muted,
    fontSize: 13,
    fontWeight: "700",
  },
  progressTrack: {
    backgroundColor: "#dcefff",
    borderColor: theme.color.ink,
    borderRadius: theme.radius.pill,
    borderWidth: theme.border.thin,
    height: 16,
    overflow: "hidden",
  },
  progressFill: {
    backgroundColor: theme.color.green,
    borderRadius: theme.radius.pill,
    height: 14,
  },
  masteryText: {
    color: theme.color.muted,
    fontSize: 12,
    fontWeight: "800",
  },
  fullscreenFeedback: {
    alignItems: "center",
    bottom: 0,
    justifyContent: "center",
    left: 0,
    padding: 24,
    position: "absolute",
    right: 0,
    top: 0,
    zIndex: 20,
  },
  correctOverlay: {
    backgroundColor: theme.color.green,
  },
  explanationOverlay: {
    backgroundColor: theme.color.red,
  },
  feedbackContent: {
    alignItems: "center",
    ...theme.shadow.chunky,
    backgroundColor: "rgba(255,255,255,0.16)",
    borderColor: "rgba(255,255,255,0.62)",
    borderRadius: theme.radius.xl,
    borderWidth: theme.border.thick,
    gap: 16,
    maxWidth: 620,
    padding: 22,
    width: "100%",
  },
  feedbackIcon: {
    backgroundColor: "rgba(255,255,255,0.18)",
    borderColor: "rgba(255,255,255,0.45)",
    borderRadius: 999,
    borderWidth: 2,
    color: "#ffffff",
    fontSize: 70,
    fontWeight: "900",
    height: 112,
    lineHeight: 108,
    overflow: "hidden",
    textAlign: "center",
    width: 112,
  },
  feedbackTitle: {
    color: "#ffffff",
    fontSize: 38,
    fontWeight: "900",
    textAlign: "center",
  },
  feedbackBody: {
    color: "#ffffff",
    fontSize: 22,
    fontWeight: "800",
    lineHeight: 31,
    maxWidth: 560,
    textAlign: "center",
  },
  overlayButton: {
    alignItems: "center",
    ...theme.shadow.chunky,
    backgroundColor: theme.color.card,
    borderColor: theme.color.ink,
    borderRadius: theme.radius.md,
    borderWidth: theme.border.thick,
    justifyContent: "center",
    marginTop: 10,
    minHeight: 56,
    paddingHorizontal: 22,
    paddingVertical: 14,
  },
  overlayButtonText: {
    color: theme.color.redDark,
    fontSize: 18,
    fontWeight: "900",
  },
  overlayBubbleOne: {
    backgroundColor: "rgba(255,255,255,0.22)",
    borderColor: "rgba(255,255,255,0.48)",
    borderRadius: 60,
    borderWidth: theme.border.thick,
    height: 120,
    left: 24,
    position: "absolute",
    top: 64,
    width: 120,
  },
  overlayBubbleTwo: {
    backgroundColor: "rgba(255,255,255,0.18)",
    borderColor: "rgba(255,255,255,0.42)",
    borderRadius: 82,
    borderWidth: theme.border.thick,
    bottom: 52,
    height: 164,
    position: "absolute",
    right: -32,
    width: 164,
  },
});
