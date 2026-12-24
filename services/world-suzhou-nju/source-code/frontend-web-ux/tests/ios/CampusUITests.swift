import XCTest
import UIKit

final class CampusUITests: XCTestCase {
    @MainActor func testCampusWalkAndResume() throws {
        continueAfterFailure = false
        let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        safari.activate()
        let web = safari.webViews.firstMatch
        XCTAssertTrue(web.waitForExistence(timeout: 35))
        if safari.buttons["Close"].exists &&
            safari.staticTexts["View Bookmarks, Share Menu, and Open Tabs"].exists {
            safari.buttons["Close"].firstMatch.tap()
        }
        func shot(_ name: String) {
            let capture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
            capture.name = name
            capture.lifetime = .keepAlways
            add(capture)
        }
        func button(_ name: String) -> XCUIElement {
            // WebKit reports aria-pressed controls as switches on iOS.
            let target = web.descendants(matching: .any)
                .matching(NSPredicate(format: "label == %@", name)).firstMatch
            let wait = XCTNSPredicateExpectation(
                predicate: NSPredicate(format: "exists == true AND enabled == true AND hittable == true"),
                object: target)
            XCTAssertEqual(XCTWaiter.wait(for: [wait], timeout: 40), .completed, name)
            return target
        }
        func rotate(_ orientation: UIDeviceOrientation) {
            XCUIDevice.shared.orientation = orientation
            let ready = XCTNSPredicateExpectation(predicate: NSPredicate { item, _ in
                guard let page = item as? XCUIElement, page.exists else { return false }
                let frame = page.frame
                return !frame.isEmpty && (orientation.isLandscape ? frame.width > frame.height : frame.height > frame.width)
            }, object: web)
            XCTAssertEqual(XCTWaiter.wait(for: [ready], timeout: 15), .completed)
        }
        _ = button("建筑白模")
        shot("00 NJUSuzhou whitebox")
        button("全景沙盘").tap()
        let start = button("从南门出发")
        XCTAssertFalse(web.buttons["继续上次"].exists)
        shot("01 NJUSuzhou overview")
        // Hide labels so the tap hits the author's library roof itself.
        button("地图图层").tap()
        button("地名").tap()
        button("地图图层").tap()
        button("查地点").tap()
        let field = web.searchFields.firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: 15))
        field.tap()
        field.typeText("library\n")
        button("取消选择").tap()
        web.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        _ = button("在此步行")
        XCTAssertTrue(web.staticTexts["西区图书馆"].firstMatch.waitForExistence(timeout: 10))
        XCTAssertFalse(web.staticTexts["西区图书馆附近"].exists)
        shot("01a Library roof selected")
        button("取消选择").tap()
        button("全校鸟瞰 · Home").tap()
        button("地图图层").tap()
        button("地名").tap()
        button("地图图层").tap()
        button("俯视与斜视 · V").tap()
        button("朝北 N").tap()
        button("原作导览").tap()
        button("连续航线 · 2 分钟").tap()
        button("暂停漫游").tap()
        button("下一段").tap()
        shot("01b Paused flight")
        button("退出漫游").tap()
        start.tap()
        let forward = button("前进")
        forward.press(forDuration: 1.1)
        shot("02 South gate")
        button("第一视角 V").tap()
        _ = button("第三视角 V")
        shot("02b First person")
        button("第三视角 V").tap()
        button("骑行 B").tap()
        _ = button("下车 B")
        button("跑车 E").tap()
        _ = button("下车 E")
        shot("02c Sports coupe")
        button("飞行 F").tap()
        _ = button("开伞 F")
        rotate(.landscapeLeft)
        button("左转").press(forDuration: 0.5)
        // Let the takeoff finish. A held lift button must wake a still
        // flight in Safari without a second gesture or a horizontal move.
        let takeoff = web.descendants(matching: .any)
            .matching(NSPredicate(format: "label ENDSWITH %@", "离地 84 米")).firstMatch
        XCTAssertTrue(takeoff.waitForExistence(timeout: 12))
        button("上升").press(forDuration: 1.1)
        let raised = web.descendants(matching: .any)
            .matching(NSPredicate(format: "label CONTAINS %@ AND NOT (label ENDSWITH %@)",
                                  "离地 ", "离地 84 米")).firstMatch
        XCTAssertTrue(raised.waitForExistence(timeout: 8))
        let value = try XCTUnwrap(raised.label.components(separatedBy: "离地 ").last?.split(separator: " ").first)
        let height = try XCTUnwrap(Int(value))
        XCTAssertGreaterThan(height, 84)
        print("Flight rose above takeoff height to ", height)
        shot("03 Flying in landscape")
        button("沙盘 Esc").tap()
        _ = button("继续上次")
        // A switch can appear hittable to XCTest while Safari clips it
        // below the landscape toolbar. Require the page to change modes.
        let pan = button("平移")
        let orbit = button("旋转")
        let pressed = try XCTUnwrap(orbit.value as? String)
        XCTAssertNotEqual(pan.value as? String, pressed)
        for target in [pan, orbit] {
            target.tap()
            let changed = XCTNSPredicateExpectation(
                predicate: NSPredicate(format: "value == %@", pressed),
                object: target)
            XCTAssertEqual(XCTWaiter.wait(for: [changed], timeout: 6), .completed, target.label)
        }
        shot("04 Landscape overview")
        rotate(.portrait)
        let reload = safari.buttons["ReloadButton"].firstMatch
        XCTAssertTrue(reload.waitForExistence(timeout: 12))
        reload.tap()
        button("继续上次").tap()
        _ = button("开伞 F")
        shot("05 Resumed flight")
        _ = button("加速")
        button("开伞 F").tap()
        _ = button("复飞 F")
        shot("06 Parachute")
        _ = button("飞行 F")
        shot("07 Touchdown")
        button("沙盘 Esc").tap()
        _ = button("从南门出发")
    }
}
