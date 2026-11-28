export type Stackup = { width: number; height: number; dk: number }
export const defaultStackup: Stackup = { width: 0.4, height: 0.2, dk: 4.2 }

// Hammerstad–Jensen quasi-static single microstrip, zero conductor thickness.
// Both dimensions are in mm. Return keys also match the TDR line parameters.
export function microstrip({ width, height, dk }: Stackup) {
  const u = width / height
  if (![width, height, dk].every(Number.isFinite) || width <= 0 || height <= 0 ||
      u < 0.01 || u > 100 || dk < 1 || dk >= 128) {
    throw new RangeError('Expected positive dimensions, 0.01 ≤ W/h ≤ 100 and 1 ≤ εr < 128')
  }
  const a = 1 + Math.log((u ** 4 + (u / 52) ** 2) / (u ** 4 + 0.432)) / 49
              + Math.log1p((u / 18.1) ** 3) / 18.7
  const b = 0.564 * ((dk - 0.9) / (dk + 3)) ** 0.053
  const er = (dk + 1) / 2 + (dk - 1) / 2 * (1 + 10 / u) ** (-a * b)
  const f = 6 + (2 * Math.PI - 6) * Math.exp(-((30.666 / u) ** 0.7528))
  const airOhms = 376.730313668 / (2 * Math.PI) * Math.log(f / u + Math.hypot(1, 2 / u))
  return { z0: airOhms / Math.sqrt(er), er }
}

