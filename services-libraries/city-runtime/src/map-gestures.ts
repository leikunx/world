type Point = [number, number];

type MapMotion = {
  move(dx: number, dy: number): void;
  zoom(factor: number, x: number, y: number): void;
};

export function bindMapGestures(field: HTMLElement, view: MapMotion, changed: () => void) {
  field.onwheel = (event) => {
    event.preventDefault();
    const rect = field.getBoundingClientRect();
    view.zoom(
      Math.exp(-event.deltaY * 0.0016),
      event.clientX - rect.left,
      event.clientY - rect.top,
    );
    changed();
  };
  const pointers = new Map<number, Point>();
  field.onpointerdown = (event) => {
    if (event.button !== 0 || pointers.size >= 2) return;
    field.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
  };
  field.onpointermove = (event) => {
    const point = pointers.get(event.pointerId);
    if (!point) return;
    const other = Array.from(pointers.values()).find((v) => v !== point);
    const [x, y] = point;
    if (other) {
      const [u, v] = other;
      const rect = field.getBoundingClientRect();
      const distance = Math.hypot(x - u, y - v);
      if (distance > 2)
        view.zoom(
          Math.hypot(event.clientX - u, event.clientY - v) / distance,
          u - rect.left,
          v - rect.top,
        );
    } else view.move(event.clientX - x, event.clientY - y);
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    changed();
  };
  function release(event: Event) {
    pointers.delete((event as PointerEvent).pointerId);
  }
  field.onlostpointercapture = release;
  return release;
}
