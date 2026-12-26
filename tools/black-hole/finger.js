/**
 * A finger on the iPhone or iPad in Xcode's simulator: the Mac's own mouse, on its
 * window, which reaches the page as a touch does, by way of iOS. For the hand
 * that Safari's driver has presses there and doesn't let go.
 *
 *   osascript -l JavaScript finger.js SHAPE X Y [ACROSS]
 *
 * SHAPE is the phone's screen, its height by its width; X and Y are a place on it,
 * from 0 to 1; ACROSS, how far to drag from there. It says where the screen is.
 * (For osascript alone: neither Node nor a browser knows ObjC, delay or Application.)
 */
/* oxlint-disable no-undef, no-unused-vars, new-cap -- osascript's own */
ObjC.import('CoreGraphics')

function run([shape, x, y, across]) {
  const simulator = Application('System Events').processes.byName('Simulator')
  simulator.frontmost = true
  delay(1)
  const within = (one) => {
    try {
      return one.uiElements()
    } catch {
      return []
    }
  }
  const windows = simulator.windows()
  const parts = windows.flatMap(within)
  const all = [...parts, ...parts.flatMap(within), ...windows].map((one) => ({ is: `${one.role()} ${one.subrole()}`, at: one.position(), size: one.size() }))
  // (The one of its shape: around it are a title and, perhaps, a drawing of the phone.)
  const screen = all.find(({ size: [w, h] }) => w > 100 && Math.abs(h / w - shape) < 0.01 * shape)
  if (!screen) return JSON.stringify({ all })
  const place = (by) => ({ x: screen.at[0] + (Number(x) + by) * screen.size[0], y: screen.at[1] + y * screen.size[1] })
  const does = (what, by) => $.CGEventPost($.kCGHIDEventTap, $.CGEventCreateMouseEvent(null, what, place(by), $.kCGMouseButtonLeft))
  does($.kCGEventMouseMoved, 0)
  delay(0.3)
  does($.kCGEventLeftMouseDown, 0)
  delay(0.08)
  if (across) {
    for (let i = 1; i <= 15; i++) {
      does($.kCGEventLeftMouseDragged, (i / 15) * across)
      delay(0.02)
    }
    delay(0.4)
  }
  does($.kCGEventLeftMouseUp, Number(across ?? 0))
  return JSON.stringify({ screen })
}
