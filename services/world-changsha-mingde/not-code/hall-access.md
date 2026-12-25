# 书香路校区的宿舍、场馆和公共门厅

在白模或沙盘中选中建筑，点「楼层与入口」（小屏上为「楼层」）。乐诚堂、成德楼、达材楼和国际部可选一至五层。点楼层按钮或剖面上的楼层，再点对应楼翼或「楼梯口」，即可到达模拟楼梯间。灰色楼层只显示外观。也可使用下表中的地址参数。漫游可以从地面走进每栋楼。表中的楼层、尺寸和通行范围描述游戏场景。请勿据此判断现实中的门禁、疏散路线和开放时间。

在地点目录中搜索「黄兴图书馆」或「明德讲堂」，都能找到图书馆。[2019 年特长生招生测试指南](https://m.sohu.com/a/313236018_721485/)写明「黄兴图书馆五楼明德讲堂」，还提到体育馆南向过道。[2013 年活动流程](https://m.zhongkao.com/cs/e/20130603/51abfcb0aac78.shtml)把黄兴图书馆标在进校门右边，也记载了四箴堂一楼会议室。两篇资料未标注内部楼梯位置或体育馆南向过道的走向。图书馆和四箴堂分别开放首层阅览区和展廊。

[中国海洋发展基金会的揭牌报道](https://www.cfocean.org.cn/html/web/xinwenzixun/jijinhuixinwen/1909803080747982849.html)和[湖南教育电视台的现场影像](https://www.hnedutv.com/content/13419900)可核对明德讲堂和海洋图书区的室内陈设。视频在两地间切换了镜头，未拍到连续的上楼路线。现有资料不能确定海洋图书区与讲堂是否同层。

## 黄兴图书馆首层

从[图书馆门厅](https://world-changsha-mingde.leikunx.com/?place=hall-library&view=first)一直向前，登三级台阶，穿过玻璃门。进阅览区后左边书架外侧可以看期刊，右边书架端部是 B 类分类牌。走到中间的两列阅览桌之间看楼层导览。西侧门可以走回风雨长廊。

[校方《图书馆》原照](http://www.mdzx.net/mdgk/xyfg/content_17747)可见木纹端板、浅色金属层架、B 类标牌、纸质书标和吊灯、吊扇。按此绘制[阅览区](../source-code/frontend-web-ux/src/library-room.ts)。书架、灯具和桌面读物使用同一组 Sculta 构件，靠近图书馆时才生成[书脊和分类图案](../source-code/frontend-web-ux/src/library-print.ts)。书名为示例，期刊封面为原创。照片未说明楼层、尺寸及整间布局。

[2025 年 7 月校方公告](http://www.mdzx.net/xxxw/tzgg/content_482086)明确写到黄兴图书馆一楼学术报告厅。它与五楼明德讲堂分属两处。[校方书籍整理公告](http://www.mdzx.net/xxxw/tzgg/content_481315)另有一楼杂志架、二楼明德书吧和四楼东侧走廊的线索。书籍搬运位置不用于推断楼梯或永久房间分布。漫游开放首层阅览区，导览牌仅标出有资料的场所，未据此虚构楼上的参观路线。

## 哪些楼梯有位置依据

2026 年 12 月 23 日复核了书香路校区公开影像、学校示意图和地图要素。入口台阶能在照片中辨认时，模型按照片布置。即使能确认某层有活动场地，楼内的梯间仍需另找依据。教学楼的跨层路线见[教学区楼层和楼梯的依据](teaching-stairs.md)。

[2007 年设计阶段综合布线说明的转载](https://m.zuodaoyun.com/photo/show-533.html)逐项列出办公楼、图书馆、科学馆、中学教学楼、国际部各五层，三栋学生公寓各六层，艺术馆和生活服务中心各四层。体育馆的三层记录包含体育场看台。名称对照参考地图和考点图，不能以设计资料替代竣工图，也不能用一个建筑群的总数判断每个附楼。

| 地点与入口                                                                                          | 资料能说明的内容                                                                                                                                                                                                                                                                                                  | 当前漫游范围                                                                                                                                                            |
| --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 图书馆 `?place=hall-library`                                                                        | [2025 年高三复习研讨会报道](https://c.m.163.com/news/a/K4CDPA780541ATSX.html)明确写到「明德中学图书馆五楼明德讲堂」。[设计单位项目照片](https://www.cmie.cn/img5/603.html)可见临湖一端降层、外挑平台和临广场入口。                                                                                                | 主楼按 5 层、临湖东端按 4 层建模。从广场上三级踏步，穿过两道玻璃门，或从长廊走西侧门，均可进入首层阅览区。五楼讲堂和楼内梯间未开放。                                    |
| 四箴堂 `?place=hall-sizhen`                                                                         | 同组项目照片可见广场侧门廊。[2025 年研讨会报道](https://c.m.163.com/news/a/K4CDPA780541ATSX.html)提到在四箴堂举行专题会议，未注明楼层。                                                                                                                                                                           | 参照办公楼设计，暂按 5 层建模。经广场一侧的北门或长廊一侧的西门步入首层展廊，展柜与长凳之间留有通道。                                                                   |
| 弼时艺术馆 [广场正门](/?place=hall-arts-front&view=first) 和 [教学侧](/?place=hall-arts&view=first) | [中机国际正面照片](https://www.cmie.cn/upload/old_img/202112/5564206264.jpg)与[校区游记](https://www.meipian.cn/2exiruz5)可对照砖砌弧面、玻璃入口、六道弧形踏步和面向入口时左侧的坡道。[楼座](https://www.openstreetmap.org/way/470178181)与[东侧小路](https://www.openstreetmap.org/way/470178187)给出转角关系。 | 从南门广场上六级弧阶，或由左坡进入同一平台。穿过玻璃门，左转进西厅，右转进东厅。原链接和 R10 保留教学侧入口。两翼暂按四层，开放首层。分厅、室内通行及展陈尚待实地核对。 |
| 怀求体育馆 `?place=hall-gym`                                                                        | [正面照片](https://www.meipian.cn/2exiruz5)可见北面两段台阶及三处通路。[毕业典礼报道](https://m.sohu.com/a/1035148958_392415)可见馆内舞台、座椅及屋架。[地图](https://www.openstreetmap.org/way/470178175)未给楼层总数。                                                                                          | 下段通往平台，上段分三路。两段各模拟 11 级。经前厅中央门洞到同高的[馆内球场](basketball.md#怀求体育馆)。后部附楼和夹层用途待核。                                        |
| 主席台 `?place=hall-rostrum`                                                                        | [看台全景](https://www.meipian.cn/5mn2sitk)可见中部雨篷下方沿跑道方向对称展开的两座楼梯。结合[主席台轮廓](https://www.openstreetmap.org/way/470178173)定位。                                                                                                                                                      | 从田径场西侧沿任一梯段上平台，转向场外一侧，可走到另一端再下场。两段各 22 级、每级 0.155 米是模型参数。看台座席区和台下房间未开放。                                     |
| 膳食堂 `?place=student-dining` 和 `?place=staff-dining`                                             | [长沙晚报网 2025 年学校介绍](https://www.icswb.com/h/106859/20250627/932236.html)写明食堂有三层，设有生日角。早期设计中的四层指生活服务中心。                                                                                                                                                                     | 按 3 层建模。[首层学生区和教师区](dining.md)分别从北门和西门进入。供餐方式见一层屏幕。教师区是否独立、各层布局和楼梯位置尚未核实。                                      |

[图书馆](https://www.openstreetmap.org/way/470178162)、[四箴堂](https://www.openstreetmap.org/way/470178159)和[膳食堂](https://www.openstreetmap.org/way/470178178)在地图上分别标有 `level=5`、`level=5` 和 `level=3`。这些标签描述要素所在的层级。地图上标注建筑总层数通常使用 `building:levels`。研讨会报道能确认图书馆有五楼，无法据此定位讲堂所在的开间、上楼路线或临湖一端的层数。

体育馆台阶以馆前平台为起点。田径场的地面落差另见[地形说明](terrain.md)。

## 四箴堂一楼

从[东广场南侧门厅](/?place=hall-sizhen&view=first)直行，进入展廊后按 J 或点「读木刻」。左右方向键或标签可切换校训、题跋与四箴，按 J 或 Esc 收起释文。也能从风雨长廊走侧门，沿展柜间的过道来到木刻前。

[长沙市教育局 2012 年的报道](https://jyj.changsha.gov.cn/zfxxgk/xwdt/201206/t20120604_2013076.html)确认四箴堂一楼有会议室，[2022 年的学校介绍](https://jyj.changsha.gov.cn/zfxxgk/ztzl_1/lqsydgz/gbpg/202206/t20220629_10650058.html)和[长沙晚报 2026 年的介绍](https://www.icswb.com/h/100104/20260702/985190_m.html)也将学校咨询地点标在该楼一层。资料没有说明会议室、办公室和梯间的相对位置，漫游只开放展廊。

[湖南日报 2014 年的报道](https://hunan.voc.com.cn/article/201411/201411031544071490.html)记载办公楼一楼大厅两边有胡元倓、龙璋对校训的解读木刻。[长沙晚报 2021 年的现场照片和手稿](https://hunan.voc.com.cn/news/202111/23772127.html)可见四箴堂浅色墙面上红褐色拼板和竖排题跋。模型采用 Sculta 板件，浏览器绘制木纹与竖排字。主幅节选蔡元培的题跋，两边分别为校训释义和[龙璋《坚苦真诚四箴》节选](https://m.thepaper.cn/newsDetail_forward_11590360)。三幅的相对位置、尺寸和排版为漫游重建，未复刻笔迹。照片与手稿均未打包。

[木刻](../source-code/frontend-web-ux/src/sizhen.ts)随四箴堂首层陈设载入，首次阅读才会下载[释文窗口](../source-code/frontend-web-ux/src/inscription-reader.ts)。从图书馆、东门或鸟瞰起步时不需要这组资源。

## 从教学区沿长廊去生活区

在地图里选择「风雨长廊」（`?place=walk`）。往北可到成德楼。往南走，第一条向东的支廊通往图书馆西侧门。继续向南，穿过钟楼后方的窄廊，到乐诚堂南栋附近，向东可进四箴堂，向西转入宿舍西侧的长廊。经过学生宿舍北楼和中楼，沿檐下向西走，就到[学生食堂北门](dining.md)。

[新湖南 2022 年的报道](https://m.voc.com.cn/xhn/news/202206/16721081.html)列出由风雨长廊连接的六处地点，分别是成德楼、乐诚堂、图书馆、四箴堂、宿舍和食堂。[长沙晚报网 2025 年学校介绍](https://www.icswb.com/h/106859/20250627/932236.html)也提到从教学楼到宿舍和食堂全程有廊遮雨。[2023 年长廊照片](https://www.icswb.com/upload/site_2_2023/2023/06/25/document_news/sub_106/105518/20230625/document_news_content_64983b0cab8a8.jpg)可见红砖方柱、浅色横梁、顶灯、竖匾和石凳，拍摄位置无法精确到某个路口。

[长廊平面](../source-code/frontend-web-ux/src/covered-plan.ts)参照地图上的[北段](https://www.openstreetmap.org/way/470178188)和[南段](https://www.openstreetmap.org/way/470178185)。[图书馆支路](https://www.openstreetmap.org/way/470178190)和[四箴堂支路](https://www.openstreetmap.org/way/470178186)分别接到两栋楼的西墙附近。漫游在这两处设置侧门，用短檐连接主廊和门前踏步。门洞、转角和檐口的具体位置均为推定。现有资料只能核实各处之间有遮雨通路，不能确认每栋楼都有楼上连廊。

## 生活区的路口与过道

[设计单位的搬迁工程资料](https://www.cmie.cn/img5/603.html)标明项目 2008 年建成。[考点示意图](https://news01.offcn.com/hn/2024/0315/20240315043831971.jpg)、[东侧航拍](https://www.sohu.com/a/315025124_390671)、[Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) 和 OpenStreetMap 可交叉辨认三排宿舍、两段连接体、南侧公寓和西侧风雨长廊。示意图不按实际比例绘制。影像可见中楼长于南楼，已将中楼东端延至北侧连接体下方，与地图轮廓一致。屋顶重复凸窗和山墙竖向窗带均不足以定位室内梯间。

通过 [Esri World Imagery Wayback](https://livingatlas.arcgis.com/wayback/) 复核了 2012 年 8 月、2016 年 3 月、2018 年 6 月、2021 年 11 月、2022 年 9 月和 2025 年 8 月的六组影像。以各自的檐口方向为准，学生宿舍南楼与教师公寓西南檐角在南北方向上相距约 25 至 26 米。斜拍会使屋顶偏离墙脚。模型按建筑轮廓放置墙脚，在屋脊两侧分别布置[凸起的顶盖](../source-code/frontend-web-ux/src/residence-roof.ts)，未据此判定楼梯位置或层数。

[北侧庭院步道](https://www.openstreetmap.org/way/470178231)和[南侧庭院步道](https://www.openstreetmap.org/way/470178232)均从宿舍连接体下方穿过。北侧步道西端接风雨长廊，经过中楼门前。南侧步道与中楼通南楼的石板路相交。白模和沙盘都留出了这两个通道。沙盘按相邻宿舍的二至六层设置五排窗带。模型层高取 3.33 米，梁底标高约 3.14 米，石板面比校园基准面高约 0.13 米，步道净高约 3.01 米。这些尺寸和窗带形式均为推定。

[学生宿舍楼座](https://www.openstreetmap.org/way/470178182)标有 `building:levels=6`，三栋合用一个轮廓。[教师公寓](https://www.openstreetmap.org/way/470178183)没有总层数标记。[2007 年工程分标段记录](https://www.jszhaobiao.cn/vipproject-detail-23547819.html)分别列出三栋六层学生公寓，另列四层教职工休息楼。综合布线说明写的是六层教师公寓。无法证明两个名称指同一栋楼。模型对照名称较一致的后者，暂按六层处理。下表按模型的南北位置命名。[生活区平面](../source-code/frontend-web-ux/src/dorm-plan.ts)将公开小路接触楼座的节点对齐到相邻开间。路口给出可能的到达方向，无法单独证实门扇与楼梯的精确位置。

| 地址参数                  | 对应路径                                                        | 首层步行方式                                                     |
| ------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------- |
| `?place=hall-dorm-north`  | [风雨长廊](https://www.openstreetmap.org/way/470178185)         | 从西山墙进入门厅，向左转后沿双侧设房门的中廊向东。               |
| `?place=hall-dorm-middle` | [两楼间的庭院步道](https://www.openstreetmap.org/way/470178231) | 从北面进入中廊，向东走到后门通道，转向南可从连接体下方走到南楼。 |
| `?place=hall-dorm-south`  | [南楼前的支路](https://www.openstreetmap.org/way/470178233)     | 由北侧外廊穿过敞开的移门，沿窗下通道向两侧走。                   |
| `?place=hall-faculty`     | [公寓前的支路](https://www.openstreetmap.org/way/470178235)     | 经过北侧外廊到一层公共过道，室内保留单侧房门。                   |

北楼、中楼进深约 20 米，场景中采用双侧房间带。南楼、公寓进深约 8 米和 10 米，按单侧房间带处理。中楼通往南楼的后门、门扇样式、过道宽度、照明、内装和房门间距均是便于漫游的推定。[校园组图](https://www.sina.cn/news/detail/5039681760135769.html)中的寝室仅用于观察材料。模型不标真实房号，不开放寝室和教师住宅。没有将照片、卫星影像或个人信息打包进页面。地图数据 © OpenStreetMap contributors，遵循 [ODbL](https://www.openstreetmap.org/copyright)。

## 验证

[平面与网格检查](../source-code/frontend-web-ux/tests/hall-plan.test.ts)从校门寻路到各入口，双向步行并读档。它同时在两档细节下检查头部净空、斜向墙体、入口坡道、每级台阶和看台平台的实际模型。[浏览器检查](../source-code/frontend-web-ux/tests/hall-entrances.e2e.ts)使用键盘、触屏摇杆和室内读档，关闭预取后检查陈设模块的按需载入。

[步道和读档检查](../source-code/frontend-web-ux/tests/residence-links.test.ts)沿两条步道往返，并验证梁下限高、落地以及旧版低空飞行存档的恢复。[白模网格检查](../source-code/sculta/tests/compile.test.ts)从两侧横穿导出的 GLB，再向上检查楼板高度。

在服务目录运行以下测试，浏览器测试读取本地构建。

```sh
bun test source-code/frontend-web-ux/tests/{hall-plan,residence-links,corridors,gym-entry,dining,walk}.test.ts
bun test source-code/sculta/tests/compile.test.ts
bun run test:e2e hall-entrances.e2e.ts corridors.e2e.ts dining.e2e.ts
```
