/** @jsxImportSource ../../shared/dom */

// Both views use the original PNG for a sharp scan and a long-press save.
// A stale response must not restore a code after the dialog was closed.
function artwork(img: HTMLImageElement, ready: (until: number) => void, unavailable: () => void) {
  let request: AbortController | undefined;
  let url = "",
    deadline = 0;
  let timer: number | undefined;
  function clear() {
    request?.abort();
    request = undefined;
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", check);
    window.removeEventListener("pageshow", check);
    img.removeAttribute("src");
    if (url) URL.revokeObjectURL(url);
    url = "";
  }
  function expire() {
    clear();
    unavailable();
  }
  function check() {
    if (Date.now() >= deadline) expire();
  }
  async function load() {
    clear();
    const token = (request = new AbortController());
    const start = Date.now();
    timer = window.setTimeout(expire, 6500);
    try {
      const response = await fetch("/api/player-group", {
        cache: "no-store",
        credentials: "omit",
        signal: token.signal,
      });
      const life = Number(response.headers.get("X-Group-TTL"));
      const until = Number(response.headers.get("X-Group-Expires"));
      if (token.signal.aborted) return;
      if (
        response.status !== 200 ||
        response.headers.get("Content-Type") !== "image/png" ||
        !(life > 0 && life <= 7 * 86400000) ||
        !Number.isSafeInteger(until) ||
        until <= 0
      )
        return expire();
      const blob = await response.blob();
      if (token.signal.aborted) return;
      img.src = url = URL.createObjectURL(blob);
      await img.decode();
      if (token.signal.aborted) return;
      deadline = start + life;
      const remaining = deadline - Date.now();
      if (remaining <= 0) return expire();
      clearTimeout(timer);
      timer = window.setTimeout(expire, remaining);
      document.addEventListener("visibilitychange", check);
      window.addEventListener("pageshow", check);
      ready(until);
    } catch {
      if (!token.signal.aborted) expire();
    }
  }
  return { load, clear };
}

export function attachInvitation(button: HTMLButtonElement) {
  const code = artwork(
    button.querySelector("img")!,
    () => (button.hidden = false),
    () => (button.hidden = true),
  );
  button.onclick = openPlayerGroup;
  return {
    show: () => void code.load(),
    hide() {
      button.hidden = true;
      code.clear();
    },
  };
}

export function openPlayerGroup() {
  if (document.getElementById("playerGroup")) return;
  const dialog = (
    <dialog id="playerGroup" aria-labelledby="groupTitle">
      <button type="button" id="closePlayerGroup" aria-label="关闭群二维码" autofocus>
        ×
      </button>
      <div className="groupIntro">
        <h2 id="groupTitle">玩家共创群</h2>
        <p>厦大漫游-AI游戏玩家共创</p>
      </div>
      <p role="status">正在获取群二维码…</p>
      <img alt="厦大漫游玩家共创群微信二维码" hidden />
      <div className="groupSave" hidden>
        <strong>用微信扫一扫，分享你的反馈和建议</strong>
        <p>同一部手机可长按保存或截图，再用微信「扫一扫」从相册识别。</p>
        <a id="saveGroupCode" download="厦大漫游-玩家共创群.png">
          保存二维码
        </a>
        <small />
      </div>
    </dialog>
  ) as HTMLDialogElement;
  const status = dialog.querySelector<HTMLElement>('[role="status"]')!;
  const img = dialog.querySelector("img")!;
  const download = dialog.querySelector("a")!;
  const actions = dialog.querySelector<HTMLElement>(".groupSave")!;
  const code = artwork(
    img,
    (until) => {
      status.hidden = true;
      actions.hidden = img.hidden = false;
      download.href = img.src;
      const date = new Intl.DateTimeFormat("zh-CN", {
        timeZone: "Asia/Shanghai",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(until);
      dialog.querySelector("small")!.textContent = "有效期至 " + date + "（北京时间）";
    },
    () => {
      actions.hidden = img.hidden = true;
      download.removeAttribute("href");
      status.textContent = "群二维码暂时不可用，你仍可在游戏里提交反馈。";
      status.hidden = false;
    },
  );
  dialog.querySelector("button")!.onclick = () => dialog.close();
  dialog.onclose = () => {
    code.clear();
    dialog.remove();
  };
  document.body.append(dialog);
  dialog.showModal();
  void code.load();
}
