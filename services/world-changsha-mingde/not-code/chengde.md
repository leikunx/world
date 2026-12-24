# 从楚辞亭看成德楼

从楚辞亭的东北开口出亭，往北走到红砖墙下。靠墙的石阶分两段，中间有平台，右侧的缓坡也通到上方。过了公告栏，左转就是成德楼南翼外廊。也可从[南翼三楼东侧教室](/?place=classroom&floor=3&wing=chengde-south&room=2&view=first)出门，沿外廊向东走到尽头，先看临水平台，再折回几步向北穿过连廊。二至五楼都能这样走到北翼。首层可以从连廊下穿过。

## 照片里能核对的部分

2026 年 12 月 24 日对照了长沙市明德中学官网的三组照片。

- [《成德楼》](http://www.mdzx.net/mdgk/xyfg/content_17745)的[临水立面](http://www.mdzx.net/upload/mdzx/contentmanage/article/image/2023/06/29/df2c9814167449caba0ff8cf7afc08a3.jpg)能看到白色山尖、整面红砖墙、三块绿字方牌和下方的课程中心竖牌。连廊在墙边转折，砖栏墙上有金属扶手，楼板下有圆灯。最高一层连廊露天，北翼屋檐上方露出灰色方架。
- [《楚辞亭》](http://www.mdzx.net/mdgk/xyfg/content_18067)的[斜向全景](http://www.mdzx.net/upload/history/mdzx/uploads/201611/58397b0919eca.jpg)能看清山墙下的灰色勒脚、两块公告栏、平台和金属扶栏。近亭一段可数到六道踏步边，上段可辨三阶。两张照片的楼牌底色有差别，模型取临水立面的暖色方牌，按近景把“成德樓”做成立体绿字。
- [《太白桥》](http://www.mdzx.net/mdgk/xyfg/content_17742)的[桥侧照片](http://www.mdzx.net/upload/history/mdzx/uploads/201606/5764be05954b9.jpg)可核对南面教室窗、灰色横梁和窗间外机。竖牌上的“明德中学中加国际课程中心”另与[长沙晚报的校园照片](https://www.icswb.com/upload/site_2_2026/2026/06/23/document_news/sub_108/107279/20260623/document_news_content_6a3a50ce203fa.jpg)交叉核对。

## 模型采用的估计

[入口和连廊平面](../source-code/frontend-web-ux/src/school-plan.ts)保留现有湖岸、亭前步道与首层外廊标高。模型将两段共九级台阶的总高压到约 0.43 米，在顶端用短缓坡接回外廊。坡道宽度、平台进深、外机数量和桥接开间均为漫游估计。公开照片不能确定楼内跨层梯段。六楼考室尚未定位到具体楼翼，详见[教学区楼层与楼梯依据](teaching-stairs.md)。

[山墙与入口](../source-code/frontend-web-ux/src/school-chengde.ts)和[转角连廊](../source-code/frontend-web-ux/src/school-shell.ts)共用 Sculta 构件。楼名笔画保留在实体模型里，竖牌小字由浏览器绘制。公告栏只画纸张与版面，未收录照片、姓名或名单。

[专项测试](../source-code/frontend-web-ux/tests/school-chengde.test.ts)核对两档模型的踏面和扶栏、四层连廊、坡道带路、亭口往返及旧存档恢复。湖边另核对了[步道 470178225](https://www.openstreetmap.org/way/470178225)靠近成德楼的两段。地图资料 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 ODbL 1.0 使用。
