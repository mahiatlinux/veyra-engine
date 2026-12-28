const STEP = 1 / 960
const LEAD = 2

export class Clock {
  private readonly marks: Float64Array

  constructor(pace: (t: number) => number, duration: number) {
    this.marks = new Float64Array(Math.ceil((duration + LEAD * 2) / STEP) + 1)
    this.marks[0] = -LEAD
    for (let i = 1; i < this.marks.length; i++) {
      const t = (i - 0.5) * STEP - LEAD
      const speed = t < 0 ? 1 : pace(t)
      if (!(speed > 0)) throw new Error(`a clock runs at ${speed} at ${t.toFixed(2)} s; its pace has to stay above 0`)
      this.marks[i] = this.marks[i - 1] + speed * STEP
    }
  }

  at(t: number): number {
    const p = (t + LEAD) / STEP
    const i = Math.min(this.marks.length - 2, Math.max(0, Math.floor(p)))
    return this.marks[i] + (this.marks[i + 1] - this.marks[i]) * (p - i)
  }

  when(own: number): number {
    let [low, high] = [0, this.marks.length - 1]
    while (high - low > 1) {
      const middle = (low + high) >> 1
      if (this.marks[middle] <= own) low = middle
      else high = middle
    }
    return (low + (own - this.marks[low]) / (this.marks[high] - this.marks[low])) * STEP - LEAD
  }
}
