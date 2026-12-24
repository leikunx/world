import { add } from "./ui";
export function credits(parent: HTMLElement) {
  const info = add(parent, "details");
  add(info, "summary", "模型与路线 · SpatiaOS");
  const link = (name: string, url: string) => {
    const a = add(info, "a", name);
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.href = url;
  };
  link("SpatiaOS contributors · NJU-Suzhou", "https://github.com/SpatiaOS/NJU-Suzhou");
  add(info, "span", "　");
  link("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/");
  add(
    info,
    "p",
    "原作场景 07 的网格、植被及材质经过分区、简化和实时渲染适配。导览采样自场景 02 与 05。独立项目，未经南京大学背书。地形和通行条件为模型估算，仅供游戏使用。",
  );
  link("分项许可、地形与校训来源", "https://github.com/SpatiaOS/NJU-Suzhou/blob/main/LICENSES.md");
  add(
    info,
    "p",
    "Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA. All rights reserved. Contains modified Copernicus Sentinel data 2026 where indicated.",
  );
}
