import XCTest
import UIKit

final class CampusUITests: XCTestCase {
    // Portrait iPhone 17, default camera at Siyuan Gate. Sample both sides of
    // the stationary suit above the controls. Road markings, the red car and
    // the wardrobe panel all lack at least one of these two paint regions.
    private func gatePaint(_ image: UIImage, gold: Bool) throws -> Bool {
        let screen = try XCTUnwrap(image.cgImage)
        let width = CGFloat(screen.width), height = CGFloat(screen.height)
        XCTAssertLessThan(width, height)
        let area = CGRect(x: width * 0.23, y: height * 0.518,
                          width: width * 0.54, height: height * 0.242)
        let crop = try XCTUnwrap(screen.cropping(to: area.integral))
        let space = try XCTUnwrap(CGColorSpace(name: CGColorSpace.sRGB))
        let flags = CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
        let w = 216, h = 208
        let context = try XCTUnwrap(CGContext(data: nil, width: w, height: h,
                                              bitsPerComponent: 8, bytesPerRow: w * 4,
                                              space: space, bitmapInfo: flags))
        context.interpolationQuality = .high
        context.draw(crop, in: CGRect(x: 0, y: 0, width: w, height: h))
        defer { withExtendedLifetime(context) {} }
        let pixels = try XCTUnwrap(context.data).assumingMemoryBound(to: UInt8.self)
        var red = [0, 0], white = [0, 0], amber = [0, 0]
        for pixel in 0..<(w * h) {
            let side = (pixel % w) / (w / 2)
            let offset = pixel * 4
            let r = Int(pixels[offset]), g = Int(pixels[offset + 1]), b = Int(pixels[offset + 2])
            if r > 140 && r > g + 68 && r > b + 48 { red[side] += 1 }
            if r > 180 && g > 190 && b > 188 { white[side] += 1 }
            if r > 152 && g > 95 && r > b + 53 { amber[side] += 1 }
        }
        print("Gate panels red \(red) white \(white) amber \(amber)")
        return (0...1).allSatisfy { side in
            red[side] > 120 && (gold
                ? amber[side] > 380 && amber[side] > white[side]
                : white[side] > 400 && amber[side] < 250)
        }
    }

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
        func shot(_ name: String, _ sample: XCUIScreenshot? = nil) {
            let capture = XCTAttachment(screenshot: sample ?? XCUIScreen.main.screenshot())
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
        func expectSuit(_ finish: String) {
            let label = "当前角色 · 长风机甲 · " + finish
            let rendered = web.descendants(matching: .any)
                .matching(NSPredicate(format: "label == %@", label)).firstMatch
            XCTAssertTrue(rendered.waitForExistence(timeout: 35), label)
        }
        func verifyGatePaint(_ finish: String, _ name: String) throws {
            expectSuit(finish)
            // Safari can announce the completed draw before the simulator
            // presents its WebGL surface. Do not wake the scene with a tap.
            let start = ProcessInfo.processInfo.systemUptime
            var first = true
            while true {
                let frame = XCUIScreen.main.screenshot()
                let elapsed = ProcessInfo.processInfo.systemUptime - start
                let visible = try gatePaint(frame.image, gold: finish == "曜金")
                print("Gate presentation \(finish) after \(elapsed) s visible \(visible)")
                if visible && elapsed <= 5 {
                    shot(name, frame)
                    return
                }
                if first { shot(name + " initial frame", frame) }
                if elapsed >= 5 {
                    shot(name + " timeout", frame)
                    XCTFail("No visible \(finish) at Siyuan Gate within five seconds")
                    return
                }
                first = false
                RunLoop.current.run(until: Date().addingTimeInterval(0.2))
            }
        }
        _ = button("建筑白模")
        shot("00 Minhang whitebox")
        button("全景沙盘").tap()
        button("放大").tap()
        shot("01 Zoomed sandbox")
        button("全校鸟瞰").tap()
        button("校园地点").tap()
        button("思源门").tap()
        button("换个角度").tap()
        // Give the selected high-detail cell one more rendering interval.
        _ = button("从这里漫游")
        RunLoop.current.run(until: Date().addingTimeInterval(1.0))
        shot("02 Siyuan Gate")
        button("从这里漫游").tap()
        _ = button("选择地点")
        try verifyGatePaint("霜刃", "03 Walk")
        button("暂停与设置").tap()
        button("角色与载具").tap()
        _ = button("霜刃")
        shot("03a Changfeng finish")
        button("曜金").tap()
        _ = button("选择地点")
        try verifyGatePaint("曜金", "03b Changfeng gold")
        let stick = web.descendants(matching: .any)
            .matching(NSPredicate(format: "label == %@", "移动摇杆")).firstMatch
        let start = stick.exists ? stick.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)) :
            web.coordinate(withNormalizedOffset: CGVector(dx: 0.17, dy: 0.90))
        start.press(forDuration: 0.15, thenDragTo: start.withOffset(CGVector(dx: 0, dy: -44)),
                    withVelocity: .slow, thenHoldForDuration: 1.25)
        expectSuit("曜金")
        shot("04 First steps")
        button("切换视角 V").tap()
        shot("04a First person")
        button("切换视角 V").tap()
        button("骑行").tap()
        _ = button("驾驶")
        shot("05 Bicycle")
        button("驾驶").tap()
        _ = button("刹车")
        shot("06 Driver")
        button("飞行").tap()
        let rise = button("上升")
        rise.press(forDuration: 0.5)
        rotate(.landscapeLeft)
        button("上升").press(forDuration: 1.3)
        shot("07 Flight landscape")
        rotate(.portrait)
        button("步行").tap()
        _ = button("跳跃")
        button("选择地点").tap()
        button("第三餐饮大楼").tap()
        button("传送至门口").tap()
        func verifyDining() {
            let location = web.descendants(matching: .any)
                .matching(NSPredicate(format: "label == %@", "当前位置 · 第三餐饮大楼")).firstMatch
            XCTAssertTrue(location.waitForExistence(timeout: 20))
        }
        verifyDining()
        expectSuit("曜金")
        shot("08 Third dining hall")
        button("校园总览").tap()
        _ = button("建筑白模")
        button("返回漫游").tap()
        verifyDining()
        button("打开地图").tap()
        _ = button("搜索地点")
        shot("09 Restored map")
        button("关闭").tap()
        _ = button("校园导览")
        expectSuit("曜金")
        shot("10 Restored walk")
    }
}
