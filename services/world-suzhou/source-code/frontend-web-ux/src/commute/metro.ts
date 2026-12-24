import { clamp } from "../geography";
import { advice, delta, locate } from "./routes";
import { transitPlan } from "./metro-route";
import { clockRate, follow, progress, type Planner, type Transport } from "./alternative";
import { metres } from "./directions";
import type { railTrip } from "./rail-trip";

export const metro: Planner = (to, from) => {
  const m = transitPlan(to, from);
  const egress = (p: Parameters<typeof locate>[1]) =>
    m.egress ? locate(m.egress, p).offset : Infinity;
  return {
    path: m.path,
    mode: "metro",
    label: m.platforms
      ? m.platforms.length - 1 + " 站 · " + m.platforms.at(-1)!.portal
      : "步行 " + metres(m.path.total),
    rejoin(p) {
      return Math.min(locate(m.access, p).offset, egress(p));
    },
    start(h, show, finish): Transport {
      const { p, canvas } = h;
      const rate = clockRate(h.invalidate);
      let centering = false;
      let after = egress(p) < locate(m.access, p).offset;
      let walk = after ? m.egress! : m.access;
      let moving = false,
        speed = 0,
        stuck = 0,
        loading = false,
        failed = false,
        disposed = false;
      let subway: ReturnType<typeof railTrip> | undefined;
      const toward = () => !after && !!m.rail;
      const underground = () => !!subway?.underground;
      function stop() {
        moving = false;
        speed = stuck = 0;
      }
      function pause() {
        stop();
        centering = false;
        subway?.pause();
      }
      function street() {
        stop();
        subway?.dispose();
        subway = undefined;
        after = true;
        walk = m.egress!;
        h.reset();
        h.invalidate();
      }
      async function prepareStation() {
        if (!m.rail || !m.platforms || loading || subway || disposed) return;
        loading = true;
        failed = false;
        try {
          const { railTrip } = await import("./rail-trip");
          if (disposed || !toward()) return;
          subway = railTrip(h, show, m.rail, m.platforms, m.direction, rate, street);
        } catch {
          failed = true;
          h.notice("车站暂未载入，请重试");
        } finally {
          loading = false;
          h.invalidate();
        }
      }
      function assist() {
        if (moving) {
          stop();
          h.reset();
        } else if (locate(walk, p).offset > 7) h.notice("请先沿小地图回到导航线");
        else moving = true;
        h.invalidate();
      }
      return {
        pause,
        get locked() {
          return underground();
        },
        get underground() {
          return underground();
        },
        get between() {
          return !!subway?.between;
        },
        get cutaway() {
          return subway?.cutaway;
        },
        get station() {
          return underground() ? subway!.station : undefined;
        },
        get height() {
          return subway?.height;
        },
        get moving() {
          return moving || centering || !!subway?.moving;
        },
        prompt() {
          if (underground()) {
            centering = false;
            subway!.prompt();
            return;
          }
          const fix = progress(walk, p);
          canvas.dataset.distance = String(Math.round(fix.remaining));
          canvas.dataset.rate = String(moving ? rate.value : 1);
          if (toward() && fix.remaining < 92 && !subway && !failed) void prepareStation();
          if (fix.close) {
            if (moving && toward() && subway) centering = true;
            stop();
            if (!toward()) {
              finish();
              return;
            }
            if (subway) {
              subway.prompt();
              return;
            }
            show(
              "metro-gate",
              m.platforms![0]!.name + "站",
              failed ? "车站载入失败" : "正在准备站厅",
              failed ? "重试" : "",
              () => void prepareStation(),
            );
            return;
          }
          const info = advice(walk, fix, p);
          const title = toward() ? m.platforms![0]!.name + "站" : "步行到目的地";
          const road = walk.legs[fix.index]!.label.split(" · ")[0]!;
          show(
            toward() ? "metro-access" : "metro-walk",
            title + " · " + metres(fix.remaining),
            fix.offset > 7 ? "已偏离路线" : moving ? road : "可自由行走或跟随导航",
            moving ? "停下" : "带路",
            assist,
            info.heading,
            moving ? rate.label : undefined,
            rate.toggle,
          );
        },
        tick(dt, forward, side) {
          if (underground()) return subway!.tick(dt, forward, side);
          if (forward || side) {
            stop();
            centering = false;
          }
          if (centering && subway?.entranceYaw !== undefined) {
            const turn = delta(subway.entranceYaw - p.yaw);
            h.look(p, clamp(turn, -dt * 3.21, dt * 3.21), clamp(0.036 - p.pitch, -dt, dt));
            if (Math.abs(turn) < 0.02 && Math.abs(0.036 - p.pitch) < 0.02) centering = false;
            return true;
          }
          if (!moving) return false;
          rate.run(dt, true, (seconds) => {
            const q = follow(h, walk, seconds, speed, 3.86, false);
            if (q.close || q.offset > 7) {
              centering = q.close && toward() && !!subway;
              stop();
              return false;
            }
            speed = q.speed;
            stuck = speed > 0.3 && q.distance < 0.08 * seconds ? stuck + seconds : 0;
            if (stuck > 0.84) {
              stop();
              h.notice("请绕开前方障碍，再继续步行");
              return false;
            }
            return true;
          });
          return true;
        },
        draw() {
          subway?.draw();
        },
        dispose() {
          disposed = true;
          subway?.dispose();
          stop();
          delete canvas.dataset.rate;
        },
      };
    },
  };
};
