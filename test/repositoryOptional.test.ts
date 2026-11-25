import {expect, test} from 'bun:test'

import {writeReadme} from '#src/index.ts'

import {makeProject} from './project.ts'

test.each([undefined, 'gitlab:example/project', 'https://gitlab.com/example/project.git', 'https://notgithub.com/example/project.git'])('generates a README without a GitHub repository (%s)', async repository => {
  await using project = await makeProject({development: true}, {
    repository,
    license: 'MIT',
    scripts: {test: 'bun test'},
  })
  const context = await project.getContext()
  expect(context.slug).toBeNull()
  expect(context.licenseUrl).toBeNull()
  const {readmeText} = await writeReadme(project.args)
  expect(readmeText).toContain('shieldcn.dev/npm/v/test-package.svg')
  expect(readmeText).not.toContain('shieldcn.dev/github/license/')
  expect(readmeText).toContain('bun run test')
  expect(readmeText).not.toContain('git clone')
})
test('GitHub-specific features explain their repository requirement', async () => {
  await using shields = await makeProject({shields: {items: ['issues']}}, {repository: undefined})
  await expect(writeReadme(shields.args)).rejects.toThrow(/shield "issues" requires .*GitHub/u)
  await using install = await makeProject({installation: {githubPackage: true}}, {repository: undefined})
  await expect(writeReadme(install.args)).rejects.toThrow(/GitHub Packages installation requires .*GitHub/u)
})
