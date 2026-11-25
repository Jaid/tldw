import {afterAll, expect, test} from 'bun:test'
import os from 'node:os'

import * as path from 'forward-slash-path'
import fs from 'fs-extra'

const root = path.join(import.meta.dir, '..')
const cliFile = path.join(root, 'src', 'cli.ts')
const tempDirectories: Array<string> = []
const createTempDirectory = async () => {
  const tempDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'tldw-'))
  tempDirectories.push(tempDirectory)
  return tempDirectory
}
const runCli = async (args: Array<string>, cwd = root) => {
  const subprocess = Bun.spawn(['bun', cliFile, ...args], {
    cwd,
    stdout: 'pipe',
    stderr: 'pipe',
  })
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(subprocess.stdout).text(),
    new Response(subprocess.stderr).text(),
    subprocess.exited,
  ])
  return {
    exitCode,
    stderr,
    stdout,
  }
}
afterAll(async () => {
  await Promise.all(tempDirectories.map(tempDirectory => fs.remove(tempDirectory)))
})
test('prints the package version', async () => {
  const packageJson = await Bun.file(path.join(root, 'package.json')).json() as {version: string}
  const result = await runCli(['--version'])
  expect(result.exitCode).toBe(0)
  expect(result.stdout).toBe(`v${packageJson.version}\n`)
  expect(result.stderr).toBe('')
})
test('resolves default config and license paths relative to the package file', async () => {
  const tempDirectory = await createTempDirectory()
  const callerDirectory = path.join(tempDirectory, 'caller')
  const projectDirectory = path.join(callerDirectory, 'fixture')
  const outputFile = path.join(callerDirectory, 'out', 'readme.md')
  await fs.ensureDir(path.join(callerDirectory, 'docs', 'tldw'))
  await fs.ensureDir(projectDirectory)
  await fs.writeJson(path.join(projectDirectory, 'package.json'), {
    name: 'fixture-project',
    version: '1.2.3',
    description: 'Fixture project',
    repository: 'https://github.com/Jaid/fixture-project.git',
  }, {spaces: 2})
  await fs.outputFile(path.join(callerDirectory, 'docs', 'tldw', 'usage.md'), 'This must not be loaded.')
  await fs.outputFile(path.join(callerDirectory, 'license.txt'), 'Wrong License Text')
  const result = await runCli(['--package-file', 'fixture/package.json', '--output-file', 'out/readme.md'], callerDirectory)
  expect(result.exitCode).toBe(0)
  const output = await Bun.file(outputFile).text()
  expect(output).not.toContain('This must not be loaded.')
  expect(output).not.toContain('Wrong License Text')
})
