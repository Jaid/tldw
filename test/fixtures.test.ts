import {expect, test} from 'bun:test'

import * as path from 'forward-slash-path'
import fs from 'fs-extra'

import metadata from '#root/package.json' with {type: 'json'}
import {writeReadme} from '#src/index.ts'

import {makeDirectory} from './project.ts'

test('generates a complete project from fragments and only rewrites changed output', async () => {
  await using directory = await makeDirectory()
  const source = path.join(import.meta.dir, 'fixture/large')
  await fs.copy(source, directory.path, {filter: file => {
    const relative = path.relative(source, file)
    return relative !== 'readme.md' && relative !== 'docs/tldw/banner.svg' && !relative.endsWith('.ansi.svg')
  }})
  const result = await writeReadme({}, directory.path)
  const {readmeText, outputFile} = result
  expect(result.status).toBe('created')
  expect(await Bun.file(outputFile).text()).toBe(readmeText)
  const original = await Bun.file(outputFile).stat()
  expect(result.bytes).toBe(original.size)
  expect(readmeText).toContain('# Large tldw fixture')
  expect(readmeText).toContain('## configuration guide\n\n### configuration sources')
  expect(readmeText).toContain('## automation script\n\n```sh')
  expect(readmeText).toContain('Variable `resultBeta` will be something like:\n\n```jsx')
  expect(readmeText).toContain('`fromAction` |  |  | `action-default`')
  expect(readmeText).toContain('![Banner](docs/tldw/banner.svg)')
  expect(readmeText).toContain(`readme generated with tldw v${metadata.version} from ./docs and ./docs/tldw`)
  expect(readmeText).not.toContain('last-commit')
  const asset = (name: string) => Bun.file(path.join(directory.path, 'docs/tldw', name))
  expect(await asset('banner.svg').text()).toContain('Large fixture</text>')
  const terminal = await asset('minimalExample.ansi.svg').text()
  expect(terminal).toContain('data-decoration="windowsTerminal"')
  expect(terminal).toContain('>@fixture/large</text>')
  const repeated = await writeReadme({}, directory.path)
  expect(repeated.status).toBe('unchanged')
  const unchanged = await Bun.file(outputFile).stat()
  expect(unchanged.mtimeMs).toBe(original.mtimeMs)
  await Bun.write(path.join(directory.path, 'docs/notes.md'), 'Edited project notes.')
  const edited = await writeReadme({}, directory.path)
  expect(edited.status).toBe('overwritten')
  expect(await Bun.file(outputFile).text()).toContain('Edited project notes.')
})
