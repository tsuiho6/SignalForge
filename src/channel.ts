/** Real power-wave port resistances. GHz, metres, ns and dB/m at 1 GHz. */
export type Channel = { z0: number; er: number; length: number; loss: number; load: number }
export const txOhms = 50
export const channelDefaults = { length: 0.3, loss: 4, load: 75, rate: 4 }
type Complex = [number, number]
export const amplitude = ([re, im]: Complex) => Math.hypot(re, im)

function divide(re: number, im: number, denRe: number, denIm: number): Complex {
  const power = denRe * denRe + denIm * denIm
  return [(re * denRe + im * denIm) / power, (im * denRe - re * denIm) / power]
}

export function channelResponse(c: Channel, source = txOhms) {
  if (!Object.values(c).every(Number.isFinite) || c.z0 <= 0 || c.load <= 0 ||
      c.er < 1 || c.length < 0 || c.loss < 0 || !Number.isFinite(source) || source <= 0) throw new RangeError('Invalid channel')
  const delay = c.length * Math.sqrt(c.er) / 0.299792458
  const sourceGamma = (source - c.z0) / (source + c.z0)
  const loadGamma = (c.load - c.z0) / (c.load + c.z0)
  const transmission = 2 * c.z0 * Math.sqrt(source * c.load) * 2 /
    ((source + c.z0) * (c.load + c.z0))
  return { delay, at(ghz: number) {
    if (!Number.isFinite(ghz) || ghz < 0) throw new RangeError('Expected a nonnegative frequency')
    // sqrt(f) attenuation and its associated phase lag (skin-effect approximation).
    const attenuation = c.loss * c.length * Math.sqrt(ghz) * Math.LN10 / 20
    const phase = -2 * Math.PI * ghz * delay - attenuation
    const scale = Math.exp(-attenuation)
    const re = scale * Math.cos(phase), im = scale * Math.sin(phase)
    const roundRe = re * re - im * im, roundIm = 2 * re * im
    const denRe = 1 - sourceGamma * loadGamma * roundRe, denIm = -sourceGamma * loadGamma * roundIm
    return {
      s11: divide(-sourceGamma + loadGamma * roundRe, loadGamma * roundIm, denRe, denIm),
      s21: divide(transmission * re, transmission * im, denRe, denIm)
    }
  }}
}

// Radix-2 Fourier transform; each complex pair is stored in parallel arrays.
function transform(re: Float64Array, im: Float64Array, inverse = false) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    while (j & bit) { j ^= bit; bit >>= 1 }
    j ^= bit
    if (i < j) {
      ;[re[i], re[j]] = [re[j], re[i]]
      ;[im[i], im[j]] = [im[j], im[i]]
    }
  }
  for (let span = 2; span <= n; span *= 2) {
    for (let j = 0; j < span / 2; j++) {
      const angle = (inverse ? 2 : -2) * Math.PI * j / span
      const cos = Math.cos(angle), sin = Math.sin(angle)
      for (let i = j; i < n; i += span) {
        const k = i + span / 2
        const r = re[k] * cos - im[k] * sin, v = re[k] * sin + im[k] * cos
        re[k] = re[i] - r; im[k] = im[i] - v
        re[i] += r; im[i] += v
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n }
}

export const samplesPerUI = 32
const bits: number[] = []
let register = 127
for (let i = 0; i < 127; i++) {
  bits.push(register >> 6)
  register = ((register << 1) & 127) | (((register >> 6) ^ (register >> 5)) & 1)
}
bits.push(0) // Balance the repeated 128-bit test word.
export function patternIndex(index:number) {
  return ((index % bits.length) + bits.length) % bits.length
}
export function patternBit(index:number) { return bits[patternIndex(index)] }
export type EyeResolution = 32 | 64 | 128
function encodeWord(word:number[], resolution:EyeResolution) {
  const count=word.length*resolution
  const txRe=Float64Array.from({length:count},(_,i)=>word[Math.floor(i/resolution)])
  const txIm=new Float64Array(count)
  transform(txRe,txIm)
  return {word,txRe,txIm}
}
const originalWord=encodeWord(bits,samplesPerUI)

export function eyeDiagram(c: Channel, rate: number) {
  return eyeFromResponse(channelResponse(c), rate, 0.5 * Math.sqrt(c.load / txOhms))
}

// Vload / Vopen = S21 × ½√(Rload/Rsource) for real matched ports.
export function eyeFromResponse(model: ReturnType<typeof channelResponse>, rate: number, voltageScale: number, flippedBit?:number, resolution:EyeResolution=samplesPerUI) {
  if (!Number.isFinite(rate) || rate <= 0) throw new RangeError('Invalid NRZ rate')
  if (flippedBit!==undefined && (!Number.isInteger(flippedBit) || flippedBit<0 || flippedBit>=bits.length))
    throw new RangeError('Invalid bit in periodic word')
  const {word,txRe,txIm}=flippedBit===undefined && resolution===samplesPerUI ? originalWord :
    encodeWord(flippedBit===undefined?bits:bits.map((b,i)=>i===flippedBit?1-b:b),resolution)
  const count=txRe.length
  const re = new Float64Array(count), im = new Float64Array(count)
  for (let k = 0; k <= count / 2; k++) {
    const freq = k * rate / bits.length
    const [sr, si] = model.at(freq).s21
    // One-pole TX, 40 ps 10–90% rise. Align only the nominal one-way flight time.
    const [hr, hi] = divide(sr * voltageScale, si * voltageScale, 1, 2*Math.PI*freq*0.04/Math.log(9))
    const angle = 2*Math.PI*freq*model.delay
    const ar = hr*Math.cos(angle) - hi*Math.sin(angle), ai = hr*Math.sin(angle) + hi*Math.cos(angle)
    re[k] = txRe[k]*ar - txIm[k]*ai
    im[k] = txRe[k]*ai + txIm[k]*ar
    if (k > 0 && k < count/2) { re[count-k] = re[k]; im[count-k] = -im[k] }
  }
  im[count/2] = 0
  transform(re, im, true)
  let minOne = Infinity, maxZero = -Infinity, minOneTrace=0, maxZeroTrace=0
  const traces = word.map((bit,b)=>{
    const middle = re[b*resolution + resolution/2]
    if (bit===1 && middle<minOne) {minOne=middle; minOneTrace=b}
    if (bit===0 && middle>maxZero) {maxZero=middle; maxZeroTrace=b}
    return Array.from({length:2*resolution+1},(_,i)=>
      re[(count+b*resolution+i-resolution/2)%count])
  })
  return { traces, opening: Math.max(0,minOne-maxZero), minOne, maxZero, minOneTrace, maxZeroTrace }
}

