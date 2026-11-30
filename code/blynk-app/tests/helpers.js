// Builds a synthetic 478-point face so the engine can be tested without a camera or model.
export const W = 640
export const H = 480

export function makeFace({ ear = 0.3, span = 0.3, irisH = 0.5, irisV = 0.5, cx = 0.5, cy = 0.45 } = {}) {
  const lm = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }))
  const ew = span * 0.28
  const vPx = ear * ew * W
  const vN = vPx / H
  const set = (i, x, y) => (lm[i] = { x, y, z: 0 })
  // eye A (image left): outer 33 -> inner 133
  const aOuter = cx - span / 2
  const aInner = aOuter + ew
  set(33, aOuter, cy); set(133, aInner, cy)
  set(160, aOuter + ew / 3, cy - vN / 2); set(158, aOuter + (2 * ew) / 3, cy - vN / 2)
  set(144, aOuter + ew / 3, cy + vN / 2); set(153, aOuter + (2 * ew) / 3, cy + vN / 2)
  set(159, aOuter + ew / 2, cy - vN / 2); set(145, aOuter + ew / 2, cy + vN / 2)
  // eye B (image right): inner 362 -> outer 263
  const bOuter = cx + span / 2
  const bInner = bOuter - ew
  set(362, bInner, cy); set(263, bOuter, cy)
  set(385, bInner + ew / 3, cy - vN / 2); set(387, bInner + (2 * ew) / 3, cy - vN / 2)
  set(380, bInner + ew / 3, cy + vN / 2); set(373, bInner + (2 * ew) / 3, cy + vN / 2)
  set(386, bInner + ew / 2, cy - vN / 2); set(374, bInner + ew / 2, cy + vN / 2)
  // irises
  set(468, aOuter + irisH * ew, cy - vN / 2 + irisV * vN)
  set(473, bInner + irisH * ew, cy - vN / 2 + irisV * vN)
  return lm
}

export function fakeStorage() {
  const saved = []
  return { saved, saveBreakRecord: async (r) => { saved.push(r) } }
}
