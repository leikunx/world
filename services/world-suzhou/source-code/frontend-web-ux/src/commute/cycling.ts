import { clamp } from "../geography";
import { advice, delta, itinerary, locate } from "./routes";
import { cyclePlan } from "./cycle-route";
import { clockRate, follow, progress, type Planner, type Transport } from "./alternative";
import { metres } from "./directions";
import type { bicycle } from "./bicycle";

export const cycling: Planner = (to, from) => {
  const path = itinerary(cyclePlan(to, from));
  return {
    mode: "cycle",
    path,
    label: metres(path.total),
    rejoin(p) {
      return locate(path, p).offset;
    },
    start(h, show, finish): Transport {
      const { p, canvas } = h;
      let bike: ReturnType<typeof bicycle> | undefined;
      let loading = false,
        disposed = false,
        assisted = true,
        cruise = false;
      let speed = 0,
        blocked = 0;
      const rate = clockRate(h.invalidate);
      function pause() {
        cruise = false;
        speed = blocked = 0;
      }
      function dismount() {
        pause();
        h.reset();
        bike?.dispose();
        bike = undefined;
        canvas.dataset.travel = "walk";
        delete canvas.dataset.rate;
        delete document.documentElement.dataset.riding;
        h.invalidate();
      }
      async function board() {
        if (loading || disposed || bike) return;
        loading = true;
        h.reset();
        h.invalidate();
        try {
          const { bicycle } = await import("./bicycle");
          if (disposed || !h.active()) return;
          bike = bicycle(h);
          assisted = true;
          canvas.dataset.travel = "cycle";
          document.documentElement.dataset.riding = "cycle";
        } catch {
          h.notice("单车暂时无法载入，请重试");
        } finally {
          loading = false;
          h.invalidate();
        }
      }
      function toggle() {
        if (cruise) {
          pause();
          h.reset();
        } else if (locate(path, p).offset > 7) h.notice("请沿小地图回到骑行线");
        else {
          assisted = true;
          cruise = true;
          blocked = 0;
        }
        h.invalidate();
      }
      function stop() {
        const end = progress(path, p).close;
        dismount();
        if (end) finish();
      }
      return {
        pause,
        get locked() {
          return !!bike || loading;
        },
        get moving() {
          return cruise || speed > 0;
        },
        tick(dt, forward, side, fast) {
          if (!bike) return loading;
          if (Math.abs(side) > 0.21 || forward < 0) cruise = assisted = false;
          const fixing = assisted && (cruise || forward > 0);
          rate.run(dt, cruise, (seconds) => {
            const before = p.yaw;
            let distance = 0;
            if (fixing) {
              const state = follow(
                h,
                path,
                seconds,
                speed,
                cruise ? 7.4 : (fast ? 8.42 : 6.15) * Math.min(1, forward),
                true,
              );
              if (state.close) {
                pause();
                return false;
              }
              if (state.offset > 7) {
                pause();
                assisted = false;
                h.notice("已偏离骑行线，可手动转向");
                return false;
              }
              speed = state.speed;
              distance = state.distance;
            } else {
              const demand = clamp(forward, 0, 1) * (fast ? 8.42 : 6.15);
              speed += clamp(demand - speed, -seconds * (forward < 0 ? 7 : 2.5), seconds * 1.88);
              h.look(p, clamp(side, -1, 1) * seconds * 1.73, 0);
              const x = p.x,
                z = p.z;
              if (speed > 0) h.move(p, 1, 0, speed * seconds);
              distance = Math.hypot(p.x - x, p.z - z);
            }
            bike!.move(
              distance,
              clamp(delta(p.yaw - before) / seconds, -1, 1) * Math.min(speed * 0.032, 0.15),
              seconds,
            );
            blocked = speed > 0.42 && distance < seconds * 0.08 ? blocked + seconds : 0;
            if (blocked > 0.66) {
              pause();
              assisted = false;
              h.notice("前方有障碍，请手动绕行");
              return false;
            }
            return true;
          });
          return true;
        },
        prompt() {
          const fix = progress(path, p);
          const a = advice(path, fix, p);
          canvas.dataset.distance = String(Math.round(fix.remaining));
          if (!bike) {
            if (fix.close) {
              finish();
              return;
            }
            show(
              "cycle-board",
              "单车 · " + metres(fix.remaining),
              loading ? "正在准备单车" : "经地面道路和慢行桥",
              loading ? "" : "骑单车",
              () => void board(),
              a.heading,
            );
            return;
          }
          if (fix.close && speed < 0.1) {
            show("cycle-park", "到达停放点", "停好单车，继续步行", "下车", stop);
            return;
          }
          const name = path.legs[fix.index]!.label.split(" · ")[0]!;
          const hint = cruise ? "骑行中" : assisted ? "向前骑行" : "手动骑行";
          canvas.dataset.rate = String(cruise ? rate.value : 1);
          show(
            "cycle",
            name + " · " + metres(fix.remaining),
            hint + " · " + Math.round(speed * 3.6) + " km/h",
            cruise ? "暂停" : assisted ? "领骑" : "恢复领骑",
            toggle,
            a.heading,
            cruise ? rate.label : "下车",
            cruise ? rate.toggle : stop,
          );
        },
        draw(camera) {
          bike?.draw(camera);
        },
        dispose() {
          disposed = true;
          dismount();
        },
      };
    },
  };
};
