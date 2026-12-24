import { topics as catalog, topicFor } from "../src/class-topics";
import { expect, test } from "bun:test";
import { explainDiagram, lessonFor } from "../src/class-lessons";
import { schools } from "../src/school-plan";

test("ten high-school subjects each have two worked examples distributed through the school", () => {
  const subjects = new Map<string, Set<string>>();
  for (const wing of schools) {
    for (const section of wing.sections) {
      const titles = new Set<string>();
      for (const room of section.rooms) {
        const lesson = lessonFor(room);
        expect(lessonFor({ ...room })).toBe(lesson);
        expect(catalog[topicFor(room)]).toEqual({ subject: lesson.subject, title: lesson.title });
        expect(titles.has(lesson.title)).toBeFalse();
        titles.add(lesson.title);
        const topics = subjects.get(lesson.subject) ?? new Set<string>();
        topics.add(lesson.title);
        subjects.set(lesson.subject, topics);
        expect(lesson.question).toEndWith("？");
        const caption = explainDiagram(lesson);
        expect(caption.length).toBeGreaterThan(5);
        expect(caption).not.toContain("undefined");
        if (lesson.title === "折半查找") {
          expect(caption).toContain("3、6、8、12、16、18、24");
          expect(caption).toContain("下标 5 的 18");
        }
        if (lesson.title.includes("登高")) expect(caption).toContain("落木向下");
        expect(lesson.left).toHaveLength(5);
        expect(lesson.right).toHaveLength(5);
        for (const text of [lesson.title, ...lesson.left, ...lesson.right, lesson.summary]) {
          expect(text.trim().length).toBeGreaterThan(0);
        }
      }
    }
  }
  expect(subjects.size).toBe(10);
  for (const topics of subjects.values()) expect(topics.size).toBe(2);
});
