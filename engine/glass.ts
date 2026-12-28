import type { Common, Shape, World } from './world.ts'

type Glass = Common & {
  radius: number
  fill?: string
  night: number
  lean: number
  phase: number
  profile: number
  depth: number
  refraction: number
  softness: number
  tiltX: number
  tiltY: number
}

function shader(profile: number, refraction: number, tinted: boolean) {
  return `
mat3 turn(vec3 a) {
  vec3 s = sin(a);
  vec3 c = cos(a);
  mat3 z = mat3(c.z, s.z, 0.0, -s.z, c.z, 0.0, 0.0, 0.0, 1.0);
  mat3 y = mat3(c.y, 0.0, -s.y, 0.0, 1.0, 0.0, s.y, 0.0, c.y);
  mat3 x = mat3(1.0, 0.0, 0.0, 0.0, c.x, s.x, 0.0, -s.x, c.x);
  return z * y * x;
}

float drop(vec3 p, float time) {
  vec3 q = abs(vec3(p.xy, p.z * (1.0 / depth)));
  ${profile === 2.5 ? 'q = q * q * sqrt(q);' : `q = pow(q, vec3(${profile.toFixed(9)}));`}
  float body = pow(q.x + q.y + q.z, ${(1 / profile).toFixed(9)}) - 0.86;
  float swell = sin(p.x * 2.6 + time * 0.55 + phase)
    * sin(p.y * 2.3 - time * 0.43 + phase * 2.1)
    + 0.5 * sin(p.z * 3.1 + p.x * 1.9 + time * 0.38);
  return body + swell * 0.045;
}

vec3 slope(vec3 p, float time) {
  vec2 e = vec2(0.012, -0.012);
  return normalize(
    e.xyy * drop(p + e.xyy, time)
    + e.yyx * drop(p + e.yyx, time)
    + e.yxy * drop(p + e.yxy, time)
    + e.xxx * drop(p + e.xxx, time));
}

float panel(vec3 d, vec3 from, vec2 half_size, float soft) {
  vec3 z = normalize(from);
  vec3 x = normalize(cross(vec3(0.0, 1.0, 0.0), z));
  vec3 y = cross(z, x);
  float facing = max(dot(d, z), 0.001);
  vec2 q = abs(vec2(dot(d, x), dot(d, y)) / facing) - half_size;
  float edge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  return (1.0 - smoothstep(-soft * softness, soft * softness, edge)) * smoothstep(0.0, 0.15, dot(d, z));
}

float studio(vec3 d) {
  float key = panel(d, vec3(-0.7, 1.0, 0.7), vec2(0.5, 0.3), 0.34);
  float strip = panel(d, vec3(1.25, -0.15, 0.2), vec2(0.1, 0.9), 0.2);
  float floor_light = panel(d, vec3(-0.2, -1.1, 0.1), vec2(0.9, 0.16), 0.4);
  return key + strip * 0.6 + floor_light * 0.28 + 0.05 * (d.y * 0.5 + 0.5);
}

vec4 paint(vec4 color, vec2 uv, vec2 p, float t) {
  float time = t + 4.0;
  vec2 local = (uv - 0.5) * vec2(2.8, -2.8);
  float pixel = max(length(dFdx(local)), length(dFdy(local)));
  float radius = length(local);
  if (radius > 1.4) return vec4(0.0);
  vec2 fallen = local + vec2(0.0, 0.3);
  float shade = (1.0 - night) * 0.1 * exp(-dot(fallen, fallen) * 1.9) * (1.0 - smoothstep(1.0, 1.4, radius));
  mat3 m = turn(vec3(
    tiltX + 0.12 * sin(time * 0.19 + phase),
    tiltY + 0.14 * sin(time * 0.16 + phase * 1.3),
    lean + 0.08 * sin(time * 0.13 + phase)));
  vec3 ro = vec3(local, 1.5) * m;
  vec3 rd = vec3(0.0, 0.0, -1.0) * m;
  float z = 0.35;
  float near = 1.0;
  for (int i = 0; i < 40; i++) {
    float d = drop(ro + rd * z, time);
    near = min(near, d);
    if (d < 0.003 || z > 2.8) break;
    z += d * 0.62;
  }
  float cover = 1.0 - smoothstep(0.0, 2.4 * pixel, near - 0.003);
  if (cover <= 0.0) return vec4(0.0, 0.0, 0.0, shade);
  vec3 n = m * slope(ro + rd * z, time);
  float facing = clamp(n.z, 0.0, 1.0);
  float fresnel = 0.05 + 0.95 * pow(1.0 - facing, 3.6);
  float mirror = studio(reflect(vec3(0.0, 0.0, -1.0), n));
  vec3 through = refract(vec3(0.0, 0.0, -1.0), n, ${refraction.toFixed(9)});
  float inside = studio(normalize(vec3(-through.x * 2.2, -through.y * 2.2, 0.55)));
  float rim = pow(1.0 - facing, 2.4) * (0.35 + 0.65 * smoothstep(-0.7, 0.9, n.y - n.x * 0.45));
  float glow = (1.0 - smoothstep(-0.1, 1.2, length(local - vec2(0.38, -0.46)))) * (0.35 + 0.65 * (1.0 - facing));
  vec3 black = vec3(0.034, 0.034, 0.037)
    + vec3(0.045, 0.047, 0.052) * (n.y * 0.5 + 0.5)
    + mirror * (0.3 + 0.7 * fresnel) * vec3(0.8, 0.83, 0.88)
    + rim * vec3(0.3, 0.315, 0.345)
    + glow * vec3(0.13, 0.138, 0.155)
    + inside * (1.0 - fresnel) * vec3(0.06, 0.064, 0.072);
  vec3 pearl = vec3(0.925, 0.927, 0.935) + 0.05 * n.y
    + mirror * (0.06 + 0.4 * fresnel)
    + inside * 0.05
    - vec3(0.17, 0.165, 0.15) * pow(1.0 - facing, 2.0) * (0.8 - n.y * 0.5);
  vec3 lit = clamp(mix(pearl, black, night), 0.0, 1.0);
  float alpha = cover + shade * (1.0 - cover);
  return vec4(lit * (cover / alpha), alpha)${tinted ? " * color" : ""};
}`
}

export function glass(w: World, options: Glass): Shape {
  const { radius, night, lean, phase, profile, depth, refraction, softness, tiltX, tiltY, ...pose } = options
  return w.shape({
    ...pose, w: radius * 2.8, h: radius * 2.8, shader: shader(profile, refraction, pose.fill !== undefined),
    uniforms: { night, lean, phase, depth, softness, tiltX, tiltY },
  })
}
