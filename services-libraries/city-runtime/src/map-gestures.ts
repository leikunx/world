import { clamp, type Point } from "./planar";

type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };

// Share the transform, keeping layout, focus and metre scales in the map module.
export function mapViewport<Max extends number>(bounds: Bounds, minimum: number, maximum: Max) {
  return class {
    width = 0;
    height = 0;
    x = 0;
    z = 0;
    scale = 1;
    minScale = minimum;
    readonly maxScale = maximum;

    pixel(x: number, z: number): Point {
      return [
        (x - this.x) * this.scale + this.width / 2,
        (z - this.z) * this.scale + this.height / 2,
      ];
    }
    move(dx: number, dy: number) {
      this.x = clamp(this.x - dx / this.scale, bounds.minX, bounds.maxX);
      this.z = clamp(this.z - dy / this.scale, bounds.minZ, bounds.maxZ);
    }
    zoom(factor: number, x = this.width / 2, y = this.height / 2) {
      const next = clamp(this.scale * factor, this.minScale, this.maxScale);
      const delta = next / this.scale - 1;
      this.scale = next;
      this.move(-(x - this.width / 2) * delta, -(y - this.height / 2) * delta);
    }
  };
}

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
