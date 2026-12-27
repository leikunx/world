import {
  forgetMailboxPhoto,
  recentMailboxPhoto,
  type MailboxPhoto,
  type MailboxTarget,
} from "./mailbox-capture";
import {
  readMailboxCard,
  removeMailboxCard,
  saveMailboxCard,
  type MailboxCard,
} from "./mailbox-store";
import "./mailbox.css";

let draft: { id: string; note: string } | undefined;

export function openMailbox(revisit: (target: MailboxTarget) => void, opener?: HTMLElement) {
  if (document.getElementById("mailboxDialog")) return;
  const origin = opener ?? document.activeElement;
  const dialog = document.createElement("dialog");
  dialog.id = "mailboxDialog";
  dialog.setAttribute("aria-labelledby", "mailboxTitle");
  dialog.setAttribute("aria-describedby", "mailboxLocal");
  dialog.innerHTML = `
    <div class="mailbox-heading">
      <h2 id="mailboxTitle">厦大信箱</h2>
      <button type="button" id="mailboxClose" autofocus>关闭</button>
    </div>
    <p id="mailboxLocal">明信片仅保存在此浏览器。</p>
    <figure id="mailboxPicture" hidden>
      <img id="mailboxImage" alt="">
      <figcaption><span id="mailboxPlace"></span><time id="mailboxDate"></time></figcaption>
    </figure>
    <form id="mailboxCompose" hidden>
      <label for="mailboxNote">给未来的自己（可选）</label>
      <input id="mailboxNote" maxlength="120" autocomplete="off">
      <div class="mailbox-actions"><button type="submit" id="mailboxSave">保存明信片</button></div>
    </form>
    <p id="mailboxMessage" hidden></p>
    <div id="mailboxReview" class="mailbox-actions" hidden>
      <button type="button" id="mailboxRemove">删除</button>
      <button type="button" id="mailboxRevisit">步行重访</button>
    </div>
    <div id="mailboxConfirm" hidden>
      <p>删除这张明信片？</p>
      <div class="mailbox-actions">
        <button type="button" id="mailboxKeep">取消</button>
        <button type="button" id="mailboxDelete">确认删除</button>
      </div>
    </div>
    <p id="mailboxStatus" role="status">正在读取信箱…</p>
    <button type="button" id="mailboxRetry" hidden>重试读取</button>`;
  const get = <E extends HTMLElement = HTMLElement>(id: string) => dialog.querySelector<E>(id)!;
  const close = get<HTMLButtonElement>("#mailboxClose");
  const picture = get("#mailboxPicture");
  const image = get<HTMLImageElement>("#mailboxImage");
  const place = get("#mailboxPlace");
  const date = get<HTMLTimeElement>("#mailboxDate");
  const compose = get<HTMLFormElement>("#mailboxCompose");
  const note = get<HTMLInputElement>("#mailboxNote");
  const save = get<HTMLButtonElement>("#mailboxSave");
  const message = get("#mailboxMessage");
  const review = get("#mailboxReview");
  const remove = get<HTMLButtonElement>("#mailboxRemove");
  const directions = get<HTMLButtonElement>("#mailboxRevisit");
  const confirmation = get("#mailboxConfirm");
  const keep = get<HTMLButtonElement>("#mailboxKeep");
  const erase = get<HTMLButtonElement>("#mailboxDelete");
  const status = get("#mailboxStatus");
  const retry = get<HTMLButtonElement>("#mailboxRetry");
  let card: MailboxCard | undefined;
  let photo: MailboxPhoto | undefined;
  let url: string | undefined;

  function clearImage() {
    if (url) URL.revokeObjectURL(url);
    url = undefined;
    image.removeAttribute("src");
  }

  function showCard() {
    const next = card ?? recentMailboxPhoto();
    if (next?.id !== photo?.id) {
      clearImage();
      if (next) {
        url = URL.createObjectURL(next.image);
        image.src = url;
        image.alt = next.target.name + "的取景照片";
        place.textContent = next.target.name;
        const taken = new Date(next.at);
        date.dateTime = taken.toISOString();
        date.textContent = taken.toLocaleDateString("zh-CN");
      }
    }
    photo = next;
    picture.hidden = !photo;
    compose.hidden = !photo || !!card;
    review.hidden = !card;
    confirmation.hidden = true;
    message.textContent = card?.note ?? "";
    message.hidden = !card?.note;
    note.value = photo && draft?.id === photo.id ? draft.note : "";
  }

  async function load() {
    retry.hidden = true;
    status.textContent = "正在读取信箱…";
    try {
      card = await readMailboxCard();
    } catch {
      if (dialog.open) {
        status.textContent = "无法读取此浏览器的信箱。";
        retry.hidden = false;
      }
      return;
    }
    if (!dialog.open) return;
    showCard();
    status.textContent = photo
      ? ""
      : "在「校园取景」保存一张可步行重访的照片，回来留给未来的自己。";
  }

  note.oninput = () => {
    if (photo) draft = { id: photo.id, note: note.value };
  };
  compose.onsubmit = async (event) => {
    event.preventDefault();
    if (!photo || card || save.disabled) return;
    const entry = { ...photo, note: note.value.trim() };
    const edit = draft;
    save.disabled = note.disabled = true;
    status.textContent = "正在保存明信片…";
    try {
      await saveMailboxCard(entry);
    } catch (error) {
      if (dialog.open) {
        status.textContent =
          error instanceof DOMException && error.name === "ConstraintError"
            ? "信箱里已有明信片。重新打开信箱可查看。"
            : "明信片未保存。请检查浏览器的存储空间或权限后重试。";
        save.disabled = note.disabled = false;
      }
      return;
    }
    if (draft === edit) draft = undefined;
    if (!dialog.open) return;
    save.disabled = note.disabled = false;
    card = entry;
    showCard();
    status.textContent = "明信片已保存。";
    directions.focus();
  };

  remove.onclick = () => {
    review.hidden = true;
    confirmation.hidden = false;
    status.textContent = "";
    keep.focus();
  };
  keep.onclick = () => {
    confirmation.hidden = true;
    review.hidden = false;
    status.textContent = "";
    remove.focus();
  };
  erase.onclick = async () => {
    if (!card || erase.disabled) return;
    const id = card.id;
    erase.disabled = keep.disabled = true;
    status.textContent = "正在删除明信片…";
    try {
      await removeMailboxCard(id);
    } catch {
      if (dialog.open) {
        status.textContent = "无法删除明信片，请重试。";
        erase.disabled = keep.disabled = false;
      }
      return;
    }
    forgetMailboxPhoto(id);
    if (!dialog.open) return;
    card = undefined;
    erase.disabled = keep.disabled = false;
    showCard();
    status.textContent = "明信片已删除。";
    close.focus();
  };
  directions.onclick = () => {
    if (!card) return;
    const target = card.target;
    dialog.close();
    revisit(target);
  };
  close.onclick = () => dialog.close();
  retry.onclick = () => void load();
  dialog.addEventListener("close", () => {
    clearImage();
    dialog.remove();
    if (origin instanceof HTMLElement && origin.isConnected && origin.getClientRects().length)
      origin.focus({ preventScroll: true });
  });
  document.body.append(dialog);
  dialog.showModal();
  void load();
}
