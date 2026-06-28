import { describe, expect, it } from "vitest";

import {
  createChildProfile,
  createExercise,
  createPracticeSession,
  explainAnswer,
  getSkillProgress,
  normalizeProfile,
  operationSymbol,
  pickNextSkill,
  skipExercise,
  submitAnswer,
} from "../mathPracticeEngine";

function sequenceRng(values: number[]) {
  let index = 0;
  return () => values[index++ % values.length];
}

describe("mathPracticeEngine", () => {
  it("creates integer-only division exercises", () => {
    const exercise = createExercise("div_tables", sequenceRng([0, 0.25, 0.75, 0.4]));

    expect(exercise.operation).toBe("div");
    expect(exercise.left / exercise.right).toBe(exercise.answer);
    expect(Number.isInteger(exercise.answer)).toBe(true);
  });

  it("keeps subtraction non-negative for children", () => {
    const exercise = createExercise("sub_0_10", sequenceRng([0.1, 0.9, 0.3]));

    expect(exercise.left).toBeGreaterThanOrEqual(exercise.right);
    expect(exercise.answer).toBe(exercise.left - exercise.right);
  });

  it("does not count empty or non-integer input as a wrong answer", () => {
    const profile = createChildProfile("kid-1", ["add_0_10"]);
    const session = createPracticeSession(profile, 1000, sequenceRng([0, 0.2, 0.3, 0.4]));

    const result = submitAnswer(session, profile, " ");

    expect(result.status).toBe("invalid");
    expect(result.session.answered).toBe(0);
    expect(result.profile.masteryBySkill.add_0_10).toBeUndefined();
  });

  it("updates session and mastery after a correct answer", () => {
    const profile = createChildProfile("kid-1", ["add_0_10"]);
    const session = createPracticeSession(profile, 1000, sequenceRng([0, 0.2, 0.3, 0.4]));

    const result = submitAnswer(
      session,
      profile,
      String(session.current.answer),
      sequenceRng([0, 0.1, 0.2, 0.3]),
    );

    expect(result.status).toBe("correct");
    expect(result.session.answered).toBe(1);
    expect(result.session.correct).toBe(1);
    expect(result.session.streak).toBe(1);
    expect(getSkillProgress(result.profile, session.current.skillId).attempts).toBe(1);
  });

  it("keeps the same exercise visible after an incorrect answer", () => {
    const profile = createChildProfile("kid-1", ["add_0_10"]);
    const session = createPracticeSession(profile, 1000, sequenceRng([0, 0.2, 0.3, 0.4]));

    const result = submitAnswer(session, profile, "999", sequenceRng([0, 0.1, 0.2, 0.3]));

    expect(result.status).toBe("incorrect");
    expect(result.session.current).toEqual(session.current);
    expect(result.next).not.toEqual(session.current);
    expect(result.session.answered).toBe(1);
    expect(result.session.wrong).toBe(1);
    expect(result.explanation).toContain(String(session.current.answer));
    expect(getSkillProgress(result.profile, session.current.skillId).attempts).toBe(1);
  });

  it("counts skipped exercises as wrong without accepting the answer", () => {
    const profile = createChildProfile("kid-1", ["add_0_10"]);
    const session = createPracticeSession(profile, 1000, sequenceRng([0, 0.2, 0.3, 0.4]));

    const result = skipExercise(session, profile, sequenceRng([0, 0.1, 0.2, 0.3]));

    expect(result.status).toBe("skipped");
    expect(result.accepted).toBe(false);
    expect(result.session.wrong).toBe(1);
    expect(result.session.current).toEqual(result.next);
  });

  it("builds operation-specific explanations", () => {
    expect(
      explainAnswer({
        id: "add",
        skillId: "add_0_10",
        operation: "add",
        left: 2,
        right: 3,
        answer: 5,
      }),
    ).toContain("прибавляем 3");

    expect(
      explainAnswer({
        id: "sub",
        skillId: "sub_0_10",
        operation: "sub",
        left: 8,
        right: 3,
        answer: 5,
      }),
    ).toContain("убираем 3");

    expect(
      explainAnswer({
        id: "mul",
        skillId: "mul_tables",
        operation: "mul",
        left: 4,
        right: 3,
        answer: 12,
      }),
    ).toContain("групп по 4");

    expect(
      explainAnswer({
        id: "div",
        skillId: "div_tables",
        operation: "div",
        left: 12,
        right: 3,
        answer: 4,
      }),
    ).toContain("Это 4");
  });

  it("normalizes corrupted persisted profiles", () => {
    const profile = normalizeProfile({
      childId: "  ",
      activeSkillIds: ["add_0_10", "unknown"],
      masteryBySkill: {
        add_0_10: { attempts: -5, correct: 2.8, streak: "bad", score: 20 },
      },
    });

    expect(profile.childId).toBe("default-child");
    expect(profile.activeSkillIds).toEqual(["add_0_10"]);
    expect(profile.masteryBySkill.add_0_10).toEqual({
      attempts: 0,
      correct: 2,
      streak: 0,
      score: 1,
    });
  });

  it("falls back to a known skill when active skills are empty", () => {
    const skillId = pickNextSkill(createChildProfile("kid-1", []), [], sequenceRng([0]));

    expect(skillId).toBe("add_0_10");
  });

  it("formats operation symbols for the UI", () => {
    expect(operationSymbol("add")).toBe("+");
    expect(operationSymbol("sub")).toBe("-");
    expect(operationSymbol("mul")).toBe("x");
    expect(operationSymbol("div")).toBe("/");
  });
});
