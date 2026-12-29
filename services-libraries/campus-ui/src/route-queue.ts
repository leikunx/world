type Candidate = { f: number };

// Keep the existing parent on equal scores. Changing tie breaks can change
// which of two equally good paths the player follows.
export function pushNode<T extends Candidate>(heap: T[], node: T) {
  let i = heap.length;
  while (i > 0) {
    const parent = (i - 1) >> 1;
    if (heap[parent]!.f <= node.f) break;
    heap[i] = heap[parent]!;
    i = parent;
  }
  heap[i] = node;
}

export function popNode<T extends Candidate>(heap: T[]): T | undefined {
  const best = heap[0],
    last = heap.pop();
  if (last && heap.length) {
    let i = 0;
    while (i * 2 + 1 < heap.length) {
      let child = i * 2 + 1;
      if (child + 1 < heap.length && heap[child + 1]!.f < heap[child]!.f) child++;
      if (heap[child]!.f >= last.f) break;
      heap[i] = heap[child]!;
      i = child;
    }
    heap[i] = last;
  }
  return best;
}
