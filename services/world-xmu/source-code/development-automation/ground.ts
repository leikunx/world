import {
  groundDeltas,
  neighbourhood,
  tableSize,
  type SurveyGrid,
} from "../frontend-web-ux/src/pages/home/ground-transfer";

// Predict the most common delta for each local slope pattern. Infrequent
// patterns keep a zero prediction. Residuals retain all original centimetres.
export function packGround(source: SurveyGrid) {
  const input = groundDeltas(source);
  const stride = source.grid.cols + 1;
  const counts = Array.from({ length: tableSize }, () => new Map<number, number>());
  const prediction = new Int8Array(tableSize);
  for (let i = 0; i < input.length; i++) {
    const n = input[i]!;
    if (Math.abs(n) > 30) continue;
    const row = counts[neighbourhood(input, i, stride)]!;
    row.set(n, (row.get(n) ?? 0) + 1);
  }
  for (const [id, row] of counts.entries()) {
    let best = 5;
    for (const [value, count] of row) {
      if (count <= best) continue;
      prediction[id] = value;
      best = count;
    }
  }

  // Repeated zero residuals use a two-token run starting at length three.
  // Reserve zero for that marker and offset all signed codes by one.
  const output: number[] = [];
  function emit(value: number) {
    while (value >= 32) {
      output.push(48 + 32 + (value & 31));
      value >>>= 5;
    }
    output.push(48 + value);
  }
  let zeros = 0;
  function flush() {
    if (zeros >= 3) {
      emit(0);
      emit(zeros - 3);
    } else for (let n = 0; n < zeros; n++) emit(1);
    zeros = 0;
  }
  for (let i = 0; i < input.length; i++) {
    const delta = input[i]! - prediction[neighbourhood(input, i, stride)]!;
    if (!delta) zeros++;
    else {
      flush();
      emit(((delta << 1) ^ (delta >> 31)) + 1);
    }
  }
  flush();
  // Bias signed predictions in [-30, 30] to printable ASCII.
  const predictor = String.fromCharCode(...Array.from(prediction, (value) => 80 + value));
  const packed = { ...source, cm: Buffer.from(output).toString("ascii"), predictor };
  const restored = groundDeltas(packed);
  if (input.some((value, i) => value !== restored[i]))
    throw Error("Grid packing changed the terrain");
  return packed;
}
