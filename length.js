// Lengths are integer millimetres. A blank unit contributes zero.
function digits(text, max) {
  const value = String(text).normalize('NFKC').trim()
  if (!/^[0-9]+$/.test(value) || Number(value) > max) return null
  return Number(value)
}

export function measurement(cm, mm) {
  const part = (text, max) => String(text).trim() === '' ? 0 : digits(text, max)
  const c = part(cm, 999), m = part(mm, 9)
  if (c === null || m === null) return null
  return c * 10 + m || null
}

export function prediction(text) {
  return digits(text, 9999) || null
}

export function targetLength(project, size) {
  if (project === 1) return 350
  if (!Number.isInteger(size) || size < 1 || size > 9999) return null
  if (project === 0) return size + 30
  if (project === 2) return size + 200
  return null
}

export function stitchGoal(target, sample) {
  if (!Number.isInteger(target) || !Number.isInteger(sample) ||
      target < 1 || target > 10199 || sample < 1 || sample > 9999) return null
  // Integer ceiling of (10 * target) / sample, with no per-stitch rounding.
  const goal = Math.floor((10 * target + sample - 1) / sample)
  return goal <= 9999 ? goal : null
}

export function formatLength(mm) {
  const cm = Math.floor(mm / 10), rest = mm % 10
  return cm && rest ? cm + 'cm ' + rest + 'mm' : cm ? cm + 'cm' : rest + 'mm'
}

export function bounds(target, sample) {
  const lower = Math.floor(target / sample) * 10
  return {lower, upper:target % sample === 0 ? lower : lower + 10}
}

// Include the first groups and both sides of the target even for long chains.
export function tensTable(target, sample) {
  if (stitchGoal(target, sample) === null) return []
  const lower = Math.floor(target / sample)
  const groups = lower <= 5
    ? Array.from({length:Math.max(3,lower + 1)}, (_, i) => i + 1)
    : [1, 2, 3, lower - 1, lower, lower + 1]
  return groups.map(n => ({stitches:n * 10, mm:n * sample}))
}

// Both submitted measurements and restored plans use these limits (mm).
const inRange = (mm, low, high) => Number.isInteger(mm) && mm >= low && mm <= high
export function invalidMeasure(project, sample, size) {
  if (!inRange(sample, 20, 150)) return 'sample'
  if (project === 0 && !inRange(size, 50, 450)) return 'size'
  if (project === 2 && !inRange(size, 80, 250)) return 'size'
  return null
}

export function goalReason(target, sample) {
  const goal = stitchGoal(target, sample)
  if (goal === null) return ''
  const {lower} = bounds(target, sample)
  const rest = target % sample
  if (!rest) return lower + '目で ちょうど' + formatLength(target) + 'になるよ。'
  if (!lower) {
    const fewer = 10 - goal
    const ten = '10目で' + formatLength(sample)
    if (!fewer) return ten + '。目あてより' + formatLength(sample - target) + 'だけ長いよ。'
    return ten + 'だから、' + fewer + '目くらい へらすと近いよ。'
  }
  return lower + '目で' + formatLength(target - rest) + '。あと' + formatLength(rest) +
    'だから、' + (goal - lower) + '目くらい ふやすよ。'
}
