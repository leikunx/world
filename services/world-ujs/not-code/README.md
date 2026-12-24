# World UJS

[本地数据集管理页与候选地点登记](dataset.md)

Run `bun run --cwd services/world-ujs dev` with Bun 1.4.2 and open http://127.0.0.1:3035/.
Restart after frontend edits. Use `bun run --cwd services/world-ujs build:dev` to build and test.

The overview is a resized WebP from 江苏大学_轻量精修版/01_校内总览.jpg.
It depicts the Xuefu Road campus in Zhenjiang. Some dimensions and road positions are approximate.
Road references include OpenFreeMap © OpenMapTiles © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL).
The [resources folder](../resources/) contains the complete 江苏大学_轻量精修版 source package, including the Blender projects and recording. Open [快速预览.html](../resources/快速预览.html) locally with viewer-data alongside it. The build excludes these originals from dist/client.

The planned hostname is world-ujs.leikunx.com. Nginx serves dist/client and forwards API requests to port 3035.
Production requires BACKEND_VERSION_FILE. No release is implied by the inventory entry.
