import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parse, type Scope } from '../engine/score/expression.ts'

const scope: Scope = {
  value: (name, member) => ({ i: 3, t: 0.5, 'card.x': 40, 'row[2].y': -8 })[member ? `${name}.${member}` : name] as number,
  call: (name, args, words) => (name === 'max' ? Math.max(...args) : words.length),
}
const run = (source: string) => parse(source).run(scope)

test('arithmetic follows the usual order', () => {
  assert.equal(run('2 + 3 * 4'), 14)
  assert.equal(run('(2 + 3) * 4'), 20)
  assert.equal(run('10 - 4 - 3'), 3)
  assert.equal(run('-2 ^ 2'), -4)
  assert.equal(run('-7 % 5'), 3)
  assert.equal(run('i-1'), 2)
})

test('names, members, calls and choices', () => {
  assert.equal(run('card.x + i * 2'), 46)
  assert.equal(run('row[2].y'), -8)
  assert.equal(run('max(1, i, 2)'), 3)
  assert.equal(run("noise('a', 2)"), 1)
  assert.equal(run('i % 2 == 1 ? 10 : 20'), 10)
  assert.equal(run('i > 5 ? 1 : i > 2 ? 2 : 3'), 2)
})

test('names are reported', () => {
  assert.deepEqual([...parse('t * card.x + max(1, 2)').names], ['t', 'card.x', 'max()'])
})

test('broken source says what is wrong', () => {
  assert.throws(() => parse('2 +'), /expected a number or a name, found the end/)
  assert.throws(() => parse('(1 + 2'), /expected \)/)
  assert.throws(() => parse('1 2'), /expected the end, found 2/)
  assert.throws(() => parse('a & b'), /cannot read/)
})
