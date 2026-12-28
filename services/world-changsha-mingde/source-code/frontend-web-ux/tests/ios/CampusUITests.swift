import XCTest
import UIKit

/// Runs against the local built campus on a disposable iPhone.
final class CampusUITests: XCTestCase {
    // run.ts substitutes the ephemeral QA server in the temporary copy.
    private let origin = "http://127.0.0.1:5334"
    private let probeOrigin = ""

    @MainActor private func shot(_ name: String) {
        let file = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        file.name = name
        file.lifetime = .keepAlways
        add(file)
    }

    // A pending keyboard animation in Safari can survive a test, making
    // XCTest wait a minute after every tap. Restart before changing the
    // orientation so we can still observe short stops on the next walk.
    // Tabs and website data stay on the same disposable phone.
    @MainActor private func safari() throws -> XCUIApplication {
        let app = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        app.launch()
        XCUIDevice.shared.orientation = .portrait
        // run.ts supplies a separate loopback origin. Check the newly
        // launched Safari, not a previous process or a restored tab.
        if !probeOrigin.isEmpty {
            let nonce = UUID().uuidString
            let probe = try XCTUnwrap(URL(string: probeOrigin + "/" + nonce))
            XCUIDevice.shared.system.open(probe)
            let ready = app.webViews.firstMatch.staticTexts["Ready \(nonce)"].firstMatch
            XCTAssertTrue(ready.waitForExistence(timeout: 90), "Safari could not render the startup page")
        }
        return app
    }

    @MainActor func testSafari() throws {
        continueAfterFailure = false
        let app = try safari()
        // Open after XCTest has activated Safari. A fresh device can finish
        // booting before Launch Services is ready for simctl openurl.
        XCUIDevice.shared.system.open(try XCTUnwrap(URL(string: origin + "/?place=gate&prefetch=0")))
        let web = app.webViews.firstMatch
        func button(_ name: String) -> XCUIElement {
            // Safari exposes aria-pressed buttons as switches in the native tree.
            let b = web.descendants(matching: .any).matching(
                NSPredicate(format: "label == %@ AND (elementType == %d OR elementType == %d)",
                            name, XCUIElement.ElementType.button.rawValue,
                            XCUIElement.ElementType.switch.rawValue)
            ).firstMatch
            // aria-haspopup="dialog" can map to the native popup button role.
            if !b.waitForExistence(timeout: 3) {
                let popup = web.descendants(matching: .any).matching(
                    NSPredicate(format: "label == %@", name)
                ).firstMatch
                if popup.waitForExistence(timeout: 12) { return popup }
                shot("Missing control " + name)
                print(web.debugDescription.prefix(8100))
                XCTFail(name)
            }
            return b
        }
        func at(_ place: String) {
            XCTAssertTrue(web.staticTexts[place].firstMatch.waitForExistence(timeout: 15), place)
        }
        XCTAssertTrue(web.waitForExistence(timeout: 22))
        at("东门")
        // On a fresh iPhone the first tap can be consumed by Safari's toolbar tip.
        // Verify its dismissal before sending any input to the game.
        let tip = app.staticTexts["View Bookmarks, Share Menu, and Open Tabs"].firstMatch
        if tip.waitForExistence(timeout: 2) {
            let closeTip = app.buttons["Close"].firstMatch
            for _ in 0..<2 {
                XCTAssertTrue(closeTip.wait(for: \.isHittable, toEqual: true, timeout: 4))
                closeTip.tap()
                if tip.waitForNonExistence(timeout: 3) { break }
            }
            XCTAssertFalse(tip.exists, "Safari toolbar tip still intercepting input")
        }
        shot("Arrival")
        XCTAssertTrue(button("切换角色 · 长风机甲").isHittable)
        for finish in ["霜刃", "曜金", "潮汐"] {
            let color = button("切换皮肤 · " + finish)
            XCTAssertTrue(color.isHittable)
            shot("长风 · " + finish)
            color.tap()
        }
        XCTAssertTrue(button("切换皮肤 · 霜刃").isHittable)
        // New players arrive in third person. Exercise both views and both
        // vehicles before using the joystick on foot.
        button("第一视角").tap()
        let backToThird = button("第三视角")
        XCTAssertTrue(backToThird.isHittable)
        shot("First person")
        backToThird.tap()
        XCTAssertTrue(button("第一视角").isHittable)
        for vehicle in ["骑行", "驾驶"] {
            button(vehicle).tap()
            let dismount = button("下车")
            XCTAssertTrue(dismount.isHittable)
            shot(vehicle)
            dismount.tap()
            XCTAssertTrue(button(vehicle).isHittable)
        }
        let stick = web.descendants(matching: .any)["移动摇杆"].firstMatch
        func walkIn(_ seconds: TimeInterval) {
            // Safari exposes the stick as a group. Its thumb takes the hit.
            // Check the visible drag area here and the movement outcome at each stop.
            XCTAssertTrue(stick.waitForExistence(timeout: 12))
            XCTAssertTrue(web.frame.contains(stick.frame))
            XCTAssertGreaterThan(stick.frame.width, 44)
            let start = stick.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
            let forward = stick.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.1))
            start.press(forDuration: 0.15, thenDragTo: forward, withVelocity: .slow,
                        thenHoldForDuration: seconds)
        }
        walkIn(4.65)
        shot("Entering the gate")
        button("校园地图").tap()
        let library = button("选择图书馆")
        let stamp = web.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", "已到访 1")).firstMatch
        XCTAssertTrue(stamp.exists, "The joystick should move through the gate")
        shot("Map")
        library.tap()
        button("三视图").tap()
        XCTAssertTrue(web.descendants(matching: .any)["图书馆正、侧、背立面设计参考"].firstMatch.waitForExistence(timeout: 12))
        shot("Library elevations")
        button("Sculta 模型").tap()
        let projection = web.descendants(matching: .any)["图书馆正面、左侧和屋顶模型投影"].firstMatch
        XCTAssertTrue(projection.waitForExistence(timeout: 12))
        shot("Library model")
        projection.tap()
        XCTAssertTrue(web.links["保存图稿"].firstMatch.isHittable)
        shot("Library zoom")
        XCUIDevice.shared.orientation = .landscapeLeft
        XCTAssertTrue(button("前往图书馆").isHittable)
        shot("Library zoom landscape")
        XCUIDevice.shared.orientation = .portrait
        for name in ["东门", "乐诚堂", "怀求体育馆", "图书馆"] {
            button(name).tap()
            let drawing = web.descendants(matching: .any)[name + "正面、左侧和屋顶模型投影"].firstMatch
            XCTAssertTrue(drawing.waitForExistence(timeout: 20))
            button("即梦参考").tap()
            let reference = web.descendants(matching: .any)[name + "正、侧、背立面设计参考"].firstMatch
            XCTAssertTrue(reference.waitForExistence(timeout: 20))
            button("Sculta 模型").tap()
            XCTAssertTrue(drawing.waitForExistence(timeout: 20))
        }
        button("前往图书馆").tap()
        at("图书馆")
        button("校园地图").tap()
        button("选择屈子湖").tap()
        button("直接前往").tap()
        at("屈子湖")
        shot("Lake")
        button("切换时间").tap()
        XCUIDevice.shared.orientation = .landscapeLeft
        defer { XCUIDevice.shared.orientation = .portrait }
        button("拍照").tap()
        XCTAssertTrue(web.links["保存照片"].firstMatch.waitForExistence(timeout: 12))
        shot("Sunset photo")
        button("继续漫游").tap()
        button("校园鸟瞰").tap()
        XCTAssertTrue(button("返回地面").isHittable)
        button("重置鸟瞰").tap()
        shot("Campus")
        button("返回地面").tap()
        button("操作说明").tap()
        let home = button("回到东门")
        XCTAssertTrue(home.isHittable)
        shot("Landscape help")
        home.tap()
        XCTAssertTrue(home.waitForNonExistence(timeout: 7))
        XCUIDevice.shared.orientation = .portrait
        at("东门")
        button("自动漫游").tap()
        XCTAssertTrue(button("暂停漫游").isHittable)
        button("暂停漫游").tap()
        shot("Return")
        button("操作说明").tap()
        let white = web.links["白模鸟瞰 ↗"].firstMatch
        XCTAssertTrue(white.waitForExistence(timeout: 12))
        white.tap()
        let top = button("正俯视")
        let loaded = XCTNSPredicateExpectation(predicate: NSPredicate(format: "enabled == true"), object: top)
        XCTAssertEqual(XCTWaiter.wait(for: [loaded], timeout: 15), .completed)
        shot("White campus")
        top.tap()
        XCTAssertTrue(button("保存图片").isHittable)
        shot("White plan")
        button("标注").tap()
        button("鸟瞰").tap()
        let enter = web.links.matching(NSPredicate(format: "label BEGINSWITH %@", "进入漫游")).firstMatch
        XCTAssertTrue(enter.waitForExistence(timeout: 20))
        enter.tap()
        at("东门")
        XCTAssertTrue(button("校园地图").isHittable)

        // The dedicated sandbox shares campus coordinates with the game.
        // Do not enter a new walk until the visitor chooses a viewpoint.
        let sandbox = web.links["全景沙盘"].firstMatch
        XCTAssertTrue(sandbox.waitForExistence(timeout: 20))
        sandbox.tap()
        func containsText(_ words: String) {
            let found = web.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", words)).firstMatch
            if !found.waitForExistence(timeout: 15) {
                shot("Missing " + words)
                print(web.debugDescription.prefix(6200))
                XCTFail(words)
            }
        }
        containsText("书香路东门")
        XCTAssertTrue(button("植被").isHittable)
        shot("Sandbox overview")
        button("东门").tap()
        containsText("沿东广场望向乐诚堂")
        shot("East gate entry")
        button("取消选择").tap()
        containsText("书香路东门")
        button("向右平移").tap()
        button("视角回正").tap()
        button("地形与楼高").tap()
        containsText("高差 -1.6 米")
        button("交换起点和终点").tap()
        containsText("高差 +1.6 米")
        shot("Campus elevation")
        // Safari presents pressed buttons as switches. Touch the visible
        // centre and check both the switch state and its resulting content.
        func chooseSwitch(_ name: String) {
            let tab = button(name)
            XCTAssertTrue(tab.wait(for: \.isHittable, toEqual: true, timeout: 10), name)
            tab.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
            let selected = XCTNSPredicateExpectation(predicate: NSPredicate(format: "value == '1'"), object: tab)
            XCTAssertEqual(XCTWaiter.wait(for: [selected], timeout: 8), .completed, name)
        }
        chooseSwitch("楼栋层数")
        containsText("梯间位置待核")
        shot("Model floors and stair evidence")
        chooseSwitch("馆场台阶")
        containsText("跑道比馆前平台低约")
        shot("Field and gym profile")
        chooseSwitch("周边楼高")
        containsText("模型楼高约")
        shot("District heights")
        button("关闭高程").tap()
        // Both models show the same gate label. The fence toggle disappears
        // only when the white model replaces the sandbox, even on a slow load.
        let fence = button("围墙")
        XCTAssertTrue(fence.isHittable)
        button("建筑白模").tap()
        XCTAssertTrue(fence.waitForNonExistence(timeout: 20), "White model did not replace the sandbox")
        containsText("书香路东门")
        shot("Whitebox entry")
        // A failed hardware depth comparison can turn every roof in the
        // central campus grey, even while the controls and labels work.
        // Check the lit roofs and darker streets away from the corner HUD.
        let screen = try XCTUnwrap(XCUIScreen.main.screenshot().image.cgImage)
        let w = CGFloat(screen.width), h = CGFloat(screen.height)
        let campus = try XCTUnwrap(screen.cropping(to: CGRect(
            x: w * 0.2, y: h * 0.39, width: w * 0.6, height: h * 0.21)))
        var samples = [UInt8](repeating: 0, count: 100 * 100)
        try samples.withUnsafeMutableBytes { bytes in
            let ctx = try XCTUnwrap(CGContext(
                data: bytes.baseAddress, width: 100, height: 100, bitsPerComponent: 8,
                bytesPerRow: 100, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: 0))
            ctx.draw(campus, in: CGRect(x: 0, y: 0, width: 100, height: 100))
        }
        XCTAssertGreaterThan(samples.filter { $0 > 235 }.count, 500, "No lit white roofs")
        XCTAssertGreaterThan(samples.filter { $0 < 150 }.count, 150, "Missing campus detail")
        button("全校鸟瞰").tap()
        containsText("12 个建筑轮廓")
        button("垂直俯视").tap()
        button("放大").tap()
        button("朝北").tap()
        shot("Aligned white model")
        button("全校鸟瞰").tap()
        button("全景沙盘").tap()
        containsText("255 个取景机位")
        button("植被").tap()
        button("围墙").tap()
        button("80 处地点").tap()
        containsText("80 处地点 · 1 组宿舍楼 · 4 处近景")
        let search = web.descendants(matching: .any).matching(
            NSPredicate(format: "elementType == %d OR elementType == %d",
                        XCUIElement.ElementType.searchField.rawValue, XCUIElement.ElementType.textField.rawValue)
        ).firstMatch
        XCTAssertTrue(search.waitForExistence(timeout: 20))
        search.tap()
        search.typeText("clock")
        let clock = web.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "乐诚堂")).firstMatch
        XCTAssertTrue(clock.waitForExistence(timeout: 20))
        shot("Campus directory")
        clock.tap()
        containsText("机位 1 / 3")
        button("下一机位").tap()
        containsText("机位 2 / 3")
        shot("Clock tower second viewpoint")
        button("楼层与入口").tap()
        containsText("梯间位置待核")
        chooseSwitch("5 层")
        XCTAssertTrue(web.links["乐诚堂南翼 5 层楼梯口"].firstMatch.waitForExistence(timeout: 10))
        shot("Choose the south wing on level five")
        button("关闭高程").tap()
        containsText("机位 2 / 3")
        button("三视图").tap()
        XCTAssertTrue(web.links["保存图稿"].firstMatch.waitForExistence(timeout: 14))
        shot("Massing projections")
        button("即梦 5.5 参考图").tap()
        containsText("Seedream")
        XCTAssertTrue(web.links["保存图稿"].firstMatch.waitForExistence(timeout: 14))
        shot("Massing comparison")
        button("关闭三视图").tap()
        XCUIDevice.shared.orientation = .landscapeLeft
        XCTAssertTrue(button("聚焦").isHittable)
        shot("Campus landscape")
        button("取消选择").tap()
        XCTAssertTrue(button("校门索引").isHittable)
        shot("Campus landscape overview")
        XCUIDevice.shared.orientation = .portrait
        button("校门索引").tap()
        let south = web.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "南门")).firstMatch
        XCTAssertTrue(south.waitForExistence(timeout: 20))
        south.tap()
        containsText("校门 2 / 2")
        shot("South gate")
        let ground = web.links["从此门漫游"].firstMatch
        XCTAssertTrue(ground.isHittable)
        ground.tap()
        at("南门")
        XCTAssertTrue(button("校园地图").isHittable)
        shot("South gate arrival")

        // The action changes as soon as the motor starts. Wait for the
        // independent live status before reversing the gate.
        func gateStatus(_ text: String) {
            let status = web.descendants(matching: .any)[text].firstMatch
            if !status.waitForExistence(timeout: 25) {
                shot("Gate status missing " + text)
                print(web.debugDescription.prefix(6200))
                XCTFail(text)
            }
        }
        gateStatus("南门铁帘已开启")
        button("关闭南门铁帘").tap()
        gateStatus("南门铁帘已关闭")
        shot("South gate closed")
        button("打开南门铁帘").tap()
        gateStatus("南门铁帘已开启")
        XCTAssertTrue(button("关闭南门铁帘").isHittable)
        shot("South gate reopened")

        // Follow only local links. Selecting a directory result updates the
        // sandbox URL without asking Safari to reopen the loopback origin.
        func choosePlace(_ index: String, query: String, name: String, matches: Int = 1) {
            button(index).tap()
            XCTAssertTrue(search.wait(for: \.isHittable, toEqual: true, timeout: 8))
            search.tap()
            search.typeText(query)
            let count = web.staticTexts.matching(
                NSPredicate(format: "label BEGINSWITH %@", "\(matches) 处地点")
            ).firstMatch
            XCTAssertTrue(count.waitForExistence(timeout: 20))
            let result = web.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", name)).firstMatch
            XCTAssertTrue(result.wait(for: \.isHittable, toEqual: true, timeout: 8), name)
            let keyboard = app.keyboards.firstMatch
            if keyboard.exists {
                XCTAssertLessThan(result.frame.midY, keyboard.frame.minY, name)
            }
            shot("Search " + name)
            result.tap()
            containsText("机位 1 / 3")
        }
        sandbox.tap()
        containsText("书香路东门")
        // These numbered landmarks have a five-view study. Returning from
        // the study preserves the chosen place and the three walk-in views.
        for (number, name) in [("007", "院士墙"), ("010", "楚辞亭"), ("080", "田径场南弯道附楼")] {
            choosePlace("80 处地点", query: number, name: name)
            button("五视图").tap()
            containsText(name + " · 五视图")
            XCTAssertTrue(button("保存此图").wait(for: \.isHittable, toEqual: true, timeout: 15))
            shot(name + " front")
            for side in ["背面", "左侧", "右侧", "俯视"] {
                chooseSwitch(side)
            }
            shot(name + " plan")
            button("关闭五视图").tap()
            containsText("机位 1 / 3")
            button("取消选择").tap()
        }
        // The teacher dining room is in the student development center.
        choosePlace("80 处地点", query: "013", name: "学生发展中心")
        let staff = web.links["教师食堂"].firstMatch
        XCTAssertTrue(staff.wait(for: \.isHittable, toEqual: true, timeout: 10))
        shot("Student development center routes")
        button("取消选择").tap()
        choosePlace("80 处地点", query: "dining", name: "膳食堂", matches: 4)
        let student = web.links["学生食堂"].firstMatch
        let west = web.links["西侧餐区（示意）"].firstMatch
        XCTAssertTrue(student.wait(for: \.isHittable, toEqual: true, timeout: 10))
        XCTAssertTrue(west.isHittable)
        XCTAssertFalse(staff.exists)
        shot("Dining hall routes")
        student.tap()
        at("南区 · 膳食堂")
        at("学生食堂")
        shot("Student dining entrance")
        walkIn(4.1)
        at("学生食堂")
        shot("Student dining interior")
        button("自由飞行").tap()
        containsText("上方或脚下有遮挡")

        sandbox.tap()
        containsText("书香路东门")
        button("周边街区").tap()
        containsText("周边两个街区")
        choosePlace("周边地点", query: "market", name: "豹子岭生鲜超市")
        XCTAssertTrue(enter.wait(for: \.isHittable, toEqual: true, timeout: 10))
        enter.tap()
        at("周边街区")
        at("豹子岭生鲜超市")
        XCTAssertTrue(button("返回东门").isHittable)
        shot("Market entrance")
        walkIn(6.2)
        at("豹子岭生鲜超市")
        shot("Market interior")
        button("自由飞行").tap()
        containsText("上方或脚下有遮挡")
        button("返回东门").tap()
        at("东门")
        XCTAssertTrue(button("校园地图").isHittable)
    }

    @MainActor func testTeachingWing() throws {
        continueAfterFailure = false
        let app = try safari()
        let web = app.webViews.firstMatch
        let map = web.buttons["校园地图"].firstMatch

        func checkArrival(_ title: String, floor: Int, capture: String) {
            let heading = web.staticTexts[title].firstMatch
            // The floor can include the dot separator from #terrain::before.
            let level = web.staticTexts.matching(
                NSPredicate(format: "label ENDSWITH %@", "\(floor) 层")
            ).firstMatch
            guard heading.waitForExistence(timeout: 25),
                  level.waitForExistence(timeout: 10),
                  map.wait(for: \.isHittable, toEqual: true, timeout: 15) else {
                shot("Missing " + capture)
                print(web.debugDescription.prefix(6200))
                return XCTFail("Expected \(title) on floor \(floor) with the map available")
            }
            shot(capture)
        }

        // Open each link explicitly. Successive locations must override the
        // previous page's saved position, including the change back to level 1.
        for (path, title, floor) in [
            ("/?place=classroom&floor=2", "教室", 2),
            ("/?place=stairs", "楼梯间", 1),
            ("/?place=passage", "架空连廊", 1),
        ] {
            // Let the system deliver each link to the active browser. Calling
            // app.open relaunches Safari and can lose the accessibility tree.
            XCUIDevice.shared.system.open(try XCTUnwrap(URL(string: origin + path)))
            XCTAssertTrue(web.waitForExistence(timeout: 25))
            checkArrival(title, floor: floor, capture: "Direct entry \(title) · \(floor) 层")
        }

        map.tap()
        // Safari can expose the aria-pressed destination as a switch.
        let garden = web.descendants(matching: .any)["选择教学内院"].firstMatch
        XCTAssertTrue(garden.waitForExistence(timeout: 15))
        garden.tap()
        let enter = web.buttons["进教室"].firstMatch
        XCTAssertTrue(enter.waitForExistence(timeout: 12))
        shot("Teaching courtyard actions")
        enter.tap()
        XCTAssertTrue(enter.waitForNonExistence(timeout: 10))
        checkArrival("教室", floor: 1, capture: "Classroom from courtyard map")
        func pressControl(_ name: String) {
            let control = web.descendants(matching: .any).matching(
                NSPredicate(format: "label == %@ AND (elementType == %d OR elementType == %d)",
                            name, XCUIElement.ElementType.button.rawValue,
                            XCUIElement.ElementType.switch.rawValue)
            ).firstMatch
            guard control.wait(for: \.isHittable, toEqual: true, timeout: 15) else {
                shot("Missing " + name)
                print(web.debugDescription.prefix(7800))
                return XCTFail(name)
            }
            control.tap()
        }
        pressControl("查看板书")
        pressControl("左板")
        shot("Chalkboard")
        pressControl("右板")
        pressControl("返回教室")
        map.tap()
        pressControl("楼栋导览")
        shot("Building directory")
        pressControl("楼梯口")
        checkArrival("楼梯间", floor: 1, capture: "Stairs from directory")

        map.tap()
        pressControl("选择风雨长廊")
        let lunch = web.links.matching(
            NSPredicate(format: "label BEGINSWITH %@", "从教室沿长廊走到食堂")
        ).firstMatch
        XCTAssertTrue(lunch.wait(for: \.isHittable, toEqual: true, timeout: 10))
        shot("Sheltered route in map")
        lunch.tap()
        let gallery = web.staticTexts["风雨长廊"].firstMatch
        XCTAssertTrue(gallery.waitForExistence(timeout: 32))
        pressControl("暂停漫游")
        let resume = web.buttons["继续漫游"].firstMatch
        XCTAssertTrue(resume.wait(for: \.isHittable, toEqual: true, timeout: 12))
        shot("Paused in the colonnade")
        resume.tap()
        // The route passes close to the hall before entering. Wait for
        // the guide to release the character at the birthday table as well.
        let completed = web.buttons["自动漫游"].firstMatch
        XCTAssertTrue(completed.waitForExistence(timeout: 94))
        XCTAssertTrue(web.staticTexts["学生食堂一楼 · 生日角示意"].firstMatch.waitForExistence(timeout: 10))
        XCTAssertTrue(web.staticTexts["南区 · 膳食堂"].firstMatch.exists)
        XCTAssertTrue(map.isHittable)
        shot("Student dining and birthday corner")

        // Both routes share the bridge and pavilion. Re-enter the map on
        // the second pass to make sure the previous trip no longer owns it.
        for (route, lane, label) in [("过桥走石阶", "成德楼石阶", "Steps"),
                                     ("过桥走坡道", "成德楼坡道", "Ramp")] {
            map.tap()
            pressControl("选择屈子湖")
            let link = web.links[route].firstMatch
            XCTAssertTrue(link.wait(for: \.isHittable, toEqual: true, timeout: 10))
            link.tap()
            XCTAssertTrue(web.staticTexts["太白桥"].firstMatch.waitForExistence(timeout: 20))
            shot("Taibai Bridge " + label)
            XCTAssertTrue(web.staticTexts["楚辞亭"].firstMatch.waitForExistence(timeout: 24))
            shot("Chuci Pavilion " + label)
            XCTAssertTrue(web.staticTexts[lane].firstMatch.waitForExistence(timeout: 18))
            shot("Chengde " + label)
            XCTAssertTrue(completed.waitForExistence(timeout: 22))
            checkArrival("教学外廊", floor: 1, capture: "Chengde gallery via " + label)
        }

        // Follow the actual wing link in Safari, overriding the gallery save.
        XCUIDevice.shared.system.open(try XCTUnwrap(URL(string: origin + "/sky-view?place=clock&prefetch=0")))
        let guide = web.descendants(matching: .any)["楼层与入口"].firstMatch
        XCTAssertTrue(guide.wait(for: \.isHittable, toEqual: true, timeout: 20))
        guide.tap()
        pressControl("5 层")
        let southStairs = web.links["乐诚堂南翼 5 层楼梯口"].firstMatch
        XCTAssertTrue(southStairs.wait(for: \.isHittable, toEqual: true, timeout: 12))
        southStairs.tap()
        checkArrival("楼梯间", floor: 5, capture: "South wing level five via the floor guide")

        XCUIDevice.shared.system.open(try XCTUnwrap(URL(string: origin + "/?place=gym-court&view=first&prefetch=0")))
        let gym = web.staticTexts["怀求体育馆 · 篮球场"].firstMatch
        XCTAssertTrue(gym.waitForExistence(timeout: 20))
        let shoot = web.buttons["投篮"].firstMatch
        XCTAssertTrue(shoot.wait(for: \.isHittable, toEqual: true, timeout: 10))
        shot("Gym scoreboard and court")
        shoot.tap()
        // A tap while the ball is in flight takes effect on the next catch.
        // Require the actual basket, not just the response to the tap.
        XCTAssertTrue(web.staticTexts["命中！1 投 1 中"].firstMatch.waitForExistence(timeout: 20))
        shot("Indoor basket scored")
        XCUIDevice.shared.orientation = .landscapeRight
        XCTAssertTrue(shoot.wait(for: \.isHittable, toEqual: true, timeout: 12))
        shot("Gym in landscape")
        XCUIDevice.shared.orientation = .portrait

        XCUIDevice.shared.system.open(try XCTUnwrap(URL(string: origin + "/?place=hall-sizhen&view=first&prefetch=0")))
        let door = web.staticTexts["四箴堂门厅"].firstMatch
        XCTAssertTrue(door.waitForExistence(timeout: 25))
        let joystick = web.descendants(matching: .any)["移动摇杆"].firstMatch
        XCTAssertTrue(joystick.waitForExistence(timeout: 12))
        let start = joystick.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        let forward = joystick.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.1))
        start.press(forDuration: 0.15, thenDragTo: forward, withVelocity: .slow,
                    thenHoldForDuration: 3.65)
        shot("Four Precepts Hall")
        pressControl("读木刻")
        XCTAssertTrue(web.staticTexts["蔡元培题跋节选"].firstMatch.waitForExistence(timeout: 10))
        shot("Inscription transcript")
        pressControl("四箴")
        XCTAssertTrue(web.staticTexts["龙璋《坚苦真诚四箴》节选"].firstMatch.waitForExistence(timeout: 8))
        pressControl("校训")
        XCTAssertTrue(web.staticTexts["胡元倓与明德校训"].firstMatch.waitForExistence(timeout: 8))
        pressControl("返回展廊")
        XCTAssertTrue(web.buttons["读木刻"].firstMatch.wait(for: \.isHittable, toEqual: true, timeout: 8))
    }

    @MainActor func testTrackAndFlight() throws {
        continueAfterFailure = false
        let app = try safari()
        let web = app.webViews.firstMatch
        func open(_ path: String) throws {
            XCUIDevice.shared.system.open(try XCTUnwrap(URL(string: origin + path)))
            XCTAssertTrue(web.waitForExistence(timeout: 25))
        }
        func control(_ label: String) -> XCUIElement {
            // Safari gives toggle buttons a native switch role. The label
            // must change after a tap, regardless of the current role.
            let item = web.descendants(matching: .any)[label].firstMatch
            if !item.wait(for: \.isHittable, toEqual: true, timeout: 25) {
                shot("Unavailable · " + label)
                print(web.debugDescription.prefix(6200))
                XCTFail("Expected an interactive control: " + label)
            }
            return item
        }
        func hasText(_ part: String) {
            let match = web.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", part)).firstMatch
            XCTAssertTrue(match.waitForExistence(timeout: 25), part)
        }

        try open("/?study=track&prefetch=0")
        control("标出 65 个树冠").tap()
        hasText("放大后可逐棵查看")
        control("放大细看").tap()
        let restore = control("还原全景")
        shot("Aerial · enlarged crowns")
        restore.tap()
        control("隐藏树冠标注").tap()
        control("2012 西直道").tap()
        hasText("2012 年 8 月")
        control("标出 17 个树冠").tap()
        hasText("放大后可逐棵查看")
        shot("Early west straight")
        control("早期南弯道").tap()
        hasText("2016 年 3 月")
        shot("South bend and stand")
        control("单双杠").tap()
        hasText("现状仍待核实")
        control("双杠近景").tap()
        hasText("西南角 · 双杠近景")
        shot("Exercise area · parallel bars")
        control("2012 校庆镜头").tap()
        hasText("西南角 · 校庆镜头")
        hasText("三级台阶")
        shot("2012 · fitness terrace")
        control("湖畔").tap()
        hasText("小字仅作示意")
        control("院士摇篮").tap()
        hasText("湖畔 · 院士摇篮")
        shot("Academy stone · vertical inscription")
        control("铜浮雕").tap()
        hasText("湖畔 · 铜浮雕")
        shot("Bronze reliefs · low plinth")
        try open("/?study=lake&spot=north-rail&prefetch=0")
        hasText("湖畔 · 北栏题字")
        control("放大细看").tap()
        let rail = control("还原全景")
        shot("Taibai railing · magnified")
        rail.tap()
        control("林带").tap()
        hasText("林带 · 太白桥北望")
        control("北池俯瞰").tap()
        hasText("林带 · 北池俯瞰")
        shot("North pond · east bank and street")
        control("四箴堂").tap()
        hasText("从前坪登上浅灰三级台阶")
        hasText("尺寸为估算")
        control("门廊全景").tap()
        hasText("2019 年的合影中，四牌门廊在乐诚堂钟楼")
        shot("Covered entry")
        control("四箴堂北门").tap()
        hasText("从前坪登上浅灰三级台阶")
        hasText("尺寸为估算")
        shot("Sizhen north entrance · three model steps")
        let walk = web.links.matching(NSPredicate(format: "label BEGINSWITH %@", "走进画面")).firstMatch
        XCTAssertTrue(walk.waitForExistence(timeout: 12))
        if !walk.isHittable { web.swipeUp() }
        XCTAssertTrue(walk.wait(for: \.isHittable, toEqual: true, timeout: 10))
        walk.tap()
        XCTAssertTrue(control("校园地图").exists)
        hasText("四箴堂 · 模拟门廊")
        shot("Entrance from the photograph")

        try open("/?place=gate&view=third&prefetch=0")
        hasText("东门")
        control("自由飞行").tap()
        let land = control("降落")
        XCTAssertTrue(control("下降").exists)
        shot("Flight over the gate")
        land.tap()
        XCTAssertTrue(control("自由飞行").exists)
        XCTAssertTrue(web.descendants(matching: .any)["下降"].firstMatch.waitForNonExistence(timeout: 10))
        shot("Landing at the gate")

        // Retain a separate assertion for the old playable terrain. The
        // photographed eight-step stair belongs to the clock-tower portico.
        try open("/?study=shuren&ground=8&prefetch=0")
        hasText("旧地面对照保留八级台阶")
        hasText("八级台阶拍自钟楼")
        shot("Ground 8 · previous north entrance")
    }

    @MainActor func testWalkAfterReading() throws {
        continueAfterFailure = false
        let app = try safari()
        let web = app.webViews.firstMatch
        // Opening another Safari tab can block XCTest on the system
        // transition for 60 seconds, longer than the entire R12 walk.
        // Use a regular link in the open probe tab so we see the first stop.
        if probeOrigin.isEmpty {
            let url = try XCTUnwrap(URL(string: origin + "/?route=R12&view=first&prefetch=0"))
            XCUIDevice.shared.system.open(url)
        } else {
            let link = web.links["木刻与南院"].firstMatch
            XCTAssertTrue(link.wait(for: \.isHittable, toEqual: true, timeout: 8))
            link.tap()
        }
        // Enter from the plaza in the real guide. The activity should pause
        // this leg, even without pressing the separate pause button first.
        let read = web.buttons["读木刻"].firstMatch
        XCTAssertTrue(read.wait(for: \.isHittable, toEqual: true, timeout: 28))
        read.tap()
        XCTAssertTrue(web.staticTexts["蔡元培题跋节选"].firstMatch.waitForExistence(timeout: 12))
        for (name, title) in [("四箴", "龙璋《坚苦真诚四箴》节选"), ("校训", "胡元倓与明德校训")] {
            web.descendants(matching: .any)[name].firstMatch.tap()
            XCTAssertTrue(web.staticTexts[title].firstMatch.waitForExistence(timeout: 8))
        }
        web.buttons["返回展廊"].firstMatch.tap()
        let resume = web.buttons["继续漫游"].firstMatch
        XCTAssertTrue(resume.wait(for: \.isHittable, toEqual: true, timeout: 10))
        XCTAssertTrue(web.staticTexts["乐诚堂南院"].firstMatch.waitForExistence(timeout: 6))
        shot("Reading stop on the south courtyard walk")
        resume.tap()
        XCTAssertTrue(web.buttons["暂停漫游"].firstMatch.waitForExistence(timeout: 6))
        XCTAssertTrue(web.buttons["自动漫游"].firstMatch.waitForExistence(timeout: 44))
        XCTAssertTrue(web.staticTexts["乐诚堂南院"].firstMatch.waitForExistence(timeout: 6))
        XCTAssertFalse(read.exists)
        shot("South courtyard after leaving the west gallery")
    }
}
