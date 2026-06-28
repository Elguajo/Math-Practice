export type Operation = "add" | "sub" | "mul" | "div";

export type SkillId =
  | "add_0_10"
  | "sub_0_10"
  | "add_10_99"
  | "sub_10_99"
  | "mul_tables"
  | "div_tables"
  | "mixed_foundation";

export type Skill = {
  id: SkillId;
  operation: Operation | "mixed";
  title: string;
  level: number;
  range: [number, number];
};

export type Exercise = {
  id: string;
  skillId: SkillId;
  operation: Operation;
  left: number;
  right: number;
  answer: number;
};

export type Mastery = {
  attempts: number;
  correct: number;
  streak: number;
  score: number;
};

export type ChildProfile = {
  childId: string;
  activeSkillIds: SkillId[];
  masteryBySkill: Partial<Record<SkillId, Mastery>>;
};

export type PracticeSession = {
  id: string;
  childId: string;
  startedAt: number;
  current: Exercise;
  answered: number;
  correct: number;
  wrong: number;
  streak: number;
  recentSkillIds: SkillId[];
};

export type AnswerResult = {
  session: PracticeSession;
  profile: ChildProfile;
  status: "correct" | "incorrect" | "invalid" | "skipped";
  accepted: boolean;
  expected: number;
  explanation: string;
  next: Exercise;
};

export const DEFAULT_SKILL_IDS: SkillId[] = [
  "add_0_10",
  "sub_0_10",
  "add_10_99",
  "sub_10_99",
  "mul_tables",
  "div_tables",
  "mixed_foundation",
];

export const SKILLS: Record<SkillId, Skill> = {
  add_0_10: {
    id: "add_0_10",
    operation: "add",
    title: "Сложение до 10",
    level: 1,
    range: [0, 10],
  },
  sub_0_10: {
    id: "sub_0_10",
    operation: "sub",
    title: "Вычитание до 10",
    level: 1,
    range: [0, 10],
  },
  add_10_99: {
    id: "add_10_99",
    operation: "add",
    title: "Сложение двузначных чисел",
    level: 2,
    range: [10, 99],
  },
  sub_10_99: {
    id: "sub_10_99",
    operation: "sub",
    title: "Вычитание двузначных чисел",
    level: 2,
    range: [10, 99],
  },
  mul_tables: {
    id: "mul_tables",
    operation: "mul",
    title: "Таблица умножения",
    level: 3,
    range: [2, 12],
  },
  div_tables: {
    id: "div_tables",
    operation: "div",
    title: "Деление по таблице",
    level: 3,
    range: [2, 12],
  },
  mixed_foundation: {
    id: "mixed_foundation",
    operation: "mixed",
    title: "Смешанная практика",
    level: 4,
    range: [2, 20],
  },
};

export function createChildProfile(
  childId = "default-child",
  activeSkillIds: SkillId[] = DEFAULT_SKILL_IDS,
): ChildProfile {
  return {
    childId: childId.trim() || "default-child",
    activeSkillIds: filterKnownSkillIds(activeSkillIds),
    masteryBySkill: {},
  };
}

export function normalizeProfile(input: unknown): ChildProfile {
  if (!isRecord(input)) return createChildProfile();

  const childId = typeof input.childId === "string" ? input.childId : "default-child";
  const activeSkillIds = Array.isArray(input.activeSkillIds)
    ? filterKnownSkillIds(input.activeSkillIds)
    : DEFAULT_SKILL_IDS;
  const masteryBySkill = isRecord(input.masteryBySkill)
    ? normalizeMasteryMap(input.masteryBySkill)
    : {};

  return {
    childId: childId.trim() || "default-child",
    activeSkillIds: activeSkillIds.length ? activeSkillIds : DEFAULT_SKILL_IDS,
    masteryBySkill,
  };
}

export function createPracticeSession(
  profile: ChildProfile,
  now = Date.now(),
  rng: () => number = Math.random,
): PracticeSession {
  const safeProfile = normalizeProfile(profile);
  const skillId = pickNextSkill(safeProfile, [], rng);
  const current = createExercise(skillId, rng);

  return {
    id: `session_${now}`,
    childId: safeProfile.childId,
    startedAt: now,
    current,
    answered: 0,
    correct: 0,
    wrong: 0,
    streak: 0,
    recentSkillIds: [skillId],
  };
}

export function submitAnswer(
  session: PracticeSession,
  profile: ChildProfile,
  rawAnswer: string,
  rng: () => number = Math.random,
): AnswerResult {
  const parsedAnswer = parseAnswer(rawAnswer);

  if (parsedAnswer === null) {
    return {
      status: "invalid",
      accepted: false,
      expected: session.current.answer,
      explanation: "",
      next: session.current,
      profile: normalizeProfile(profile),
      session,
    };
  }

  return completeExercise(session, profile, parsedAnswer === session.current.answer, "incorrect", rng);
}

export function skipExercise(
  session: PracticeSession,
  profile: ChildProfile,
  rng: () => number = Math.random,
): AnswerResult {
  return completeExercise(session, profile, false, "skipped", rng);
}

function completeExercise(
  session: PracticeSession,
  profile: ChildProfile,
  accepted: boolean,
  negativeStatus: "incorrect" | "skipped",
  rng: () => number,
): AnswerResult {
  const profileAfterAnswer = updateMastery(profile, session.current.skillId, accepted);
  const nextSkillId = pickNextSkill(profileAfterAnswer, session.recentSkillIds, rng);
  const next = createExercise(nextSkillId, rng);

  return {
    status: accepted ? "correct" : negativeStatus,
    accepted,
    expected: session.current.answer,
    explanation: explainAnswer(session.current),
    next,
    profile: profileAfterAnswer,
    session: {
      ...session,
      current: accepted || negativeStatus === "skipped" ? next : session.current,
      answered: session.answered + 1,
      correct: session.correct + (accepted ? 1 : 0),
      wrong: session.wrong + (accepted ? 0 : 1),
      streak: accepted ? session.streak + 1 : 0,
      recentSkillIds: [...session.recentSkillIds.slice(-4), nextSkillId],
    },
  };
}

export function createExercise(skillId: SkillId, rng: () => number = Math.random): Exercise {
  const skill = SKILLS[skillId];
  if (!skill) throw new Error(`Unknown skill id: ${skillId}`);

  const operation = resolveOperation(skill.operation, rng);
  const [min, max] = skill.range;
  let left = randomInt(min, max, rng);
  let right = randomInt(min, max, rng);
  let answer = 0;

  if (operation === "add") {
    answer = left + right;
  }

  if (operation === "sub") {
    if (right > left) [left, right] = [right, left];
    answer = left - right;
  }

  if (operation === "mul") {
    answer = left * right;
  }

  if (operation === "div") {
    right = randomInt(Math.max(1, min), max, rng);
    answer = randomInt(Math.max(1, min), max, rng);
    left = right * answer;
  }

  return {
    id: `${skillId}_${operation}_${left}_${right}_${Math.floor(rng() * 1_000_000)}`,
    skillId,
    operation,
    left,
    right,
    answer,
  };
}

export function updateMastery(
  profile: ChildProfile,
  skillId: SkillId,
  accepted: boolean,
): ChildProfile {
  const safeProfile = normalizeProfile(profile);
  const current = safeProfile.masteryBySkill[skillId] ?? {
    attempts: 0,
    correct: 0,
    streak: 0,
    score: 0,
  };

  const attempts = current.attempts + 1;
  const correct = current.correct + (accepted ? 1 : 0);
  const streak = accepted ? current.streak + 1 : 0;
  const latest = accepted ? 1 : 0;
  const score = clamp(current.score * 0.75 + latest * 0.25 + streakBonus(streak), 0, 1);

  return {
    ...safeProfile,
    masteryBySkill: {
      ...safeProfile.masteryBySkill,
      [skillId]: { attempts, correct, streak, score },
    },
  };
}

export function pickNextSkill(
  profile: ChildProfile,
  recentSkillIds: SkillId[],
  rng: () => number = Math.random,
): SkillId {
  const safeProfile = normalizeProfile(profile);
  const skillIds = safeProfile.activeSkillIds.length ? safeProfile.activeSkillIds : DEFAULT_SKILL_IDS;

  const weighted = skillIds.map((skillId) => {
    const mastery = safeProfile.masteryBySkill[skillId]?.score ?? 0;
    const recencyPenalty = recentSkillIds.includes(skillId) ? 0.35 : 1;
    const levelPenalty = 1 / SKILLS[skillId].level;
    const weight = (1.25 - mastery) * recencyPenalty * levelPenalty;
    return { skillId, weight: Math.max(0.05, weight) };
  });

  const total = weighted.reduce((sum, item) => sum + item.weight, 0);
  let cursor = rng() * total;

  for (const item of weighted) {
    cursor -= item.weight;
    if (cursor <= 0) return item.skillId;
  }

  return weighted[weighted.length - 1].skillId;
}

export function getSkillProgress(profile: ChildProfile, skillId: SkillId): Mastery & { accuracy: number } {
  const mastery = normalizeProfile(profile).masteryBySkill[skillId] ?? {
    attempts: 0,
    correct: 0,
    streak: 0,
    score: 0,
  };

  return {
    ...mastery,
    accuracy: mastery.attempts ? mastery.correct / mastery.attempts : 0,
  };
}

export function formatExercise(exercise: Exercise): string {
  return `${exercise.left} ${operationSymbol(exercise.operation)} ${exercise.right}`;
}

export function explainAnswer(exercise: Exercise): string {
  if (exercise.operation === "add") {
    return `${exercise.left} + ${exercise.right}: начинаем с ${exercise.left} и прибавляем ${exercise.right}. Получается ${exercise.answer}.`;
  }

  if (exercise.operation === "sub") {
    return `${exercise.left} - ${exercise.right}: из ${exercise.left} убираем ${exercise.right}. Получается ${exercise.answer}.`;
  }

  if (exercise.operation === "mul") {
    return `${exercise.left} x ${exercise.right}: берем ${exercise.right} групп по ${exercise.left}. Получается ${exercise.answer}.`;
  }

  return `${exercise.left} / ${exercise.right}: ищем число, которое при умножении на ${exercise.right} даст ${exercise.left}. Это ${exercise.answer}.`;
}

export function operationSymbol(operation: Operation): string {
  return {
    add: "+",
    sub: "-",
    mul: "x",
    div: "/",
  }[operation];
}

function parseAnswer(rawAnswer: string): number | null {
  const trimmed = rawAnswer.trim();
  if (!/^-?\d+$/.test(trimmed)) return null;
  return Number(trimmed);
}

function resolveOperation(operation: Skill["operation"], rng: () => number): Operation {
  if (operation !== "mixed") return operation;
  return choose(["add", "sub", "mul", "div"], rng);
}

function randomInt(min: number, max: number, rng: () => number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function choose<T>(items: T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length)];
}

function streakBonus(streak: number): number {
  return Math.min(streak, 5) * 0.015;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function filterKnownSkillIds(values: unknown[]): SkillId[] {
  const known = new Set(DEFAULT_SKILL_IDS);
  return values.filter((value): value is SkillId => typeof value === "string" && known.has(value as SkillId));
}

function normalizeMasteryMap(input: Record<string, unknown>): Partial<Record<SkillId, Mastery>> {
  const result: Partial<Record<SkillId, Mastery>> = {};

  for (const skillId of DEFAULT_SKILL_IDS) {
    const raw = input[skillId];
    if (!isRecord(raw)) continue;

    result[skillId] = {
      attempts: normalizeCount(raw.attempts),
      correct: normalizeCount(raw.correct),
      streak: normalizeCount(raw.streak),
      score: clamp(normalizeNumber(raw.score), 0, 1),
    };
  }

  return result;
}

function normalizeCount(value: unknown): number {
  return Math.max(0, Math.floor(normalizeNumber(value)));
}

function normalizeNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
