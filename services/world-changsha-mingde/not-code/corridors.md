# 书香路校区的外廊与门厅

在地图里选「教学内院」。从院中向南，跨过两道低踏步走到乐诚堂中翼檐下。向东沿外廊走，过最后一扇教室门，在钟楼后的架空层右转可到南院。回到东广场，图书馆和四箴堂的正门各有三阶。可以穿过两道敞开的玻璃门，进入图书馆的阅览区或四箴堂的展廊，再原路出来。

## 从成德楼走到学生食堂

打开[风雨长廊导览](https://world-changsha-mingde.leikunx.com/?place=covered-walk)，也可以在校园地图里选「风雨长廊」后点「从教室沿长廊走到食堂」，或在鸟瞰图的楼层面板里选膳食堂，再点「沿廊去食堂」。导览从成德楼一层的教室起步，经过钟楼后方和学生宿舍西侧，最后停在学生食堂的[生日角](dining.md)。模型里的[步行路线](../source-code/frontend-web-ux/src/covered-tour.ts)长约 294 米。右下角箭头指向下个转弯，显示的距离包括后续路段。

按 G 暂停和继续，按 V 切换视角。手动移动会结束带路。中途刷新会留在当前地点，可以自己继续走。向南走时，图书馆在第一段长廊左侧。过钟楼后，走东侧支廊可到四箴堂。两栋楼都可以从长廊进门，穿过一层，再从东广场一侧出来。

[新湖南 2022 年校园报道](https://m.voc.com.cn/xhn/news/202206/16721081.html)列出了长廊连接的六处地点。[长沙晚报网 2025 年学校介绍](https://www.icswb.com/h/106859/20250627/932236.html)提到教学楼到宿舍、食堂的全程遮雨通路。[平面](../source-code/frontend-web-ux/src/covered-plan.ts)参考两段地图轮廓。短檐、侧门、柱距、宿舍间的穿行位置及教室起点均为推定。具体取舍见[首层通道](hall-access.md#从教学区沿长廊去生活区)。

## 原型与取舍

2026 年 12 月 22 日和 23 日核对书香路校区的公开图像。网页标注的年份只说明资料年代。拍摄日期、门窗尺寸和逐间用途未经实地确认。照片仅作观察参考，网页未打包这些图片。

- [长沙晚报网，2023 年学校介绍](https://www.icswb.com/h/105518/20230625/819809.html)可见红砖廊柱、浅色横梁、顶灯、题板及两边的石凳。风雨长廊保留这些构件，南段东侧与宿舍外廊重合的三个开间留出通路。
- [学习力，校区介绍](http://www.xuexili.com/gaozhong/102651.html)的庭院图可见砖色栏墙、水平扶手、灰色柱列和后退的墙面。[读书鸟，2023 年校园图](https://www.dstguanwang.com/news/202303/xuexiao2236.html)可见深色底座、红砖柱和浅色通长栏墙，作为同类立面的辅助线索。两图均不足以逐栋定位每扇门。
- [乐诚堂正面](https://www.sohu.com/a/675355962_120595519)和[校园航拍](https://www.sohu.com/a/315025124_390671)用于核对中轴、钟楼下开口和两翼关系。沿用[地块、楼层与照片依据](modeling.md)，保留图书馆临水端降一层、钟楼后架空和两个露天庭院。
- 对照思明校区的 [historic.ts](../../world-xmu/source-code/frontend-web-ux/src/pages/home/historic.ts)、[frontage.ts](../../world-xmu/source-code/frontend-web-ux/src/pages/home/frontage.ts) 和 [library-steps.ts](../../world-xmu/source-code/frontend-web-ux/src/pages/home/library-steps.ts)，采用外廊后退、门框与玻璃分层、踏步和支撑面共用尺寸的做法。

教学楼的灰绿色门扇、宿舍的木色门扇、窄观察窗、门把、门厅纵深和外门敞开的状态均为漫游设计推定。它们不表示实际房号、开放时段或现场通行权限。宿舍、教师公寓和两座门厅的[首层公共区域](hall-access.md)可以步行进入。教学翼可上下楼并进入教室。详见[校区辨认、建筑和室内实拍](teaching-sources.md)。

## 从廊下走进教室

- 从[架空连廊](https://world-changsha-mingde.leikunx.com/?place=passage)出发，可穿过钟楼后的通道到教学内院。钟楼两侧拱廊可以纵向步行，有窗台的扇形窗保留阻挡。乐诚堂北翼朝院内有三段凸出的外廊，成德楼的两翼在转角相接。
- [教学翼平面](../source-code/frontend-web-ux/src/school-plan.ts)按七个教学翼的开间安排架空通道、楼梯和 137 间模拟教室。各翼建五层，每层高 3.65 米。[外廊](../source-code/frontend-web-ux/src/school-shell.ts)首层踏步和地面分别在 0.16 和 0.265 米高处。教室门洞宽 1.16 米。前后门都能通向外廊，墙、窗台、门扇、课桌和护栏有相应的阻挡范围。数量和尺寸仅描述模型。
- 在[楼梯口](https://world-changsha-mingde.leikunx.com/?place=stairs)前进，到平台后转身进入另一梯段。每段 11 级，踏面深 31 厘米。镜头沿踏步上缘平滑移动。楼层高度与飞行高度分开记录，平台和梯段上均能续走。顶层封住向上的入口。上方有遮挡时无法起飞。
- 从[二层教室](https://world-changsha-mingde.leikunx.com/?place=classroom&floor=2)选地图里的「教学内院」并步行前往。[室内路线](../source-code/frontend-web-ux/src/school-route.ts)先经过可通行的门洞，再经外廊、两段楼梯和平台下楼。教室家具按距离加载，布置见[课桌与讲台](school-furniture.md)。
- [门厅与宿舍](../source-code/frontend-web-ux/src/gallery-plan.ts)沿用独立的立面方案。图书馆和四箴堂的门厅后退 2.72 米，外门净开口约 2.7 米。三级踏步顶面分别为 0.15、0.25、0.35 米。两道玻璃门与侧窗之间留有通道，横梁和顶板限制起飞。

早期存档没有楼层字段。原地仍可通行时，保留位置和视角。若一层旧落点正好被这次增设的廊柱或窗台占用，会在附近找可站立的位置，保留原有光线和集章进度。更新风雨长廊之前的第二版布局存档，只在原本可用的站位被新构件占用时尝试移位。已有楼层信息的存档仍按所在梯段和楼层验证。

## 验证路线

在本服务目录运行以下测试。浏览器测试使用本地构建的版本。

```sh
bun test source-code/frontend-web-ux/tests/{school-plan,school-furniture,corridors,covered-walk,hall-plan,walk,campus}.test.ts
bun run test:e2e corridors.e2e.ts covered-tour.e2e.ts school.e2e.ts
```

[平面与步行检查](../source-code/frontend-web-ux/tests/school-plan.test.ts)逐层核对各教学翼的门洞、廊道、梯段、存档及路线。[浏览器检查](../source-code/frontend-web-ux/tests/school.e2e.ts)通过键盘和手机摇杆进出教室、走楼梯、刷新续走并检查按需加载。[门厅检查](../source-code/frontend-web-ux/tests/corridors.e2e.ts)穿过教学内院，在图书馆门厅内读档、退出，并双向通过图书馆和四箴堂的西侧门。[长廊测试](../source-code/frontend-web-ux/tests/covered-walk.test.ts)双向走过主线和支路，检查顶盖、台阶和旧落点。[导览测试](../source-code/frontend-web-ux/tests/covered-tour.e2e.ts)从地图和鸟瞰图进入，核对手机切换视角、暂停、手动接管、按需加载和到达后刷新。
