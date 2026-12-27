// The 203 blackboard draws one full cosine period in classroom.ts.
export const tangentSteps = 64;
export const graphStart = 34;
export const graphEnd = 342;
const graphWidth = graphEnd - graphStart;
const height = 51;

export function angleAt(step: number) {
  return (step / tangentSteps) * 2 * Math.PI;
}

export function angleText(step: number) {
  if (step % 16 === 0) return ["0", "π/2", "π", "3π/2", "2π"][step / 16]!;
  return angleAt(step).toFixed(2);
}

export function curvePoint(step: number) {
  const angle = angleAt(step);
  return {
    x: graphStart + (graphWidth * step) / tangentSteps,
    y: 96 - height * Math.cos(angle),
  };
}

export function tangentAt(step: number) {
  const nearest = Math.round(step / (tangentSteps / 2)) * (tangentSteps / 2);
  // A one-step hit area gives touch input about five pixels of landing room.
  const horizontal = Math.abs(step - nearest) <= 1;
  const position = horizontal ? nearest : step;
  return { position, horizontal, slope: horizontal ? 0 : -Math.sin(angleAt(position)) };
}

export function tangentSegment(step: number) {
  const { x, y } = curvePoint(step);
  const halfWidth = 25;
  const delta = (2 * Math.PI * height * halfWidth * Math.sin(angleAt(step))) / graphWidth;
  return `M${x - halfWidth},${y - delta}L${x + halfWidth},${y + delta}`;
}
