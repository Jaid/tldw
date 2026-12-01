import type {SectionContents} from '../src/sections/base/Section.ts'

import {expect, test} from 'bun:test'

import * as path from 'forward-slash-path'
import {stringify} from 'yaml'

import {writeReadme} from '../src/index.ts'
import {ApiSection} from '../src/sections/ApiSection.ts'
import {HeaderSection} from '../src/sections/base/HeaderSection.ts'
import {Section} from '../src/sections/base/Section.ts'
import {CliUsageSection} from '../src/sections/CliUsageSection.ts'
import {DescriptionSection} from '../src/sections/DescriptionSection.ts'
import {DevelopmentSection} from '../src/sections/DevelopmentSection.ts'
import {EnvironmentVariablesSection} from '../src/sections/EnvironmentVariablesSection.ts'
import {ExampleSection} from '../src/sections/ExampleSection.ts'
import {FeaturesSection} from '../src/sections/FeaturesSection.ts'
import {createSections, loadSections} from '../src/sections/index.ts'
import {InstallationSection} from '../src/sections/InstallationSection.ts'
import {LicenseSection} from '../src/sections/LicenseSection.ts'
import {MinimalExampleSection} from '../src/sections/MinimalExampleSection.ts'
import {NotesSection} from '../src/sections/NotesSection.ts'
import {OptionsSection} from '../src/sections/OptionsSection.ts'
import {PageSection} from '../src/sections/PageSection.ts'
import {PropsSection} from '../src/sections/PropsSection.ts'
import {ReadmeSection} from '../src/sections/ReadmeSection.ts'
import {ScreenshotsSection} from '../src/sections/ScreenshotsSection.ts'
import {ShieldsSection} from '../src/sections/ShieldsSection.ts'
import {TryInBrowserSection} from '../src/sections/TryInBrowserSection.ts'
import {UsageSection} from '../src/sections/UsageSection.ts'
import {makeDirectory, makeProject} from './project.ts'

const adjacentScreenshot = (label: string, stem: string) => `console.log("${label}")\n\`\`\`\n\n<img src="docs/tldw/${stem}.ansi.svg"`
test('Description is an inline block and merges metadata with both Markdown locations', async () => {
  await using project = await makeProject({
    description: {
      personal: true,
      link: 'https://example.com/app',
    },
  })
  await Bun.write(path.join(project.projectDirectory, 'docs', 'description.md'), 'Shared description.')
  await Bun.write(path.join(project.args.configDirectory, 'description.md'), 'README description.')
  const section = new DescriptionSection(await project.getContext())
  await loadSections([section])
  const output = section.render()
  expect(output).toContain('Package description.')
  expect(output).toContain('> [!NOTE]')
  expect(output).toContain('Shared description.\n\nREADME description.')
  expect(output).toContain('View online at [example.com](https://example.com/app).')
  expect(output).not.toContain('## description')
})
test('PageSection renders one or more centered host links above Description', async () => {
  await using project = await makeProject({
    page: {
      url: [
        'https://example.com/path',
        'https://docs.example.org/guide',
      ],
    },
  })
  const context = await project.getContext()
  const section = new PageSection(context)
  await loadSections([section])
  expect(section.render()).toBe('<center><a href="https://example.com/path">example.com</a> | <a href="https://docs.example.org/guide">docs.example.org</a></center>')
  const readme = new ReadmeSection(context, [])
  await loadSections([readme])
  const output = readme.render()
  expect(output.indexOf('<center><a href="https://example.com/path">')).toBeLessThan(output.indexOf('Package description.'))
})
test('inline sections use Section priorities around Description', async () => {
  class HighInlineSection extends Section {
    readonly id = 'highInline'

    override load = undefined

    override collectContents(): SectionContents {
      return {content: ['High inline.']}
    }

    override getPriority() {
      return 150
    }
  }
  class LowInlineSection extends Section {
    readonly id = 'lowInline'

    override load = undefined

    override collectContents(): SectionContents {
      return {content: ['Low inline.']}
    }

    override getPriority() {
      return 50
    }
  }
  await using project = await makeProject()
  const context = await project.getContext()
  const readme = new ReadmeSection(context, [
    new LowInlineSection(context),
    new HighInlineSection(context),
  ])
  await loadSections([readme])
  const output = readme.render()
  expect(output.indexOf('High inline.')).toBeLessThan(output.indexOf('Package description.'))
  expect(output.indexOf('Package description.')).toBeLessThan(output.indexOf('Low inline.'))
})
test('ScreenshotsSection discovers project and tldw screenshots in deterministic order', async () => {
  await using project = await makeProject()
  await Bun.write(path.join(project.projectDirectory, 'docs', 'screenshots.md'), 'Screenshot introduction.')
  await Bun.write(path.join(project.projectDirectory, 'docs', 'screenshots', '10-second_image.PNG'), 'project second')
  await Bun.write(path.join(project.projectDirectory, 'docs', 'screenshots', '2-first-image.webp'), 'project first')
  await Bun.write(path.join(project.args.configDirectory, 'screenshots', 'nested', '3-third image.svg'), 'tldw third')
  await Bun.write(path.join(project.args.configDirectory, 'screenshots', 'ignore.txt'), 'not an image')
  const section = new ScreenshotsSection(await project.getContext())
  await loadSections([section])
  expect(section.render()).toBe([
    '## screenshots',
    '',
    'Screenshot introduction.',
    '',
    '![2 first image](docs/screenshots/2-first-image.webp)',
    '',
    '![10 second image](docs/screenshots/10-second_image.PNG)',
    '',
    '![3 third image](docs/tldw/screenshots/nested/3-third%20image.svg)',
  ].join('\n'))
})
test('ShieldsSection includes conventional Markdown after generated shields', async () => {
  await using project = await makeProject()
  await Bun.write(path.join(project.args.configDirectory, 'shields.md'), 'Additional shield context.')
  const section = new ShieldsSection(await project.getContext())
  await loadSections([section])
  const output = section.render() ?? ''
  expect(output).toContain('shieldcn.dev/npm/v/test-package.svg')
  expect(output).toContain('Additional shield context.')
  expect(output.indexOf('shieldcn.dev/npm/v/test-package.svg')).toBeLessThan(output.indexOf('Additional shield context.'))
})
test('FeaturesSection uses flexibleList for package metadata', async () => {
  await using project = await makeProject({}, {
    features: [
      {
        title: 'Fast setup',
        description: 'Starts quickly.',
      },
      'Small API',
    ],
  })
  const section = new FeaturesSection(await project.getContext())
  await loadSections([section])
  expect(section.render()).toBe('## features\n\n- Fast setup – Starts quickly.\n- Small API')
})
test('Markdown fragment heading depth is normalized relative to its section', async () => {
  const standaloneOutputs: Array<string> = []
  const readmeOutputs: Array<string> = []
  for (const localDepth of [1, 2, 3, 4, 5]) {
    await using project = await makeProject()
    const heading = '#'.repeat(localDepth)
    const childHeading = '#'.repeat(localDepth + 1)
    await Bun.write(path.join(project.args.configDirectory, 'notes.md'), [
      `${heading} build`,
      '',
      'Build body.',
      '',
      `${childHeading} details`,
      '',
      'Details body.',
      '',
      '~~~md',
      '# fenced heading',
      '## fenced child',
      '~~~',
    ].join('\n'))
    const context = await project.getContext()
    const notes = new NotesSection(context)
    await loadSections([notes])
    standaloneOutputs.push(notes.render() ?? '')
    const readme = new ReadmeSection(context, [notes])
    await loadSections([readme])
    readmeOutputs.push(readme.render())
  }
  const uniqueStandaloneOutputs = new Set(standaloneOutputs)
  const uniqueReadmeOutputs = new Set(readmeOutputs)
  expect(uniqueStandaloneOutputs.size).toBe(1)
  expect(uniqueReadmeOutputs.size).toBe(1)
  const standalone = standaloneOutputs[0]
  expect(standalone).toContain('## notes\n\n### build\n\nBuild body.')
  expect(standalone).toContain('#### details\n\nDetails body.')
  expect(standalone).toContain('~~~md\n# fenced heading\n## fenced child\n~~~')
})
test('blank and absent sections are omitted without emitting empty headings', async () => {
  await using project = await makeProject()
  await Bun.write(path.join(project.args.configDirectory, 'notes.md'), '  \n\t\n')
  const context = await project.getContext()
  const notes = new NotesSection(context)
  await loadSections([notes])
  const usage = new UsageSection(context)
  await loadSections([usage])
  const license = new LicenseSection(context)
  await loadSections([license])
  expect(notes.render()).toBeNull()
  expect(usage.render()).toBeNull()
  expect(license.render()).toBeNull()
  const readme = new ReadmeSection(context, [notes, usage, license])
  await loadSections([readme])
  expect(readme.render()).not.toMatch(/^## /mu)
})
test('headed sections render nested MarkdownMap contents at the correct depths', async () => {
  await using project = await makeProject()
  const section = new NotesSection(await project.getContext())
  await loadSections([section])
  const contents: SectionContents = {
    content: ['Overview.'],
    sections: {
      Child: {
        content: ['Child content.'],
        sections: {Grandchild: {content: ['Nested content.']}},
      },
    },
  }
  const output = section.renderContents(contents)
  expect(output).toContain('## notes\n\nOverview.')
  expect(output).toContain('### Child\n\nChild content.')
  expect(output).toContain('#### Grandchild\n\nNested content.')
})
test('section priorities preserve the document order when registration order is reversed', async () => {
  await using project = await makeProject()
  const context = await project.getContext()
  const sections = createSections(context)
  await Promise.all(sections.map(section => Bun.write(path.join(project.args.configDirectory, `${section.id}.md`), `${section.id} content.`)))
  const normal = new ReadmeSection(context, sections)
  await loadSections([normal])
  const reversed = new ReadmeSection(context, sections.toReversed())
  await loadSections([reversed])
  const output = normal.render()
  expect(reversed.render()).toBe(output)
  expect(output.match(/^## .+$/gmu)).toEqual([
    '## intro',
    '## screenshots',
    '## minimal example',
    '## features',
    '## installation',
    '## requirements',
    '## setup',
    '## warning',
    '## example',
    '## usage',
    '## advanced usage',
    '## options',
    '## API',
    '## props',
    '## try in browser',
    '## CLI usage',
    '## URL query parameters',
    '## environment variables',
    '## notes',
    '## related',
    '## questions & answers',
    '## legal',
    '## architecture',
    '## development',
    '## license',
    '## third parties',
  ])
})
test('overriding getPriority repositions a headed section', async () => {
  class LateUsageSection extends UsageSection {
    override getPriority() {
      return 5
    }
  }
  await using project = await makeProject()
  await Bun.write(path.join(project.args.configDirectory, 'usage.md'), 'Usage content.')
  await Bun.write(project.args.licenseFile, 'License text.')
  const context = await project.getContext()
  const lateUsage = new LateUsageSection(context)
  await loadSections([lateUsage])
  const sections = createSections(context)
  for (const [index, section] of sections.entries()) {
    if (section.id === 'usage') {
      sections[index] = lateUsage
    }
  }
  const readme = new ReadmeSection(context, sections)
  await loadSections([readme])
  const output = readme.render()
  expect(output.indexOf('## usage')).toBeGreaterThan(output.indexOf('## license'))
})
test('equal priorities preserve registration order', async () => {
  class FirstSection extends HeaderSection {
    readonly id = 'first'

    override getTitle() {
      return 'First'
    }
  }
  class SecondSection extends HeaderSection {
    readonly id = 'second'

    override getTitle() {
      return 'Second'
    }
  }
  await using project = await makeProject()
  await Bun.write(path.join(project.args.configDirectory, 'first.md'), 'First content.')
  await Bun.write(path.join(project.args.configDirectory, 'second.md'), 'Second content.')
  const context = await project.getContext()
  const readme = new ReadmeSection(context, [new SecondSection(context), new FirstSection(context)])
  await loadSections([readme])
  const output = readme.render()
  expect(output.match(/^## .+$/gmu)).toEqual(['## Second', '## First'])
})
test('keyed instances of the same section load and render separate fragments in one README', async () => {
  await using project = await makeProject({
    shields: false,
    generationComment: false,
  }, {description: ''})
  await Bun.write(path.join(project.projectDirectory, 'docs/api.md'), 'Public endpoints.')
  await Bun.write(path.join(project.configDirectory, 'internalApi.md'), 'Internal endpoints.')
  const context = await project.getContext()
  const api = new ApiSection(context)
  const internal = new ApiSection(context, 'internalApi')
  expect([api.id, internal.id]).toEqual(['api', 'api'])
  expect([api.key, internal.key]).toEqual(['api', 'internalApi'])
  const readme = new ReadmeSection(context, [api, internal])
  await loadSections([readme])
  expect(internal.render()).toBe('## internal api\n\nInternal endpoints.')
  expect(readme.render()).toBe('# test-package\n\n## API\n\nPublic endpoints.\n\n## internal api\n\nInternal endpoints.')
})
test('a custom instance key does not change which section settings apply', async () => {
  await using project = await makeProject({notes: false})
  const context = await project.getContext()
  const sections = [new NotesSection(context), new NotesSection(context, 'releaseNotes')]
  expect(await loadSections(sections)).toEqual([])
})
test('a configured file replaces just the registered instance with the matching key', async () => {
  await using project = await makeProject({sections: {releaseNotes: './changes.md'}})
  await Bun.write(path.join(project.configDirectory, 'notes.md'), 'General notes.')
  await Bun.write(path.join(project.configDirectory, 'releaseNotes.md'), 'Unused fragment.')
  await Bun.write(path.join(project.configDirectory, 'changes.md'), 'Release changes.')
  const context = await project.getContext()
  const sections = createSections(context, [new NotesSection(context, 'releaseNotes')])
  const notes = sections.filter(section => section.key === 'notes' || section.key === 'releaseNotes')
  expect(notes.map(section => [section.id, section.key])).toEqual([['notes', 'notes'], ['notes', 'releaseNotes']])
  await loadSections(notes)
  expect(notes.map(section => section.render())).toEqual(['## notes\n\nGeneral notes.', '## release notes\n\nRelease changes.'])
})
test('keyed sections discover their own named code files and asset directories', async () => {
  await using project = await makeProject()
  const docs = path.join(project.projectDirectory, 'docs')
  await Bun.write(path.join(project.configDirectory, 'demo[2].ts'), 'const demo = 2')
  await Bun.write(path.join(docs, 'guide.js'), 'guide()')
  await Bun.write(path.join(docs, 'guide/data.json'), '42')
  await Bun.write(path.join(docs, 'gallery/image.svg'), '<svg/>')
  const context = await project.getContext()
  const example = new MinimalExampleSection(context, 'demo[2]')
  const usage = new UsageSection(context, 'guide')
  const screenshots = new ScreenshotsSection(context, 'gallery')
  const readme = new ReadmeSection(context, [example, usage, screenshots])
  await loadSections([readme])
  expect(example.render()).toContain('```ts\nconst demo = 2\n```')
  expect(usage.collectContents().content).toEqual(['```js\nguide()\n```', '```json\n42\n```'])
  expect(screenshots.render()).toContain('![image](docs/gallery/image.svg)')
  expect(readme.render()).toContain(`readme generated with tldw v${context.tldwVersion} from ./docs and ./docs/tldw`)
})
test('instance keys cannot be blank, multiline or paths', async () => {
  await using project = await makeProject()
  const context = await project.getContext()
  for (const key of ['', ' ', '.', '..', '../notes', String.raw`a\b`, 'one\ntwo']) {
    expect(() => new NotesSection(context, key)).toThrow(TypeError)
  }
})
test('duplicate headed keys fail even when the displayed titles differ', async () => {
  await using project = await makeProject()
  const context = await project.getContext()
  const readme = new ReadmeSection(context, [new ApiSection(context), new NotesSection(context, 'api')])
  await loadSections([readme])
  expect(() => readme.render()).toThrow('Duplicate README section key: api')
})
test('duplicate headed titles fail instead of silently dropping content', async () => {
  await using project = await makeProject()
  const context = await project.getContext()
  const readme = new ReadmeSection(context, [new NotesSection(context), new NotesSection(context)])
  await loadSections([readme])
  expect(() => readme.render()).toThrow('README sections must have unique titles.')
})
test('MIT license formatting uses the configured file in both links', async () => {
  await using project = await makeProject({}, {license: 'MIT'})
  project.args.licenseFile = path.join(project.projectDirectory, 'legal', 'LICENSE #1.md')
  await Bun.write(project.args.licenseFile, 'MIT License\n\nCopyright © 2026 Example <hello@example.com>\n\nPermission is hereby granted.')
  const context = await project.getContext()
  const section = new LicenseSection(context)
  await loadSections([section])
  const expectedUrl = 'https://github.com/example/test-repository/raw/HEAD/legal/LICENSE%20%231.md'
  const output = section.render()
  expect(output).toContain(`[MIT License](${expectedUrl})<br>`)
  expect(output).toContain('Copyright © 2026 Example')
  expect(output).toContain(String.raw`\<hello@example.com>`)
  expect(output).not.toContain('Permission is hereby granted.')
  const result = await writeReadme(project.args)
  expect(result.readmeText.split(expectedUrl)).toHaveLength(3)
})
test('external MIT license files render without a fabricated repository link', async () => {
  await using project = await makeProject({}, {license: 'MIT'})
  await using external = await makeDirectory()
  project.args.licenseFile = path.join(external.path, 'LICENSE')
  await Bun.write(project.args.licenseFile, 'MIT License\n\nCopyright © 2026 Example')
  const context = await project.getContext()
  expect(context.licenseUrl).toBeNull()
  const section = new LicenseSection(context)
  await loadSections([section])
  expect(section.render()).toBe('## license\n\nMIT License<br>\nCopyright © 2026 Example')
})
test('monorepo license links include repository.directory', async () => {
  await using project = await makeProject({}, {repository: {
    url: 'github:example/monorepo',
    directory: 'packages/test-package',
  }})
  project.args.licenseFile = path.join(project.projectDirectory, 'LICENSE.md')
  await Bun.write(project.args.licenseFile, 'MIT License\n\nCopyright © 2026 Example')
  const context = await project.getContext()
  expect(context.licenseUrl).toBe('https://github.com/example/monorepo/raw/HEAD/packages/test-package/LICENSE.md')
})
test('non-MIT licenses use safe code fences and retain their complete text', async () => {
  await using project = await makeProject()
  const license = 'Custom license\n```\nComplete license text.'
  await Bun.write(project.args.licenseFile, license)
  const section = new LicenseSection(await project.getContext())
  await loadSections([section])
  expect(section.render()).toBe(`## license\n\n\`\`\`\`text\n${license}\n\`\`\`\``)
})
test('license Markdown fragments also collect through the base class', async () => {
  await using project = await makeProject()
  await Bun.write(path.join(project.projectDirectory, 'docs', 'license.md'), 'License notes.')
  const section = new LicenseSection(await project.getContext())
  await loadSections([section])
  expect(section.render()).toBe('## license\n\nLicense notes.')
})
test('Development is opt-in but conventional Markdown activates it', async () => {
  await using disabledProject = await makeProject()
  const disabledSection = new DevelopmentSection(await disabledProject.getContext())
  await loadSections([disabledSection])
  expect(disabledSection.active).toBeFalse()
  expect(disabledSection.render()).toBeNull()
  for (const development of [true, {}] as const) {
    await using configuredProject = await makeProject({development})
    const configuredSection = new DevelopmentSection(await configuredProject.getContext())
    await loadSections([configuredSection])
    expect(configuredSection.active).toBeTrue()
    expect(configuredSection.render()).toContain('### setting up')
  }
  await using markdownProject = await makeProject()
  await Bun.write(path.join(markdownProject.args.configDirectory, 'development.md'), 'Project-specific development notes.')
  const markdownSection = new DevelopmentSection(await markdownProject.getContext())
  await loadSections([markdownSection])
  expect(markdownSection.active).toBeTrue()
  expect(markdownSection.render()).toContain('Project-specific development notes.')
  expect(markdownSection.render()).toContain('### setting up')
})
test('mini Markdown files alone enable Development and keep their heading hierarchy', async () => {
  await using project = await makeProject()
  const directory = path.join(project.configDirectory, 'development')
  await Bun.write(path.join(directory, '2-bench.md'), '# Benchmarks_v2\r\n\r\nSome # text.\r\n\r\n## Measurements\r\n\r\n~~~md\r\n# Not another H1\r\n~~~')
  await Bun.write(path.join(directory, '10-changes.md'), '# Before\n\n## Details\n\n# After')
  await Bun.write(path.join(directory, 'concepts.v2.md'), 'Introduction.\n\n# Gallery\n\n## Studio')
  await Bun.write(path.join(directory, 'plain_text_notes.md'), 'No headings here.')
  await Bun.write(path.join(directory, 'nested/ignored.md'), 'Too deep.')
  await Bun.write(path.join(directory, 'ignored.txt'), 'Not Markdown.')
  await Bun.write(path.join(directory, 'empty.md'), ' \n\t')
  const {readmeText} = await writeReadme(project.args)
  expect(readmeText).toContain([
    '## development',
    '### Benchmarks_v2',
    'Some # text.',
    '#### Measurements',
    '~~~md\n# Not another H1\n~~~',
    '### 10-changes',
    '#### Before',
    '##### Details',
    '#### After',
    '### concepts.v2',
    'Introduction.',
    '#### Gallery',
    '##### Studio',
    '### plain text notes',
    'No headings here.',
    '### setting up',
  ].join('\n\n'))
  expect(readmeText).not.toContain('Too deep.')
  expect(readmeText).not.toContain('Not Markdown.')
  expect(readmeText).not.toContain('### empty')
  expect(readmeText).toContain('from ./docs/tldw')
  await Bun.write(path.join(project.configDirectory, 'config.yml'), 'development: false')
  const disabled = await writeReadme(project.args)
  expect(disabled.readmeText).not.toContain('## development')
})
test('headed sections load keyed mini files from both roots once, without changing inline sections', async () => {
  await using project = await makeProject()
  const docs = path.join(project.projectDirectory, 'docs')
  project.args.configDirectory = path.join(project.projectDirectory, 'fragments')
  const key = 'extra[2]'
  await Bun.write(path.join(docs, `${key}.md`), 'Root introduction.')
  await Bun.write(path.join(project.args.configDirectory, `${key}.md`), 'More context.')
  await Bun.write(path.join(docs, key, 'root.md'), '# Root only')
  await Bun.write(path.join(project.args.configDirectory, key, 'extra.md'), 'Extra body.')
  await Bun.write(path.join(docs, 'extra2/wrong.md'), 'Wrong key.')
  await Bun.write(path.join(docs, 'description/ignored.md'), 'Not an inline source.')
  const render = async () => {
    const context = await project.getContext()
    const readme = new ReadmeSection(context, [new NotesSection(context, key)])
    await loadSections([readme])
    return readme.render()
  }
  const output = await render()
  expect(output).toContain('Root introduction.\n\nMore context.\n\n### Root only\n\n### extra\n\nExtra body.')
  expect(output).not.toContain('Wrong key.')
  expect(output).not.toContain('Not an inline source.')
  project.args.configDirectory = docs
  const overlapping = await render()
  expect(overlapping.match(/^### Root only$/gmu)).toHaveLength(1)
})
test('Development exposes nested data instead of embedding Markdown headings', async () => {
  await using project = await makeProject({development: true}, {
    name: '@scope/package',
    repository: {
      url: 'github:example/repository',
      directory: 'packages/package',
    },
    scripts: {
      lint: 'eslint .',
      typecheck: 'tsc',
      test: 'bun test',
      'test:dev': 'bun test --watch',
    },
  })
  const section = new DevelopmentSection(await project.getContext())
  await loadSections([section])
  const contents = section.collectContents()
  expect(Object.keys(contents.sections ?? {})).toEqual(['setting up', 'linting', 'type checking', 'testing', 'testing in development environment'])
  expect(contents.sections?.['setting up'].content?.[0]).toContain('cd repository/packages/package')
  expect(contents.sections?.linting.content?.[0]).toBe('```sh\nbun run lint\n```')
  expect(section.render()).toContain('### testing\n\n```sh\nbun run test\n```')
})
test('Options renders empty and falsy defaults plus structured values', async () => {
  await using project = await makeProject()
  await Bun.write(path.join(project.args.configDirectory, 'usageOptions.yml'), stringify({
    empty: {default: ''},
    disabled: {default: false},
    zero: {default: 0},
    nothing: {default: null},
    structured: {
      default: {enabled: true},
      type: 'Array<string>',
      info: '<em>Details</em>',
    },
    raw: {
      defaultRaw: 'createDefault()',
      type: 'Factory',
    },
  }))
  const section = new OptionsSection(await project.getContext())
  await loadSections([section])
  const output = section.render()
  expect(output).toContain('option | type | default | info')
  expect(output).toContain('`empty` |  | `""`')
  expect(output).toContain('`disabled` |  | `false`')
  expect(output).toContain('`zero` |  | `0`')
  expect(output).toContain('`nothing` |  | `null`')
  expect(output).toContain('`structured` | `Array<string>` | `{"enabled":true}` | <em>Details</em>')
  expect(output).toContain('`raw` | `Factory` | createDefault()')
})
test('Options merges action inputs and explicit option metadata', async () => {
  await using project = await makeProject()
  await Bun.write(path.join(project.projectDirectory, 'action.yml'), stringify({inputs: {token: {
    description: 'Action token.',
    required: true,
    default: 'action default',
  }}}))
  await Bun.write(path.join(project.args.configDirectory, 'usageOptions.yml'), stringify({token: {
    info: 'Explicit info.',
    defaultRaw: 'getToken()',
  }}))
  const section = new OptionsSection(await project.getContext())
  await loadSections([section])
  const output = section.render()
  expect(output).toContain('option |  | default | info')
  expect(output).toContain('`token` | * | getToken() | Explicit info.')
  expect(output).not.toContain('action default')
})
test('Environment Variables merges and sorts records without mutating configuration', async () => {
  await using project = await makeProject({
    environmentVariables: {values: {
      ZED: 'Last.',
      ALPHA: 'Original.',
    }},
  })
  await Bun.write(path.join(project.args.configDirectory, 'envVars.yml'), stringify({ALPHA: 'New | value\nSecond line.'}))
  const context = await project.getContext()
  const section = new EnvironmentVariablesSection(context)
  await loadSections([section])
  const output = section.render()
  expect(output).toContain('ALPHA|New \\| value<br>Second line.\nZED|Last.')
  expect(context.config.environmentVariables === false ? undefined : context.config.environmentVariables.values.ALPHA).toBe('Original.')
})
test('CLI section renders explicit examples and the selected binary', async () => {
  await using project = await makeProject({
    cliUsage: {
      binName: true,
      example: 'tool --input example.txt',
    },
  }, {bin: {tool: './cli.ts'}})
  const section = new CliUsageSection(await project.getContext())
  await loadSections([section])
  const output = section.render()
  expect(output).toContain('## CLI usage')
  expect(output).toContain('```sh\ntool --input example.txt\n```')
  expect(output).toContain('```sh\nbunx test-package\n```')
  expect(output).toContain('```sh\ntool --help\n```')
})
test('CLI and browser sections omit disabled generated content', async () => {
  await using project = await makeProject({
    tryInBrowser: false,
    cliUsage: {binName: false},
  })
  const context = await project.getContext()
  const cli = new CliUsageSection(context)
  await loadSections([cli])
  const browser = new TryInBrowserSection(context)
  await loadSections([browser])
  expect(cli.render()).toBeNull()
  expect(browser.render()).toBeNull()
})
test('browser-ready packages get versioned ESM examples for the console and HTML', async () => {
  await using project = await makeProject({
    tldw: {needsNodeRuntime: false},
    installation: {type: 'production'},
  }, {name: '@example/scoped-package'})
  const context = await project.getContext()
  const browser = new TryInBrowserSection(context)
  await loadSections([browser])
  const installation = new InstallationSection(context)
  await loadSections([installation])
  const url = `https://cdn.jsdelivr.net/npm/${context.pkg.name}@${context.pkg.version}/+esm`
  expect(browser.render()).toContain(`await import("${url}")`)
  expect(installation.render()).toContain(`<script type="module">\n  import * as pkg from "${url}"`)
})
test('GitHub Packages installation preserves its command and explanatory link', async () => {
  await using project = await makeProject({
    installation: {
      type: 'development',
      packageManagers: [],
      version: true,
      githubPackage: true,
    },
  })
  const section = new InstallationSection(await project.getContext())
  await loadSections([section])
  const output = section.render()
  expect(output).toContain('npm install --save-dev @example/test-repository@^1.2.3')
  expect(output).toContain('GitHub Packages')
  expect(output).toContain('<br> (if [configured properly]')
})
test('Usage owns result-only output and variable-result phrasing', async () => {
  await using project = await makeProject({
    example: {resultMayVary: true},
    usage: {resultMayVary: true},
  })
  await Bun.write(path.join(project.args.configDirectory, 'result.js'), '42')
  const section = new UsageSection(await project.getContext())
  await loadSections([section])
  expect(section.render()).toBe('## usage\n\nThe result will be something like:\n\n```js\n42\n```')
})
test('installation respects the selected managers, order and version policy', async () => {
  await using project = await makeProject({installation: {
    type: 'global',
    packageManagers: ['yarn', 'bun'],
    version: true,
  }})
  const global = new InstallationSection(await project.getContext())
  expect(global.getCommands().map(({command}) => command)).toEqual(['yarn dlx test-package@^1.2.3', 'bun add --global test-package@^1.2.3'])
  await Bun.write(path.join(project.configDirectory, 'config.yml'), 'installation: {packageManagers: pnpm}')
  const local = new InstallationSection(await project.getContext())
  expect(local.getCommands().map(({command}) => command)).toEqual(['pnpm add test-package'])
})
test('shields use license metadata by default and honor case-insensitive exclusions', async () => {
  await using project = await makeProject(undefined, {license: 'MIT'})
  const defaults = new ShieldsSection(await project.getContext())
  await loadSections([defaults])
  const output = defaults.render()
  expect(output).toContain('/npm/v/test-package.svg')
  expect(output).toContain('/github/license/example/test-repository.svg')
  expect(output).not.toContain('<picture>')
  await Bun.write(path.join(project.configDirectory, 'config.yml'), stringify({shields: {
    items: ['license', 'bun', 'npmx'],
    exclude: ' LICENSE ',
  }}))
  const explicit = new ShieldsSection(await project.getContext())
  await loadSections([explicit])
  const custom = explicit.render()
  expect(custom).not.toContain('/github/license/')
  expect(custom).toContain('href="https://bun.sh"')
  expect(custom).toContain('mode=dark')
  expect(custom).toContain('mode=light')
  expect(custom).toContain('href="https://npmx.dev/package/test-package"')
})
test('heading and blank-line normalization preserve fenced examples', async () => {
  await using project = await makeProject({tldw: {maxBlankLines: 0}})
  const code = '```md\n```literal\n# inside\n\n\nexample\n````'
  await Bun.write(path.join(project.configDirectory, 'notes.md'), `# before\n\n\n${code}\n\n\n## after`.replaceAll('\n', '\r\n'))
  const {readmeText} = await writeReadme(project.args)
  expect(readmeText).toContain(`## notes\n### before\n${code}\n#### after`)
})
test('examples prefer TypeScript when two files have the same stem', async () => {
  await using project = await makeProject()
  for (const stem of ['example', 'resultNamed']) {
    await Bun.write(path.join(project.configDirectory, `${stem}.ts`), `const ${stem}: number = 1`)
    await Bun.write(path.join(project.configDirectory, `${stem}.js`), 'throw new Error("ignored")')
  }
  const {readmeText} = await writeReadme(project.args)
  expect(readmeText).toContain('```ts\nconst example: number = 1')
  expect(readmeText).toContain('Variable `resultNamed` will be:\n\n```ts\nconst resultNamed: number = 1')
  expect(readmeText).not.toContain('ignored')
})
test('matching ANSI logs generate referenced terminal screenshots directly below scripts', async () => {
  await using project = await makeProject({tldw: {terminal: {prompt: true}}})
  const usageDirectory = path.join(project.args.configDirectory, 'usage')
  await Bun.write(path.join(project.args.configDirectory, 'example.ts'), 'console.log("example")')
  await Bun.write(path.join(project.args.configDirectory, 'example.ansi.log'), '\u{1B}[32mexample output\u{1B}[0m\nsecond line')
  await Bun.write(path.join(project.args.configDirectory, 'minimalExample.ts'), 'console.log("minimal")')
  await Bun.write(path.join(project.args.configDirectory, 'minimalExample.ansi.log'), 'minimal output')
  await Bun.write(path.join(project.args.configDirectory, 'usage.ts'), 'console.log("direct usage")')
  await Bun.write(path.join(project.args.configDirectory, 'usage.ansi.log'), 'direct usage output')
  await Bun.write(path.join(usageDirectory, 'basic.ts'), 'console.log("basic usage")')
  await Bun.write(path.join(usageDirectory, 'basic.ansi.log'), '\u{1B}[36mbasic output\u{1B}[0m')
  await Bun.write(path.join(usageDirectory, 'unpaired.ts'), 'console.log("unpaired")')
  await Bun.write(path.join(usageDirectory, 'orphan.ansi.log'), 'orphan output')
  const context = await project.getContext()
  const example = new ExampleSection(context)
  const minimalExample = new MinimalExampleSection(context)
  const usage = new UsageSection(context)
  await loadSections([example, minimalExample, usage])
  expect(example.render()).toContain(adjacentScreenshot('example', 'example'))
  expect(minimalExample.render()).toContain(adjacentScreenshot('minimal', 'minimalExample'))
  const usageOutput = usage.render()
  expect(usageOutput).toContain(adjacentScreenshot('direct usage', 'usage'))
  expect(usageOutput).toContain(adjacentScreenshot('basic usage', 'usage/basic'))
  const exampleSvg = await Bun.file(path.join(project.args.configDirectory, 'example.ansi.svg')).text()
  expect(exampleSvg).toContain('example&#xA0;output')
  expect(exampleSvg).toContain('./example.ts</text>')
  expect(usageOutput).toContain('```ts\nconsole.log("unpaired")\n```')
  expect(usageOutput).not.toContain('orphan output')
  expect(usageOutput).not.toContain('```log')
  expect(await Bun.file(path.join(usageDirectory, 'orphan.ansi.svg')).exists()).toBeFalse()
  const nestedSvg = await Bun.file(path.join(usageDirectory, 'basic.ansi.svg')).text()
  expect(nestedSvg).toContain('basic&#xA0;output')
  expect(nestedSvg).toContain('./usage/basic.ts</text>')
  await loadSections([usage])
  expect(usage.render()).toBe(usageOutput)
})
for (const svgStrategy of ['bundleSvg', 'bundleImg'] as const) {
  test(`generated SVGs support ${svgStrategy}`, async () => {
    await using project = await makeProject({
      banner: true,
      tldw: {
        svgStrategy,
        terminal: {width: 800},
      },
    })
    await Bun.write(path.join(project.args.configDirectory, 'minimalExample.ts'), 'console.log("minimal")')
    await Bun.write(path.join(project.args.configDirectory, 'minimalExample.ansi.log'), 'minimal output')
    const context = await project.getContext()
    const minimal = new MinimalExampleSection(context)
    const readme = new ReadmeSection(context, [minimal])
    await loadSections([readme])
    const output = readme.render()
    if (svgStrategy === 'bundleSvg') {
      expect(output).toContain('data-terminal="true"')
      const size = /<svg [^>]*width="800" height="(?<height>[\d.]+)" viewBox="0 0 (?<gridWidth>\d+) (?<gridHeight>\d+)"/u.exec(output)?.groups
      expect(Number(size?.gridWidth)).toBeGreaterThan(800)
      expect(Number(size?.height)).toBeCloseTo(800 * Number(size?.gridHeight) / Number(size?.gridWidth), 2)
    } else {
      expect(output.match(/<img src="data:image\/svg\+xml;base64,/gu)).toHaveLength(2)
      expect(output).toContain('alt="Terminal screenshot" width="800"/>')
      expect(output).toContain('alt="Banner"/>')
    }
    expect(await Bun.file(path.join(project.args.configDirectory, 'banner.svg')).exists()).toBeFalse()
    expect(await Bun.file(path.join(project.args.configDirectory, 'minimalExample.ansi.svg')).exists()).toBeFalse()
  })
}
test('terminal columns set the SVG grid independently of the Markdown display width', async () => {
  await using project = await makeProject()
  const file = (name: string) => Bun.file(path.join(project.configDirectory, name))
  await Bun.write(file('minimalExample.ts'), 'console.log("minimal")')
  await Bun.write(file('minimalExample.ansi.log'), 'minimal output')
  const render = async (columns: number, width: false | number) => {
    await Bun.write(file('config.yml'), stringify({tldw: {terminal: {
      columns,
      width,
    }}}))
    const section = new MinimalExampleSection(await project.getContext())
    await loadSections([section])
    const svg = await file('minimalExample.ansi.svg').text()
    const gridWidth = Number(/^<svg [^>]*\bwidth="(?<width>\d+)"/u.exec(svg)?.groups?.width)
    return {
      markdown: section.render(),
      gridWidth,
    }
  }
  const capped = await render(90, 800)
  expect(capped.markdown).toContain('alt="Terminal screenshot" width="800"')
  expect(capped.gridWidth).toBeGreaterThan(800)
  const uncapped = await render(90, false)
  expect(uncapped.markdown).toContain('![Terminal screenshot](docs/tldw/minimalExample.ansi.svg)')
  expect(uncapped.gridWidth).toBe(capped.gridWidth)
  const wider = await render(120, false)
  expect(wider.gridWidth).toBeGreaterThan(uncapped.gridWidth)
})
test('terminal prompt accepts a literal string', async () => {
  await using project = await makeProject({
    tldw: {terminal: {prompt: 'custom prompt'}},
  })
  await Bun.write(path.join(project.args.configDirectory, 'minimalExample.ts'), 'console.log("minimal")')
  await Bun.write(path.join(project.args.configDirectory, 'minimalExample.ansi.log'), 'minimal output')
  const minimalExample = new MinimalExampleSection(await project.getContext())
  await loadSections([minimalExample])
  const svg = await Bun.file(path.join(project.args.configDirectory, 'minimalExample.ansi.svg')).text()
  expect(svg).toContain('custom&#xA0;prompt')
  expect(svg).not.toContain('./minimalExample.ts')
})
test('orphan top-level ANSI logs do not generate SVG files', async () => {
  await using project = await makeProject()
  await Bun.write(path.join(project.args.configDirectory, 'example.ansi.log'), 'orphan example')
  await Bun.write(path.join(project.args.configDirectory, 'minimalExample.ansi.log'), 'orphan minimal')
  const context = await project.getContext()
  const example = new ExampleSection(context)
  const minimalExample = new MinimalExampleSection(context)
  await loadSections([example, minimalExample])
  expect(await Bun.file(path.join(project.args.configDirectory, 'example.ansi.svg')).exists()).toBeFalse()
  expect(await Bun.file(path.join(project.args.configDirectory, 'minimalExample.ansi.svg')).exists()).toBeFalse()
})
test('Result Markdown is inline under Example instead of getting a Result heading', async () => {
  await using project = await makeProject()
  await Bun.write(path.join(project.args.configDirectory, 'result.md'), 'The example result.')
  const section = new ExampleSection(await project.getContext())
  await loadSections([section])
  expect(section.render()).toBe('## example\n\nThe example result.')
})
test('generation comment joins multiple tldw source directories with and', async () => {
  await using project = await makeProject({
    generationComment: true,
  })
  await Bun.write(path.join(project.projectDirectory, 'docs', 'notes.md'), 'Project-level notes.')
  const context = await project.getContext()
  const readme = new ReadmeSection(context, [])
  await loadSections([readme])
  expect(readme.render()).toContain(`readme generated with tldw v${context.tldwVersion} from ./docs and ./docs/tldw`)
})
for (const banner of [false, true]) {
  test(`README keeps a single H1 with banner=${banner}`, async () => {
    await using project = await makeProject({
      banner,
      generationComment: true,
    })
    const readme = new ReadmeSection(await project.getContext())
    await loadSections([readme])
    const output = readme.render()
    expect(output.match(/^# test-package$/gmu)).toHaveLength(1)
    expect(output).toContain('readme generated with tldw v')
    expect(output.endsWith('-->')).toBeTrue()
    expect(output.indexOf('<center>')).toBeLessThan(output.indexOf('# test-package'))
    if (banner) {
      expect(output.indexOf('![Banner](docs/tldw/banner.svg)')).toBeLessThan(output.indexOf('<center>'))
      expect(await Bun.file(path.join(project.args.configDirectory, 'banner.svg')).exists()).toBeTrue()
    } else {
      expect(output.startsWith('<center>')).toBeTrue()
    }
  })
}
test('Usage reads both content directories in order and deduplicates overlapping paths', async () => {
  await using project = await makeProject()
  const docs = path.join(project.projectDirectory, 'docs')
  await Bun.write(path.join(docs, 'usage.md'), 'Project notes.')
  await Bun.write(path.join(docs, 'usage/nested.md'), 'Project example.')
  await Bun.write(path.join(project.configDirectory, 'usage.ts'), 'const unique = true')
  await Bun.write(path.join(project.configDirectory, 'usage/data.json'), '42')
  const collect = async () => {
    const section = new UsageSection(await project.getContext())
    await loadSections([section])
    return section.collectContents().content
  }
  expect(await collect()).toEqual(['Project notes.', '```ts\nconst unique = true\n```', '```json\n42\n```', '# nested\n\nProject example.'])
  project.args.configDirectory = docs
  expect(await collect()).toEqual(['Project notes.', '# nested\n\nProject example.'])
})
test('document rendering omits empty nested headings', async () => {
  class NestedSection extends HeaderSection {
    readonly id = 'nested'

    override collectContents(): SectionContents {
      return {
        content: ['Parent content.'],
        sections: {
          Empty: {},
          Child: {content: ['Child content.']},
        },
      }
    }

    override getTitle() {
      return 'Nested'
    }
  }
  await using project = await makeProject()
  const context = await project.getContext()
  const readme = new ReadmeSection(context, [new NestedSection(context)])
  await loadSections([readme])
  const output = readme.render()
  expect(output).toContain('### Child')
  expect(output).not.toContain('### Empty')
})
test('an otherwise empty document retains its title', async () => {
  await using project = await makeProject({
    shields: false,
    generationComment: false,
  }, {description: ''})
  const readme = new ReadmeSection(await project.getContext(), [])
  await loadSections([readme])
  expect(readme.render()).toBe('# test-package')
})
test('PropsSection renders configured typed props as a compact list by default', async () => {
  await using project = await makeProject({
    props: {entries: {
      optionA: {
        type: 'string',
        default: "'defaultValue'",
        info: 'Description for optionA',
      },
      optionB: {},
      optionC: {
        type: 'number | boolean',
        default: 'true',
      },
      optionD: {
        default: {enabled: true},
      },
      optionE: {
        defaultRaw: 'createDefault()',
      },
    }},
  })
  const section = new PropsSection(await project.getContext())
  await loadSections([section])
  expect(section.render()).toBe([
    '## props',
    '',
    "- `optionA: string = 'defaultValue'` – Description for optionA",
    '- `optionB`',
    '- `optionC: number | boolean = true`',
    '- `optionD = {"enabled":true}`',
    '- `optionE` = createDefault()',
  ].join('\n'))
})
test('PropsSection renders named objects as nested sections with shared ordering', async () => {
  await using project = await makeProject({
    props: {
      entries: {rootValue: {type: 'string'}},
      objects: {
        SecondaryComponent: {
          onChange: {type: '() => void'},
          value: {type: 'string'},
          id: {type: 'string'},
        },
        AnotherSecondaryComponent: [
          {
            id: 'children',
            type: 'ReactNode',
          },
          {
            id: 'disabled',
            type: 'boolean',
            default: 'false',
          },
        ],
      },
    },
  })
  const section = new PropsSection(await project.getContext())
  await loadSections([section])
  const output = section.render() ?? ''
  expect(output).toContain('## props')
  expect(output).toContain('### SecondaryComponent')
  expect(output).toContain('### AnotherSecondaryComponent')
  expect(output.indexOf('- `id: string`')).toBeLessThan(output.indexOf('- `value: string`'))
  expect(output.indexOf('- `value: string`')).toBeLessThan(output.indexOf('- `onChange: () => void`'))
  expect(output.indexOf('- `disabled: boolean = false`')).toBeLessThan(output.indexOf('- `children: ReactNode`'))
})
test('OptionsSection supports list style through the shared options renderer', async () => {
  await using project = await makeProject({
    options: {style: 'list'},
  })
  await Bun.write(path.join(project.args.configDirectory, 'usageOptions.yml'), stringify({
    token: {
      type: 'string',
      default: 'secret',
      info: 'Authentication token.',
      required: true,
    },
  }))
  const section = new OptionsSection(await project.getContext())
  await loadSections([section])
  expect(section.render()).toContain('- * `token: string = secret` – Authentication token.')
})
test('PropsSection supports table style through the shared options renderer', async () => {
  await using project = await makeProject({
    props: {
      order: 'original',
      style: 'table',
      entries: {
        value: {
          type: 'string',
          required: true,
          info: 'Controlled value.',
        },
        disabled: {
          type: 'boolean',
          default: 'false',
        },
      },
    },
  })
  const section = new PropsSection(await project.getContext())
  await loadSections([section])
  expect(section.render()).toContain([
    'option |  | type | default | info',
    '--- | --- | --- | --- | ---',
    '`value` | * | `string` |  | Controlled value.',
    '`disabled` |  | `boolean` | `false`',
  ].join('\n'))
})
