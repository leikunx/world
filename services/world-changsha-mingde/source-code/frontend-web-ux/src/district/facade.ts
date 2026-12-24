import { paint, decal } from "../materials";
import { seeded } from "../site";

// Interpret the pale apartment slabs, recessed balconies and older walk-ups
// visible behind the campus. All off-site blocks are illustrative.
export function exterior(floors: number) {
  const r = seeded(120 + floors);
  const tall = floors === 24,
    low = floors === 7;
  const texture = paint(384, floors * 32, (p, w, h) => {
    p.fillStyle = tall ? "#e3ddd3" : low ? "#eee8e1" : "#cecccb";
    p.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      const x = 48 * i;
      const balcony = tall ? i % 4 === 1 || i % 4 === 2 : i === 0 || i === 7;
      if (balcony || (!low && !tall && i % 4 === 2)) {
        p.fillStyle = tall ? "#8b7c71" : low ? "#c3bdb3" : "#6d787f";
        p.fillRect(x, 0, 48, h);
      }
      for (let j = 0; j < floors; j++) {
        const y = j * 32;
        const light = r();
        const hole = balcony ? 44 : low ? 21 : 27;
        const left = x + 24 - hole / 2;
        p.fillStyle = "#514c49";
        p.fillRect(left - 1, y + 5, hole + 2, 21);
        p.fillStyle =
          light > 0.83
            ? "#a29e94"
            : light > 0.57
              ? "#777e80"
              : light > 0.22
                ? "#465159"
                : "#5f6266";
        p.fillRect(left, y + 8, hole, 16);
        p.fillStyle = "#d0cbbe";
        p.fillRect(x + 23, y + 6, 1.6, 20);
        if (r() > 0.64) p.fillRect(x + 16, y + 6, 5, 18);
        p.fillRect(left - 2, y + 25, hole + 4, 2);
        if (balcony) {
          p.fillStyle = "#443f39";
          p.fillRect(x, y + 17, 48, 1.5);
          for (let k = 0; k < 9; k++) p.fillRect(x + k * 6, y + 17, 1, 8);
          p.fillStyle = tall ? "#d2c3ad" : "#f0ece6";
          p.fillRect(x, y + 25, 48, 4);
          p.fillStyle = "#493c3359";
          p.fillRect(x, y + 29, 48, 6);
        }
      }
    }
    const grad = p.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, "#24293585");
    grad.addColorStop(0.48, "#312f3600");
    p.fillStyle = grad;
    p.fillRect(0, 0, w, h);
  });
  texture.anisotropy = 2;
  return decal(texture);
}
