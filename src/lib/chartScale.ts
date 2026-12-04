/** Các mốc trục "đẹp" (bội của 1, 2, 5 × 10ⁿ) từ 0 đến ≥ max, khoảng `target` khoảng. */
export function niceTicks(max: number, target = 4): number[] {
  if (!(max > 0)) return [0]
  const rough = max / target
  const pow = 10 ** Math.floor(Math.log10(rough))
  const step = ([1, 2, 5, 10].find((m) => m * pow >= rough) ?? 10) * pow
  const ticks: number[] = []
  for (let v = 0; v < max + step; v += step) ticks.push(v)
  return ticks
}

/** Hàm co giãn tuyến tính [d0, d1] → [r0, r1] */
export function linear(d0: number, d1: number, r0: number, r1: number): (v: number) => number {
  const k = d1 === d0 ? 0 : (r1 - r0) / (d1 - d0)
  return (v) => r0 + (v - d0) * k
}

/** Path cột: đầu bo `r` px, chân vuông (đứng trên đường gốc). */
export function columnPath(x: number, y: number, w: number, h: number, r = 4): string {
  const rr = Math.min(r, w / 2, h)
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`
}
