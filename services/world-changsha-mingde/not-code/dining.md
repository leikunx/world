# 膳食堂的两条参观路线

[从成德楼教室沿风雨长廊步行去生日角](https://world-changsha-mingde.leikunx.com/?place=covered-walk)。途中按 G 可以暂停或继续，手动移动可结束带路。两处用餐区也可以从下列入口直接进入。

## 学生食堂 `?place=student-dining`

从宿舍西侧的[风雨长廊](hall-access.md#从教学区沿长廊去生活区)往南走，到食堂前向西转，沿檐下走到红底金字的北门。穿过玻璃门左转，沿窗边走到两张白色圆桌旁。桌上有花束，近处放着一碗生日面。也可从[窗边生日角](https://world-changsha-mingde.leikunx.com/?place=birthday&view=first)进入用餐区。走到取餐台，正对过道的是蓝边白底的「低油低盐窗口」。左侧营养健康角里有资料架和机械秤，右侧屏幕列出三层的供餐方式。

## 教师食堂 `?place=staff-dining`

从学生食堂出来，沿楼外绕到西侧，找绿底金字的门牌。这里摆着木色圆桌和靠背椅，桌上方悬着吊灯。两个用餐区各有出入口，在室内不能互通。都可以走到窗口前、绕到桌边，再原路退出。漫游只开放首层用餐区，取餐台后方和楼上无法进入。

## 资料与推定

2026 年 12 月 24 日复核了书香路校区的公开资料。

- [校方《学生生日角》](http://www.mdzx.net/mdgk/xyfg/content_17908)的照片里有窗边白布圆桌、橙色坐垫和黑色扇形椅背、花束、高盆栽、立式空调及带气球装饰的背景墙。游戏中的[生日角](../source-code/frontend-web-ux/src/birthday.ts)按这些线索重新建模，墙画为原创。图中没有可用来定位楼层和朝向的标志。
- [长沙晚报网《长沙市明德中学》](https://www.icswb.com/h/105518/20230625/819809.html)（2023 年 6 月 25 日）的第七节明确提及「明德学生食堂」，文末列出长沙市天心区书香路 448 号。文中还可核对创校年份 1903 年和校训「坚苦真诚」。侧墙的钟楼、拱廊和校训图案为项目原创。
- [长沙晚报网 2025 年 6 月 17 日的学校介绍](https://www.icswb.com/h/106859/20250627/932236.html)写明「食堂共有三层」，并提到「生日角」。[早期设计说明](https://m.zuodaoyun.com/photo/show-533.html)列出的四层指生活服务中心。无法确认当年的生活服务中心与今天的膳食堂是否完全重合。
- [红网市场监管频道](https://scjg.rednet.cn/content/646043/52/16290428.html)和[长沙晚报的报道](https://m.sohu.com/a/1063320661_392415/)提到免费生日面、营养健康角、电视屏和分层供餐。两篇报道有共同撰稿人。一楼供应大众套餐，二楼有粉面、包点和盖码饭，三楼为称重自助。游戏用[首层指示屏](../source-code/frontend-web-ux/src/dining-displays.ts)展示这些信息。楼梯位置和上楼路线仍待核实，楼上两层仅表现外观。
- [红网时刻 2025 年 5 月 14 日的报道](https://moment.rednet.cn/content/646949/58/14955803.html)提到天心区明德中学的低油低盐窗口。[窗口照片](https://imgs.rednet.cn/data/24/IMAGE_TENANT_LIB/IMAGE/7005863/2025/5/14/f351f723caab4ecda7cfa28c11aa68cc.png)可见绿色圆形编号、蓝白标牌、玻璃隔断和不锈钢餐盘。报道没有给出门牌地址或楼层，照片仅用于参考材质和标牌样式。
- [膳食堂轮廓](https://www.openstreetmap.org/way/470178178)的东北角与[风雨长廊](https://www.openstreetmap.org/way/470178185)共用一个地图节点。沿东墙还有[庭院步道](https://www.openstreetmap.org/way/470178232)和[南侧支路](https://www.openstreetmap.org/way/470178234)接入。地图没有标出具体门位。`level=3` 表示地图要素所在层级，不能据此确定建筑总层数。地图数据 © OpenStreetMap contributors，遵循 [ODbL](https://www.openstreetmap.org/copyright)。

学校介绍提到教师陪餐，未说明教师是否有独立餐厅。把两个用餐区都设在首层、学生区朝北、教师区朝西，是为了让访客方便地分别参观。生日角的桌位和面碗样式、健康角和电视屏的位置、取餐窗口的数量与排列、各处门牌和室内格局均为场景设计。新闻照片没有打包到服务中。

## 模型与验证

[平面参数](../source-code/frontend-web-ux/src/dining-plan.ts)统一给出入口坐标、地坪、柱位、桌椅范围和窗口前沿。[首层外壳](../source-code/frontend-web-ux/src/dining.ts)和[室内构件](../source-code/frontend-web-ux/src/dining-interior.ts)复用 [Sculta 建筑构件](../models/architecture.sculta)。门前铺地和首层地面顶标高分别为 0.12 米与 0.21 米。学生区设 30 组连体桌凳和两张八人圆桌，教师区设 12 张四人圆桌，两端分别布置取用和回收餐具的设施。漫游接近楼体或在室内读档时才载入室内陈设。触屏设备减少桌脚和餐具小件，保留同一组碰撞边界。

在服务目录可运行以下测试。

```sh
bun test source-code/frontend-web-ux/tests/{dining,corridors,walk,campus}.test.ts
bun run test:e2e dining.e2e.ts
```

[构件测试](../source-code/frontend-web-ux/tests/dining.test.ts)核对两档精度下的落脚面、门洞净高、桌椅与取餐台碰撞，检查生日角陈设是否落在指定桌面内，以及从膳食堂原有三个地图落点能否走入两个餐厅。[浏览器测试](../source-code/frontend-web-ux/tests/dining.e2e.ts)覆盖键盘进出、室内刷新、触屏摇杆、室内起飞限制和关闭预取后的按需加载。
