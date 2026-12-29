import type { Passport, Progress } from "../../../../backend-service/accounts";
import type { SaveData } from "../../../../backend-service/save";
import { savedNickname } from "../../startup/nickname";
import { AccountError, accountRequest, isAccount } from "./account-api";
import { loginKey, loginMarker } from "./account-state";
import type { Cloud } from "./cloud-saves";
import "./account-panel.css";

// Mobile Safari keeps the layout viewport behind the keyboard. Let the
// dialog scroll in the visible portion without moving the world underneath.
function fitKeyboard(dialog: HTMLDialogElement) {
  const viewport = window.visualViewport;
  if (!viewport) return;
  const controller = new AbortController();
  const { signal } = controller;
  const fit = () => {
    const typing = viewport.scale <= 1.01 && innerHeight - viewport.height > 70;
    dialog.toggleAttribute("data-keyboard", typing);
    if (!typing) return;
    dialog.style.setProperty("--account-top", viewport.offsetTop + 4 + "px");
    dialog.style.setProperty("--account-height", Math.max(0, viewport.height - 8) + "px");
    const input = document.activeElement;
    if (!(input instanceof HTMLInputElement) || !dialog.contains(input)) return;
    const field = input.getBoundingClientRect();
    const box = dialog.getBoundingClientRect();
    if (field.top < box.top + 4 || field.bottom > box.bottom - 4)
      dialog.scrollTop += (field.top + field.bottom - box.top - box.bottom) / 2;
  };
  viewport.addEventListener("resize", fit, { signal });
  viewport.addEventListener("scroll", fit, { signal });
  dialog.addEventListener("focusin", fit, { signal });
  dialog.addEventListener("close", () => controller.abort(), { once: true });
  fit();
}

function panel(onClose?: () => void) {
  const dialog = document.createElement("dialog");
  dialog.id = "accountPanel";
  dialog.setAttribute("aria-labelledby", "acTitle");
  dialog.innerHTML = `
    <header><span>厦大漫游</span>
    <button type="button" aria-label="关闭账号面板">×</button></header>
    <h2 id="acTitle"></h2>
    <p class="ac-lead"></p>
    <div class="ac-body"></div>
    <p class="ac-result" role="status"></p>`;
  const close = dialog.querySelector("button")!;
  const title = dialog.querySelector("h2")!;
  const lead = dialog.querySelector<HTMLElement>(".ac-lead")!;
  const body = dialog.querySelector<HTMLElement>(".ac-body")!;
  const result = dialog.querySelector<HTMLElement>(".ac-result")!;
  let busy = false;
  close.onclick = () => dialog.close();
  dialog.oncancel = (event) => {
    if (busy) event.preventDefault();
  };
  dialog.onclose = () => {
    dialog.remove();
    onClose?.();
  };
  for (const key of ["keydown", "keyup"])
    dialog.addEventListener(key, (event) => event.stopPropagation());
  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    busy = true;
    close.disabled = true;
    body.inert = true;
    result.textContent = "正在连接…";
    try {
      await action();
    } catch (error) {
      result.textContent =
        error instanceof AccountError ? error.message : "暂时无法连接，请稍后再试。";
    } finally {
      busy = body.inert = close.disabled = false;
    }
  };
  document.body.append(dialog);
  return { dialog, title, lead, body, result, run };
}

function fromGuest(snapshot: () => SaveData): Progress {
  const nickname = savedNickname();
  if (!nickname) throw new AccountError("请先确认游戏昵称。", 400);
  const book: Passport = JSON.parse(
    localStorage.getItem("siming.passport.v1") ?? '{"marks":[],"title":"","color":0}',
  );
  const marks = (book.marks ?? []).map(({ site, at, together, name }) => ({
    site,
    at,
    together: !!together,
    name,
  }));
  return {
    state: snapshot(),
    nickname,
    passport: { marks, title: book.title ?? "", color: book.color ?? 0, paddle: book.paddle },
  };
}

export function signIn(snapshot?: () => SaveData, onClose?: () => void) {
  if (document.getElementById("accountPanel")) return;
  const { dialog, title, lead, body, result, run } = panel(onClose);
  body.innerHTML = `
    <form>
      <label>账号<input name="username" autocomplete="username" autocapitalize="none"
        placeholder="汉字、字母、数字、_ 或 -" spellcheck="false" required maxlength="48"></label>
      <label>密码<input name="password" type="password" autocomplete="current-password"
        placeholder="10–128 个字符" required maxlength="256"></label>
      <label hidden>确认密码<input name="repeat" type="password" autocomplete="new-password"
        placeholder="再输入一次密码" maxlength="256"></label>
      <p class="ac-detail"></p>
      <button type="submit" class="ac-primary"></button>
      <button type="button" class="ac-switch"></button>
    </form>`;
  const form = body.querySelector("form")!;
  const [username, password, repeat] = form.querySelectorAll("input");
  // Opening the keyboard on first tap can cover the registration switch.
  const touch = matchMedia("(pointer: coarse)").matches;
  const initial = touch ? title : username!;
  if (touch) title.tabIndex = -1;
  initial.autofocus = true;
  const description = form.querySelector("p")!;
  const submit = form.querySelector<HTMLButtonElement>(".ac-primary")!;
  const toggle = form.querySelector<HTMLButtonElement>(".ac-switch")!;
  let register = false;
  function display() {
    title.textContent = register ? "注册账号" : "登录账号";
    lead.textContent = register
      ? "将当前角色、位置、座驾和打卡护照复制到新账号。保留本机游客进度。"
      : "换一台设备，也能从上次停下的地方继续。";
    repeat!.parentElement!.hidden = !register;
    repeat!.required = register;
    password!.autocomplete = register ? "new-password" : "current-password";
    password!.value = repeat!.value = "";
    description.textContent = register
      ? "账号与公开昵称分开，长度 3–24 个字符。请妥善保存密码，暂不支持找回。相册和聊天内容不会上传到存档。"
      : snapshot
        ? "游客进度在本机单独保留，退出账号即可恢复。"
        : "还没有账号？先用昵称进入游戏，再到菜单里注册。";
    submit.textContent = register ? "注册并保存当前进度" : "登录并继续";
    toggle.hidden = !snapshot;
    toggle.textContent = register ? "已有账号？返回登录" : "没有账号？注册新账号";
    result.textContent = "";
  }
  toggle.onclick = () => {
    register = !register;
    display();
    initial.focus();
    dialog.scrollTop = 0;
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    if (register && password!.value !== repeat!.value) {
      result.textContent = "两次密码不一致，请重新输入。";
      repeat!.focus();
      return;
    }
    void run(async () => {
      if (loginMarker()) throw new AccountError("已有账号待同步，请刷新后重试。", 409);
      try {
        localStorage.setItem(loginKey + ":check", "1");
        localStorage.removeItem(loginKey + ":check");
      } catch {
        throw new AccountError("请允许浏览器使用本地存储后再登录。", 400);
      }
      const data = {
        username: username!.value.trim(),
        password: password!.value,
        ...(register && snapshot ? fromGuest(snapshot) : {}),
      };
      const account = await accountRequest(register ? "/register" : "/login", data);
      password!.value = repeat!.value = "";
      if (!isAccount(account)) throw new AccountError("暂时无法打开此版本的进度。", 400);
      localStorage.setItem(loginKey, account.context);
      result.textContent = "正在载入账号进度…";
      location.reload();
    });
  };
  display();
  dialog.showModal();
  if (touch) fitKeyboard(dialog);
}

export function manage(cloud: Cloud) {
  if (document.getElementById("accountPanel")) return;
  const { dialog, title, lead, body, result, run } = panel();
  function action(text: string, task: () => void, primary = false) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    if (primary) button.className = "ac-primary";
    button.onclick = task;
    body.append(button);
  }
  function display() {
    body.replaceChildren();
    result.textContent = "";
    const conflict = cloud.conflict();
    const login = cloud.account;
    title.textContent = conflict ? "两台设备的进度不同" : "我的账号";
    lead.textContent = "账号 " + login.username + "　·　昵称 " + login.nickname;
    const note = document.createElement("p");
    note.className = "ac-detail";
    body.append(note);
    note.textContent = cloud.status();
    if (cloud.frozen()) {
      action("刷新并重新读取", () => location.reload(), true);
      return;
    }
    const load = () => {
      note.textContent = "载入云端后，此设备尚未同步的进度将被替换。";
      body.replaceChildren(note);
      action(
        "确认读取云端",
        () =>
          void run(async () => {
            if (!(await cloud.loadRemote())) display();
          }),
        true,
      );
      action("返回", display);
    };
    const draft = cloud.draft();
    if (draft && !conflict) {
      note.textContent = "本次从云端开始。此设备还有一份未同步的进度，未自动覆盖云端。";
      action("恢复本机未同步进度", () => {
        const revision = login.revision;
        note.textContent = "将用本机未同步的进度替换当前云端版本。如果云端再次更新，此操作会停止。";
        body.replaceChildren(note);
        action(
          "确认恢复本机进度",
          () =>
            void run(async () => {
              if (!(await cloud.replaceRemote(revision))) display();
            }),
          true,
        );
        action("返回", display);
      });
    }
    if (conflict) {
      note.textContent =
        "云端更新于 " +
        new Date(conflict.updated).toLocaleString() +
        "。当前进度已暂存在此设备。请选择要继续的版本。";
      action("读取云端进度", load, true);
      action("保留此设备的进度", () => {
        note.textContent =
          "将用此处的角色、位置和护照替换上述云端版本。若其他设备又有保存，会再次提示。";
        body.replaceChildren(note);
        action(
          "确认替换云端",
          () =>
            void run(async () => {
              await cloud.replaceRemote(conflict.revision);
              display();
            }),
          true,
        );
        action("返回", display);
      });
      return;
    }
    action(
      "同步当前进度",
      () =>
        void run(async () => {
          await cloud.flush(true);
          display();
        }),
      true,
    );
    action("读取云端进度", load);
    action(
      "退出登录，回到游客模式",
      () =>
        void run(async () => {
          if (!(await cloud.signOut())) {
            display();
            result.textContent = "进度尚未同步，暂未退出。";
          }
        }),
    );
  }
  display();
  dialog.showModal();
}
