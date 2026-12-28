export type Hit = { t: number; strength: number }
export type Music = { hits: Hit[]; bars: { t: number; energy: number }[] }

export function drops({ bars, hits }: Music) {
  const result: Hit[] = []
  for (let i = 1; i < bars.length; i++) {
    const { t, energy } = bars[i]
    const rise = energy - bars[i - 1].energy
    if (rise < 0.12 || energy < 0.4) continue
    let attack: Hit | undefined
    for (const hit of hits) {
      if (Math.abs(hit.t - t) <= 0.09 && (!attack || hit.strength > attack.strength)) attack = hit
    }
    if (attack) result.push({ t: attack.t, strength: rise * attack.strength })
  }
  return result
}

export function strongest(events: Hit[], from: number, to: number, kind: string) {
  if (!Number.isFinite(from) || !Number.isFinite(to) || from >= to) throw new Error(`${kind} needs an increasing time range`)
  let best: Hit | undefined
  for (const e of events) if (e.t >= from && e.t < to && (!best || e.strength > best.strength)) best = e
  if (!best) throw new Error(`no measured ${kind} between ${from} and ${to} seconds`)
  return best.t
}
