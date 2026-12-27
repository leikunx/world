import { downloadWardrobePhoto, type WardrobePhotoId } from "./wardrobe-album";

export function wardrobePhotoReview(
  id: WardrobePhotoId,
  restored: boolean,
  still?: HTMLCanvasElement,
) {
  const element = document.createElement("section");
  element.className = "wardrobePhotoReview";
  element.innerHTML = `
    <div class="wardrobePhotoViewport" tabindex="-1">
      <button type="button" data-camera-enlarge aria-label="放大照片" aria-pressed="false">
        <img data-camera-original alt="取景原图" hidden>
      </button>
    </div>
    <span class="wardrobePhotoZoomHint" aria-hidden="true" hidden>点按照片放大</span>
    <p class="wardrobeCameraMeter" role="status"></p>
    <div class="wardrobeCameraReview">
      <button type="button" ${restored ? "data-camera-retake" : "data-camera-retry"}>${restored ? "重新取景" : "重拍"}</button>
      <button type="button" data-camera-download disabled>下载原图</button>
      <button type="button" data-camera-confirm class="wardrobeCameraPrimary" ${restored ? "hidden" : ""} disabled>确认照片</button>
    </div>`;
  const viewport = element.querySelector<HTMLElement>(".wardrobePhotoViewport")!;
  const enlarge = element.querySelector<HTMLButtonElement>("[data-camera-enlarge]")!;
  const image = element.querySelector<HTMLImageElement>("[data-camera-original]")!;
  const hint = element.querySelector<HTMLElement>(".wardrobePhotoZoomHint")!;
  const status = element.querySelector<HTMLElement>("[role=status]")!;
  const retry = element.querySelector<HTMLButtonElement>(
    restored ? "[data-camera-retake]" : "[data-camera-retry]",
  )!;
  const download = element.querySelector<HTMLButtonElement>("[data-camera-download]")!;
  const confirm = element.querySelector<HTMLButtonElement>("[data-camera-confirm]")!;
  let url: string | undefined;

  if (still) enlarge.prepend(still);
  viewport.hidden = hint.hidden = !still;
  enlarge.onclick = () => {
    const zoom = enlarge.getAttribute("aria-pressed") !== "true";
    enlarge.setAttribute("aria-pressed", String(zoom));
    enlarge.setAttribute("aria-label", zoom ? "查看全图" : "放大照片");
    hint.textContent = zoom ? "点按照片查看全图" : "点按照片放大";
    viewport.tabIndex = zoom ? 0 : -1;
    viewport.scrollTo(
      zoom ? (viewport.scrollWidth - viewport.clientWidth) / 2 : 0,
      zoom ? (viewport.scrollHeight - viewport.clientHeight) / 2 : 0,
    );
  };

  return {
    element,
    status,
    retry,
    confirm,
    show(blob: Blob) {
      url = URL.createObjectURL(blob);
      image.src = url;
      image.hidden = false;
      viewport.hidden = hint.hidden = false;
      still?.remove();
      download.disabled = false;
      download.onclick = () => {
        try {
          downloadWardrobePhoto(id, blob);
        } catch {
          status.textContent = "暂时无法下载原图，请重试。";
        }
      };
    },
    dispose() {
      if (url) URL.revokeObjectURL(url);
      element.remove();
    },
  };
}
