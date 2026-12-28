export type Mat = Float64Array
export type Vec3 = [number, number, number]

export function identity(): Mat {
  return new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
}

export function multiply(a: Mat, b: Mat): Mat {
  const o = new Float64Array(16)
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]
  return o
}

export function pose(x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy: number, sz: number): Mat {
  const d = Math.PI / 180
  const [a, b, c, e, f, g] = [Math.cos(rx * d), Math.sin(rx * d), Math.cos(ry * d), Math.sin(ry * d), Math.cos(rz * d), Math.sin(rz * d)]
  return new Float64Array([
    (f * c + g * b * e) * sx, g * a * sx, (-f * e + g * b * c) * sx, 0,
    (-g * c + f * b * e) * sy, f * a * sy, (g * e + f * b * c) * sy, 0,
    a * e * sz, -b * sz, a * c * sz, 0,
    x, y, z, 1,
  ])
}

export function apply(m: Mat, x: number, y: number, z: number): [number, number, number, number] {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
    m[3] * x + m[7] * y + m[11] * z + m[15],
  ]
}

export function invert(m: Mat): Mat {
  const o = new Float64Array(16)
  const [a, b, c, d, e, f, g, h, i, j, k, l, n, p, q, r] = m
  const s0 = a * f - b * e, s1 = a * g - c * e, s2 = a * h - d * e, s3 = b * g - c * f, s4 = b * h - d * f, s5 = c * h - d * g
  const c0 = i * p - j * n, c1 = i * q - k * n, c2 = i * r - l * n, c3 = j * q - k * p, c4 = j * r - l * p, c5 = k * r - l * q
  const det = s0 * c5 - s1 * c4 + s2 * c3 + s3 * c2 - s4 * c1 + s5 * c0
  if (Math.abs(det) < 1e-18) throw new Error('matrix has no inverse; an element was scaled to exactly 0')
  const v = 1 / det
  o[0] = (f * c5 - g * c4 + h * c3) * v
  o[1] = (-b * c5 + c * c4 - d * c3) * v
  o[2] = (p * s5 - q * s4 + r * s3) * v
  o[3] = (-j * s5 + k * s4 - l * s3) * v
  o[4] = (-e * c5 + g * c2 - h * c1) * v
  o[5] = (a * c5 - c * c2 + d * c1) * v
  o[6] = (-n * s5 + q * s2 - r * s1) * v
  o[7] = (i * s5 - k * s2 + l * s1) * v
  o[8] = (e * c4 - f * c2 + h * c0) * v
  o[9] = (-a * c4 + b * c2 - d * c0) * v
  o[10] = (n * s4 - p * s2 + r * s0) * v
  o[11] = (-i * s4 + j * s2 - l * s0) * v
  o[12] = (-e * c3 + f * c1 - g * c0) * v
  o[13] = (a * c3 - b * c1 + c * c0) * v
  o[14] = (-n * s3 + p * s1 - q * s0) * v
  o[15] = (i * s3 - j * s1 + k * s0) * v
  return o
}

export type Turn = { x: number; y: number; z: number; w: number }

export function spin(m: Mat): Turn {
  const [a, b, c] = [0, 4, 8].map((k) => Math.hypot(m[k], m[k + 1], m[k + 2]))
  const flip = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]) < 0 ? -1 : 1
  const [r00, r10, r20, r01, r11, r21, r02, r12, r22] = [(m[0] / a) * flip, (m[1] / a) * flip, (m[2] / a) * flip, m[4] / b, m[5] / b, m[6] / b, m[8] / c, m[9] / c, m[10] / c]
  const big = Math.max(r00, r11, r22, r00 + r11 + r22)
  const q =
    big === r00 + r11 + r22 ? [r21 - r12, r02 - r20, r10 - r01, 1 + big]
    : big === r00 ? [1 + r00 - r11 - r22, r01 + r10, r02 + r20, r21 - r12]
    : big === r11 ? [r01 + r10, 1 + r11 - r00 - r22, r12 + r21, r02 - r20]
    : [r02 + r20, r12 + r21, 1 + r22 - r00 - r11, r10 - r01]
  const size = Math.hypot(...q)
  return { x: q[0] / size, y: q[1] / size, z: q[2] / size, w: q[3] / size }
}

export function turned([x, y, z]: Vec3, q: Turn): Vec3 {
  const [a, b, c] = [2 * (q.y * z - q.z * y), 2 * (q.z * x - q.x * z), 2 * (q.x * y - q.y * x)]
  return [x + q.w * a + q.y * c - q.z * b, y + q.w * b + q.z * a - q.x * c, z + q.w * c + q.x * b - q.y * a]
}

export function reverse(q: Turn): Turn {
  return { x: -q.x, y: -q.y, z: -q.z, w: q.w }
}

export function between(a: Turn, b: Turn, k: number): Turn {
  const dot = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w
  const way = dot < 0 ? -1 : 1
  const angle = Math.acos(Math.min(1, Math.abs(dot)))
  const [p, q] = angle < 1e-4 ? [1 - k, k * way] : [Math.sin((1 - k) * angle) / Math.sin(angle), (Math.sin(k * angle) / Math.sin(angle)) * way]
  return { x: a.x * p + b.x * q, y: a.y * p + b.y * q, z: a.z * p + b.z * q, w: a.w * p + b.w * q }
}

export function blend(a: Mat, b: Mat, k: number): Mat {
  if (k === 0) return a
  if (k === 1) return b
  const [from, to] = [spin(a), spin(b)]
  const turn = between(from, to, k)
  const backA = reverse(from), backB = reverse(to)
  const own = (m: Mat, back: Turn, c: number) => turned([m[c], m[c + 1], m[c + 2]], back)
  const o = new Float64Array(16)
  for (const c of [0, 4, 8]) {
    const [p, q] = [own(a, backA, c), own(b, backB, c)]
    o.set(turned([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k], turn), c)
  }
  for (let i = 12; i < 16; i++) o[i] = a[i] + (b[i] - a[i]) * k
  return o
}
