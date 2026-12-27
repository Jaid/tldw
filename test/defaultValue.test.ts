import {expect, test} from 'bun:test'

import {formatDefaultValue} from '#src/lib/defaultValue.ts'

test('structured defaults preserve JavaScript values and leave paths readable', () => {
  const value = {
    path: 'v1/logs',
    pattern: /abc/giu,
    numbers: [NaN, -0],
  }
  expect(formatDefaultValue({default: value})).toBe('{"path":"v1/logs","pattern":new RegExp("abc", "giu"),"numbers":[NaN,-0]}')
})
