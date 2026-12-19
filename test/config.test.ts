import type {Config} from '../src/config.schema.ts'
import type {SectionLoadResult} from '../src/sections/base/Section.ts'

import {expect, test} from 'bun:test'
import {existsSync} from 'node:fs'

import * as path from 'forward-slash-path'

import configSchema, {sectionSchemas} from '../src/config.schema.ts'
import {writeReadme} from '../src/index.ts'
import {DevelopmentSection} from '../src/sections/DevelopmentSection.ts'
import {ExampleSection} from '../src/sections/ExampleSection.ts'
import {loadSections} from '../src/sections/loadSections.ts'
import {ReadmeSection} from '../src/sections/ReadmeSection.ts'
import {makeProject} from './project.ts'

test('schema defaults and boolean shorthand produce section-scoped options', () => {
  const config = configSchema.parse({
    installation: true,
    development: false,
  })
  expect(config.installation).toEqual({
    type: 'production',
    packageManagers: ['npm'],
    version: false,
    githubPackage: false,
  })
  expect(config.development).toBeFalse()
  expect(config.description).toEqual({
    personal: false,
    link: null,
    linkName: null,
  })
  expect(config.page).toBeFalse()
  expect(config.example).toEqual({resultMayVary: false})
  expect(config.usage).toEqual({resultMayVary: false})
  expect(config.sections).toEqual({})
  expect(config.options).toEqual({style: 'table'})
  expect(config.props).toEqual({
    entries: {},
    objects: {},
    order: 'jaid',
    style: 'list',
  })
  expect(config.tldw).toEqual({
    maxBlankLines: 1,
    needsNodeRuntime: true,
    svgStrategy: 'file',
    terminal: {
      columns: 120,
      decoration: false,
      prompt: false,
      width: 768,
    },
  })
  expect(configSchema.parse({}).installation).toBeUndefined()
  expect(configSchema.parse({installation: 'development'}).installation).toEqual({
    type: 'development',
    packageManagers: ['npm'],
    version: false,
    githubPackage: false,
  })
  expect(configSchema.parse({page: 'https://example.com/path'}).page).toEqual({url: 'https://example.com/path'})
  expect(configSchema.parse({page: ['https://example.com', 'https://docs.example.com']}).page).toEqual({
    url: ['https://example.com', 'https://docs.example.com'],
  })
})
for (const input of [
  {installation: {type: 'unknown'}},
  {installation: {
    type: 'development',
    packageManagers: ['missing-manager'],
  }},
  {unknownSection: false},
  {description: {personal: 'yes'}},
  {page: true},
  {page: {}},
  {page: {url: []}},
  {page: 'not a URL'},
  {sections: {troubleshooting: false}},
  {sections: {troubleshooting: ''}},
  {tldw: {maxBlankLines: -1}},
  {tldw: {maxBlankLines: 1.5}},
  {tldw: {svgStrategy: 'inline'}},
  {tldw: {terminal: {prompt: 1}}},
  {tldw: {terminal: {columns: 0}}},
  {tldw: {terminal: {columns: 1.5}}},
  {tldw: {terminal: {decoration: 'macTerminal'}}},
  {tldw: {terminal: {width: 0}}},
  {tldw: {terminal: {width: 1.5}}},
  {options: {style: 'grid'}},
  {props: {style: 'grid'}},
  {props: {order: 'random'}},
  {props: {entries: [{type: 'string'}]}},
  {props: {entries: {value: {
    default: 1,
    defaultRaw: '1',
  }}}},
  {props: {objects: {Broken: [{type: 'string'}]}}},
]) {
  test(`schema rejects invalid or misplaced configuration: ${JSON.stringify(input)}`, () => {
    expect(configSchema.safeParse(input).success).toBeFalse()
  })
}
test('missing config files use defaults without creating files', async () => {
  await using project = await makeProject()
  expect(await project.read()).toEqual({
    ...configSchema.parse({}),
    shields: {
      items: null,
      exclude: [],
      githubActions: false,
    },
  })
  expect(existsSync(project.configDirectory)).toBeFalse()
})
test('config.ts runs as a Bun module with sibling imports and top-level await', async () => {
  await using project = await makeProject()
  await Bun.write(path.join(project.configDirectory, 'settings.ts'), "export const production = 'production' as const\n")
  await Bun.write(path.join(project.configDirectory, 'title.txt'), 'TypeScript configuration')
  await Bun.write(path.join(project.configDirectory, 'config.ts'), [
    "import {production} from './settings.ts'",
    'const title: string = await Bun.file(import.meta.dir + "/title.txt").text()',
    'export default {banner: {text: title}, installation: {type: production}, development: false}',
  ].join('\n'))
  const config = await project.read()
  expect(config.banner).toEqual({text: 'TypeScript configuration'})
  expect(config.installation).toEqual({
    type: 'production',
    packageManagers: ['npm'],
    version: false,
    githubPackage: false,
  })
  expect(config.development).toBeFalse()
})
test('TypeScript overrides YAML while preserving nested settings and replacing arrays', async () => {
  await using project = await makeProject({
    installation: {
      type: 'development',
      packageManagers: ['bun', 'npm'],
      version: true,
    },
    banner: {
      text: 'YAML title',
      font: 'monospace',
    },
    description: {
      personal: true,
      linkName: 'YAML link',
    },
    environmentVariables: {values: {
      ALPHA: 'YAML',
      BETA: 'YAML',
    }},
    shields: {
      items: ['license'],
      exclude: ['actions'],
    },
    sections: {
      yamlOnly: './yaml.md',
      shared: './old.md',
    },
  })
  await Bun.write(path.join(project.configDirectory, 'config.ts'), [
    'export default {',
    "  installation: {packageManagers: ['pnpm']},",
    "  banner: {text: 'TypeScript title'},",
    "  description: {link: 'https://example.com'},",
    "  environmentVariables: {values: {BETA: 'TypeScript', GAMMA: 'TypeScript'}},",
    "  shields: {items: ['bun']},",
    "  sections: {typescriptOnly: './ts.md', shared: './new.md'},",
    '}',
  ].join('\n'))
  const config = await project.read()
  expect(config.installation).toEqual({
    type: 'development',
    packageManagers: ['pnpm'],
    version: true,
    githubPackage: false,
  })
  expect(config.banner).toEqual({
    text: 'TypeScript title',
    font: 'monospace',
  })
  expect(config.description).toEqual({
    personal: true,
    linkName: 'YAML link',
    link: 'https://example.com',
  })
  expect(config.environmentVariables).toEqual({values: {
    ALPHA: 'YAML',
    BETA: 'TypeScript',
    GAMMA: 'TypeScript',
  }})
  expect(config.shields).toEqual({
    items: [['bun']],
    exclude: ['actions'],
    githubActions: false,
  })
  expect(config.sections).toEqual({
    yamlOnly: './yaml.md',
    shared: './new.md',
    typescriptOnly: './ts.md',
  })
})
test('section false replaces an object and an object can enable a disabled section', async () => {
  await using project = await makeProject({
    installation: {
      type: 'development',
      version: true,
    },
    development: false,
  })
  await Bun.write(path.join(project.configDirectory, 'config.ts'), 'export default {installation: false, development: {}}')
  const config = await project.read()
  expect(config.installation).toBeFalse()
  expect(config.development).toEqual({})
})
test('TypeScript config and imported settings refresh on subsequent reads', async () => {
  await using project = await makeProject()
  const settingsFile = path.join(project.configDirectory, 'settings.ts')
  const configFile = path.join(project.configDirectory, 'config.ts')
  await Bun.write(settingsFile, 'export default 1')
  await Bun.write(configFile, "import value from './settings.ts'\nexport default {tldw: {maxBlankLines: value}}")
  const initial = await project.read()
  expect(initial.tldw.maxBlankLines).toBe(1)
  await Bun.write(settingsFile, 'export default 2')
  const updatedSettings = await project.read()
  expect(updatedSettings.tldw.maxBlankLines).toBe(2)
  await Bun.write(configFile, 'export default {tldw: {maxBlankLines: 3}}')
  const updatedConfig = await project.read()
  expect(updatedConfig.tldw.maxBlankLines).toBe(3)
})
test('invalid YAML is reported even if TypeScript would replace its value', async () => {
  await using project = await makeProject()
  await Bun.write(path.join(project.configDirectory, 'config.yml'), 'installation:\n  type: typo\n')
  await Bun.write(path.join(project.configDirectory, 'config.ts'), 'export default {installation: true}')
  await expect(project.read()).rejects.toThrow('config.yml')
})
test('invalid TypeScript default exports are rejected with the source filename', async () => {
  await using project = await makeProject()
  await Bun.write(path.join(project.configDirectory, 'config.ts'), 'export default {unknownOption: true}')
  await expect(project.read()).rejects.toThrow('config.ts')
})
test('TypeScript import and syntax errors are not treated as absent configuration', async () => {
  await using project = await makeProject()
  const configFile = path.join(project.configDirectory, 'config.ts')
  await Bun.write(configFile, "import missing from './not-here.ts'\nexport default missing")
  await expect(project.read()).rejects.toThrow('Failed to load tldw configuration')
  await Bun.write(configFile, 'export default {\n  installation: ,\n}')
  await expect(project.read()).rejects.toThrow(/config\.ts:2:\d+$/u)
})
test('config.ts requires a default export', async () => {
  await using project = await makeProject()
  await Bun.write(path.join(project.configDirectory, 'config.ts'), 'export const installation = true')
  await expect(project.read()).rejects.toThrow('Failed to load tldw configuration')
})
test('disabled sections never load, render or look up priorities, including their children', async () => {
  await using project = await makeProject({
    development: false,
    example: false,
    description: false,
  })
  const context = await project.getContext()
  class DisabledDevelopment extends DevelopmentSection {
    override collectContents(): never {
      throw new Error('Disabled development was collected.')
    }

    override getPriority(): number {
      throw new Error('Disabled development priority was requested.')
    }

    override async load(): Promise<SectionLoadResult> {
      throw new Error('Disabled development was loaded.')
    }
  }
  const development = new DisabledDevelopment(context)
  const example = new ExampleSection(context)
  for (const child of example.children) {
    child.load = async () => {
      throw new Error('Disabled descendant was loaded.')
    }
  }
  const readme = new ReadmeSection(context, [development, example])
  await loadSections([readme])
  expect(development.active).toBeFalse()
  expect(example.active).toBeFalse()
  expect(readme.render()).not.toContain('## development')
  expect(readme.render()).not.toContain('## example')
  expect(readme.render()).not.toContain('Package description.')
})
test('top-level arbitrary keys are canonicalized as file-backed sections', async () => {
  await using project = await makeProject({
    shields: false,
    topLevelGuide: './guide.md',
    sections: {
      explicitGuide: './explicit.md',
      shared: './yaml-shared.md',
    },
  })
  await Bun.write(path.join(project.configDirectory, 'config.ts'), [
    'export default {',
    "  topLevelCode: './code.ts',",
    "  shared: './typescript-shared.md',",
    '}',
  ].join('\n'))
  await Bun.write(path.join(project.configDirectory, 'guide.md'), 'Top-level guide.')
  await Bun.write(path.join(project.configDirectory, 'explicit.md'), 'Explicit guide.')
  await Bun.write(path.join(project.configDirectory, 'code.ts'), 'export const documented = true')
  await Bun.write(path.join(project.configDirectory, 'typescript-shared.md'), 'TypeScript source wins.')
  const config = await project.read()
  expect(config.sections).toEqual({
    explicitGuide: './explicit.md',
    shared: './typescript-shared.md',
    topLevelCode: './code.ts',
    topLevelGuide: './guide.md',
  })
  const result = await writeReadme(project.args)
  expect(result.readmeText).toContain('## top level guide\n\nTop-level guide.')
  expect(result.readmeText).toContain('## explicit guide\n\nExplicit guide.')
  expect(result.readmeText).toContain('## top level code\n\n```ts\nexport const documented = true\n```')
  expect(result.readmeText).toContain('## shared\n\nTypeScript source wins.')
})
test('custom sections load Markdown and fenced code relative to the configured directory', async () => {
  await using project = await makeProject({
    shields: false,
    development: false,
    sections: {
      apiReference: './api.md',
      sampleCode: './sample.ts',
      plainText: './message',
    },
  })
  await Bun.write(path.join(project.configDirectory, 'api.md'), '# overview\n\nAPI details.\n\n## child\n\nNested details.')
  await Bun.write(path.join(project.configDirectory, 'sample.ts'), "throw new Error('This is documentation, not executable configuration.')")
  await Bun.write(path.join(project.configDirectory, 'message'), 'A text file without an extension.')
  const result = await writeReadme(project.args)
  expect(result.readmeText).toContain('## api reference\n\n### overview\n\nAPI details.\n\n#### child')
  expect(result.readmeText).toContain("## sample code\n\n```ts\nthrow new Error('This is documentation, not executable configuration.')\n```")
  expect(result.readmeText).toContain('## plain text\n\n```\nA text file without an extension.\n```')
  expect(result.readmeText).not.toContain('## development')
})
test('custom files replace matching built-in headings without duplicating generated content', async () => {
  await using project = await makeProject({sections: {development: './building.md'}})
  await Bun.write(path.join(project.configDirectory, 'building.md'), '# building\n\nCustom development instructions.')
  const result = await writeReadme(project.args)
  expect(result.readmeText.match(/^## development$/gmu)).toHaveLength(1)
  expect(result.readmeText).toContain('### building\n\nCustom development instructions.')
  expect(result.readmeText).not.toContain('git clone')
})
test('explicit false wins over a custom file mapped to the same built-in section', async () => {
  await using project = await makeProject({
    development: false,
    sections: {development: './missing.md'},
  })
  const result = await writeReadme(project.args)
  expect(result.readmeText).not.toContain('## development')
})
test('missing custom files fail without overwriting the previous README', async () => {
  await using project = await makeProject({sections: {missing: './missing.md'}})
  await Bun.write(project.args.outputFile, 'Keep this README.')
  await expect(writeReadme(project.args)).rejects.toThrow('missing.md')
  expect(await Bun.file(project.args.outputFile).text()).toBe('Keep this README.')
})
test('all sections can be disabled to produce only the title', async () => {
  const config = Object.fromEntries(Object.keys(sectionSchemas).map(id => [id, false])) as Config
  await using project = await makeProject(config)
  await Bun.write(path.join(project.configDirectory, 'development.md'), 'Must not be rendered.')
  const result = await writeReadme(project.args)
  expect(result.readmeText).toBe('# test-package\n')
})
test('configuration files and custom sources are retained in generation provenance', async () => {
  await using project = await makeProject()
  await Bun.write(path.join(project.configDirectory, 'config.ts'), "export default {sections: {extra: '../../examples/example.sh'}}")
  await Bun.write(path.join(project.projectDirectory, 'examples', 'example.sh'), 'echo example')
  const result = await writeReadme(project.args)
  expect(result.readmeText).toContain('from ./docs/tldw and ./examples')
})
test('malformed YAML reports the configuration filename', async () => {
  await using project = await makeProject()
  await Bun.write(path.join(project.configDirectory, 'config.yml'), 'installation: [broken')
  await expect(project.read()).rejects.toThrow('config.yml')
})
