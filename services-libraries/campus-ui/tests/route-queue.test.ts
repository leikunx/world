import { expect, test } from "bun:test";
import { popNode, pushNode } from "../src/route-queue";

type Step = { id: number; f: number };

test("each search owns its array and gets its original node back", () => {
  const a: Step[] = [],
    b: Step[] = [];
  const first = Object.freeze({ id: 4, f: 17 });
  const next = Object.freeze({ id: 4, f: 15.5 });
  expect(popNode(a)).toBeUndefined();
  pushNode(a, first);
  pushNode(b, first);
  pushNode(a, next);
  expect(popNode(a)).toBe(next);
  expect(popNode(b)).toBe(first);
  expect(popNode(a)).toBe(first);
  expect(a).toHaveLength(0);
  expect(b).toHaveLength(0);
});

test("score ties preserve the established parent, left child and tail choices", () => {
  function order(scores: number[]) {
    const heap: Step[] = [];
    scores.forEach((f, id) => pushNode(heap, { id, f }));
    return scores.map(() => popNode(heap)!.id);
  }
  expect(order([0, 1, 2])).toEqual([0, 1, 2]);
  expect(order([0, 1, 1, 2])).toEqual([0, 1, 2, 3]);
  expect(order([0, 1, 1, 1])).toEqual([0, 3, 2, 1]);
  expect(order([5, 3, 5, 2, 3, 2, 2, 5, 3])).toEqual([3, 5, 6, 1, 8, 4, 0, 7, 2]);
});

test("newly discovered routes can move ahead of earlier candidates", () => {
  const heap: Step[] = [];
  const remaining = new Set<Step>();
  function take() {
    const lowest = Math.min(...Array.from(remaining, (node) => node.f));
    const step = popNode(heap)!;
    expect(step.f).toBe(lowest);
    expect(remaining.delete(step)).toBe(true);
  }
  for (let id = 0; id < 96; id++) {
    const step = { id, f: ((id * 29) % 37) + (id % 3) * Math.SQRT2 };
    pushNode(heap, step);
    remaining.add(step);
    if (id % 3 === 2) take();
  }
  while (remaining.size) take();
  expect(popNode(heap)).toBeUndefined();
});
