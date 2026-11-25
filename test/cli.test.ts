import {expect, test} from 'bun:test'

import {createMemoryTerminal} from 'clerc'
import * as path from 'forward-slash-path'

import metadata from '#root/package.json' with {type: 'json'}
import {cli} from '#src/cli.ts'

import {makeDirectory} from './project.ts'

test('the executable reports its package version', async () => {
  const result = await Bun.$`bun ${path.join(import.meta.dir, '../src/cli.ts')} --version`.quiet()
  expect(result.text().trim()).toBe(`${metadata.name} v${metadata.version}`)
})
test('CLI rejects unknown flags and documents the supported paths', async () => {
  const terminal = createMemoryTerminal()
  const invalid = await cli.run(['--output-fiel', 'out.md'], {terminal})
  expect(invalid.exitCode).not.toBe(0)
  expect(terminal.stderrText()).toContain('--output-fiel')
  terminal.clear()
  const help = await cli.run(['--help'], {terminal})
  expect(help.exitCode).toBe(0)
  expect(terminal.stdoutText()).toContain('--output-file')
})
test('CLI resolves defaults beside the package and explicit paths from the working directory', async () => {
  await using caller = await makeDirectory()
  const terminal = createMemoryTerminal({cwd: caller.path})
  const write = (file: string, text: string) => Bun.write(path.join(caller.path, file), text)
  await write('fixture/package.json', JSON.stringify({name: 'cli-fixture'}))
  await write('fixture/docs/tldw/notes.md', 'Package notes.')
  await write('fixture/license.txt', 'Package license.')
  await write('custom/notes.md', 'Caller notes.')
  await write('COPYING', 'Caller license.')
  const first = await cli.run(['-p', 'fixture/package.json'], {terminal})
  expect(first.exitCode).toBe(0)
  const readme = await Bun.file(path.join(caller.path, 'readme.md')).text()
  expect(readme).toContain('Package notes.')
  expect(readme).toContain('Package license.')
  const second = await cli.run(['--package-file=fixture/package.json', '-ccustom', '-l', 'COPYING', '-o', 'out/doc.md'], {terminal})
  expect(second.exitCode).toBe(0)
  const custom = await Bun.file(path.join(caller.path, 'out/doc.md')).text()
  expect(custom).toContain('Caller notes.')
  expect(custom).toContain('Caller license.')
  expect(custom).not.toContain('Package notes.')
})
