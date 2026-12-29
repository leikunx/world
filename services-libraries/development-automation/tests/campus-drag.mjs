// The page records the first compass change in window.trial.entered.
export async function dragCampus(page, cdp, phone, { x, y }) {
  const touch = async (type, x) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }],
    });
  const release = () => (phone ? touch("touchEnd", 0) : page.mouse.up());

  if (!phone) await page.mouse.move(x, y);
  try {
    if (phone) await touch("touchStart", x);
    else await page.mouse.down();
    for (let i = 1; i <= 92; i++) {
      const pos = x + Math.round(Math.sin(i / 13) * Math.min(140, x * 0.66));
      if (phone) await touch("touchMove", pos);
      else await page.mouse.move(pos, y);
      if (i === 2)
        await page.waitForFunction(() => window.trial.entered > 0, null, { timeout: 4500 });
    }
  } catch (error) {
    // A failed acknowledgement may still have left the pointer down.
    try {
      await release();
    } catch {
      // A disconnected target must not hide the original input or timeout error.
    }
    throw error;
  }
  await release();
}
