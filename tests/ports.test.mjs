import test from 'node:test'
import assert from 'node:assert/strict'
import { csv, parseRows, reference } from '../src/reference.mjs'
import { runPort } from '../src/ports.mjs'

test('malformed native rows cannot be silently coerced into zero', () => {
  assert.throws(() => parseRows('3,,6,0,0\n'))
  assert.throws(() => parseRows('0,1,2,0,0,0\n'))
  assert.deepEqual(parseRows(csv(reference())), reference())
  assert.throws(() => runPort('unknown', ''), /port/)
})
