// This script is embedded in the offline HTML. No network or storage APIs.
const byId = (id) => document.getElementById(id);
const plates = JSON.parse(byId("plates").textContent);
const select = byId("shot-select");
const preview = (src, label) => {
  byId("zoom-view").src = src;
  byId("zoom-name").textContent = label;
  byId("zoom").showModal();
};
function bindZoom(node) {
  node.tabIndex = 0;
  node.setAttribute("role", "button");
  node.addEventListener("click", () => preview(node.src, node.alt));
  node.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      preview(node.src, node.alt);
    }
  });
}
document.querySelectorAll("img.plate").forEach(bindZoom);
byId("dismiss").onclick = () => byId("zoom").close();
function showPlate() {
  const data = plates[select.value];
  if (!data) return;
  const label = String(data.number).padStart(3, "0") + " · " + data.name;
  byId("caption").textContent = label + "　" + data.note;
  byId("source").src = data.photo;
  byId("observed").src = data.observed;
  byId("source").alt = label + " 实景";
  byId("observed").alt = label + " 游戏";
  byId("citation").textContent = [data.origin, data.date].filter(Boolean).join(" · ");
  byId("pose").textContent =
    data.key +
    " · " +
    data.size.join(" × ") +
    " · 光照 " +
    data.light +
    " · 机位 " +
    data.pose.map((n) => n.toFixed(2)).join(", ");
  byId("checks").replaceChildren(
    ...data.criteria.map((text, index) => {
      const line = document.createElement("span");
      const verdict = data.verdict[index];
      line.className = verdict === "1" ? "good" : "bad";
      line.textContent =
        { 1: "✓ ", 0: "× ", "?": "待查 " }[verdict] +
        ["结构", "材质", "环境"][index] +
        " · " +
        text;
      return line;
    }),
  );
  for (const [id, d] of [
    ["last", -1],
    ["next", 1],
  ]) {
    byId(id).disabled = select.selectedIndex + d < 0 || select.selectedIndex + d >= select.length;
  }
}
function filterGallery(preferred) {
  const prior = preferred || select.value;
  const items = Object.entries(plates).filter(
    ([, p]) =>
      (!byId("gallery-area").value || byId("gallery-area").value === p.zone) &&
      (!byId("gallery-status").value || p.verdict !== "111"),
  );
  select.replaceChildren(
    ...items.map(
      ([key, p]) =>
        new Option(String(p.number).padStart(3, "0") + " · " + p.name + " / " + key, key),
    ),
  );
  if (items.some(([key]) => key === prior)) select.value = prior;
  byId("gallery-count").textContent = items.length + " 组";
  byId("gallery").hidden = !items.length;
  if (items.length) showPlate();
}
byId("gallery-area").onchange = () => filterGallery();
byId("gallery-status").onchange = () => filterGallery();
select.onchange = showPlate;
for (const [id, d] of [
  ["last", -1],
  ["next", 1],
]) {
  byId(id).onclick = () => {
    select.selectedIndex += d;
    showPlate();
  };
}
const locations = [...byId("placedata").children];
function filterPlaces() {
  const query = byId("query").value.trim().toLowerCase();
  const zone = byId("area").value;
  const status = byId("result").value;
  let count = 0;
  for (const row of locations) {
    row.hidden = !!(
      (zone && row.dataset.zone !== zone) ||
      (query && !row.dataset.words.toLowerCase().includes(query)) ||
      (status && !row.dataset.state.split(",").includes(status))
    );
    if (!row.hidden) count++;
  }
  byId("counter").textContent = count + " / " + locations.length + " 处";
}
byId("query").oninput = filterPlaces;
byId("area").onchange = byId("result").onchange = filterPlaces;
byId("reset").onclick = () => {
  for (const id of ["query", "area", "result"]) byId(id).value = "";
  filterPlaces();
};
document.addEventListener("click", (e) => {
  const key = e.target.dataset.shot;
  if (key) {
    byId("gallery-area").value = byId("gallery-status").value = "";
    filterGallery(key);
    byId("comparison").scrollIntoView();
    select.focus({ preventScroll: true });
  }
});
filterPlaces();
filterGallery("core-1");
