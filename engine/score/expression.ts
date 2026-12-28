export type Scope = { value: (name: string, member: string | null) => number; call: (name: string, args: number[], words: string[]) => number }
export type Expression = { run: (scope: Scope) => number; names: Set<string> }

type Node = (s: Scope) => number

const TOKEN = /\s*(?:(\d+\.?\d*|\.\d+)|([A-Za-z_]\w*(?:\[\d+\])?(?:\.[A-Za-z_]\w*)?)|'([^']*)'|(<=|>=|==|!=|&&|\|\||[-+*/%^()<>?:,]))/y
const BINARY: Record<string, [number, (a: number, b: number) => number]> = {
  '||': [1, (a, b) => (a !== 0 || b !== 0 ? 1 : 0)],
  '&&': [2, (a, b) => (a !== 0 && b !== 0 ? 1 : 0)],
  '==': [3, (a, b) => (a === b ? 1 : 0)],
  '!=': [3, (a, b) => (a !== b ? 1 : 0)],
  '<': [4, (a, b) => (a < b ? 1 : 0)],
  '>': [4, (a, b) => (a > b ? 1 : 0)],
  '<=': [4, (a, b) => (a <= b ? 1 : 0)],
  '>=': [4, (a, b) => (a >= b ? 1 : 0)],
  '+': [5, (a, b) => a + b],
  '-': [5, (a, b) => a - b],
  '*': [6, (a, b) => a * b],
  '/': [6, (a, b) => a / b],
  '%': [6, (a, b) => ((a % b) + b) % b],
  '^': [8, (a, b) => a ** b],
}

type Token = { kind: 'number' | 'name' | 'word' | 'sign' | 'end'; text: string }

function tokens(source: string): Token[] {
  const out: Token[] = []
  const end = source.trimEnd().length
  TOKEN.lastIndex = 0
  while (TOKEN.lastIndex < end) {
    const from = TOKEN.lastIndex
    const m = TOKEN.exec(source)
    if (!m) throw new Error(`cannot read "${source}" at "${source.slice(from)}"`)
    if (m[1] !== undefined) out.push({ kind: 'number', text: m[1] })
    else if (m[2] !== undefined) out.push({ kind: 'name', text: m[2] })
    else if (m[3] !== undefined) out.push({ kind: 'word', text: m[3] })
    else out.push({ kind: 'sign', text: m[4] })
  }
  out.push({ kind: 'end', text: 'the end' })
  return out
}

export function parse(source: string): Expression {
  const list = tokens(source)
  const names = new Set<string>()
  let k = 0
  const fail = (wanted: string): never => {
    throw new Error(`"${source}": expected ${wanted}, found ${list[k].text}`)
  }
  const sign = (text: string) => list[k].kind === 'sign' && list[k].text === text
  const take = (text: string) => {
    if (!sign(text)) fail(text)
    k++
  }

  const atom = (): Node => {
    const token = list[k++]
    if (token.kind === 'number') {
      const v = Number(token.text)
      return () => v
    }
    if (token.kind === 'sign' && token.text === '(') {
      const inside = choice()
      take(')')
      return inside
    }
    if (token.kind === 'sign' && token.text === '-') {
      const right = climb(7)
      return (s) => -right(s)
    }
    if (token.kind !== 'name') {
      k--
      return fail('a number or a name')
    }
    if (sign('(')) {
      k++
      const args: Node[] = []
      const words: string[] = []
      while (!sign(')')) {
        if (list[k].kind === 'word') words.push(list[k++].text)
        else args.push(choice())
        if (!sign(')')) take(',')
      }
      k++
      names.add(`${token.text}()`)
      return (s) => s.call(token.text, args.map((a) => a(s)), words)
    }
    names.add(token.text)
    const dot = token.text.indexOf('.')
    const [name, member] = dot < 0 ? [token.text, null] : [token.text.slice(0, dot), token.text.slice(dot + 1)]
    return (s) => s.value(name, member)
  }

  const climb = (floor: number): Node => {
    let left = atom()
    while (list[k].kind === 'sign' && list[k].text in BINARY && BINARY[list[k].text][0] >= floor) {
      const [strength, join] = BINARY[list[k++].text]
      const a = left
      const b = climb(strength + 1)
      left = (s) => join(a(s), b(s))
    }
    return left
  }

  const choice = (): Node => {
    const test = climb(1)
    if (!sign('?')) return test
    k++
    const yes = choice()
    take(':')
    const no = choice()
    return (s) => (test(s) !== 0 ? yes(s) : no(s))
  }

  const run = choice()
  if (list[k].kind !== 'end') fail('the end')
  return { run, names }
}
