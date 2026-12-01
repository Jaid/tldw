import type {Context} from '../src/lib/types.ts'
import type {SectionContents, SectionLoadResult} from '../src/sections/base/Section.ts'

import {expect, test} from 'bun:test'

import * as path from 'forward-slash-path'
import fs from 'fs-extra'

import {HeaderSection} from '../src/sections/base/HeaderSection.ts'
import {Section} from '../src/sections/base/Section.ts'
import {ExampleSection} from '../src/sections/ExampleSection.ts'
import {loadSections} from '../src/sections/loadSections.ts'
import {NotesSection} from '../src/sections/NotesSection.ts'
import {ReadmeSection} from '../src/sections/ReadmeSection.ts'
import {UsageSection} from '../src/sections/UsageSection.ts'
import {makeProject} from './project.ts'

test('a full document renders from cached files without any project-folder reads', async () => {
  await using project = await makeProject({
    banner: true,
    installation: {type: 'development'},
    generationComment: true,
  })
  const context = await project.getContext()
  const files = {
    'description.md': 'Loaded introduction.',
    'notes/cache.md': '# Cached mini\n\nLoaded subsection.',
    'usage.md': 'Usage introduction.',
    'usage.ts': 'const usage = 1',
    'usage/extra.json': '{"usage":true}',
    'example.ts': 'const example = 2',
    'result.js': '3',
    'resultAlpha.ts': '4',
    'result.md': 'Example result notes.',
    'usageOptions.yml': 'enabled:\n  default: false',
    'envVars.yml': 'TOKEN: Loaded environment variable.',
  }
  await Promise.all(Object.entries(files).map(([file, text]) => Bun.write(path.join(context.args.configDirectory, file), text)))
  await Bun.write(context.args.licenseFile, 'Custom loaded license.')
  const readme = new ReadmeSection(context)
  await loadSections([readme])
  const firstOutput = readme.render()
  await fs.remove(context.projectDirectory)
  const secondOutput: string = readme.render()
  expect(secondOutput).toBe(firstOutput)
  expect(secondOutput).toContain('## notes\n\n### Cached mini\n\nLoaded subsection.')
  for (const text of ['Loaded introduction.', 'const usage = 1', '{"usage":true}', 'const example = 2', 'Example result notes.', 'The result will be:', '`enabled` | `false`', 'Loaded environment variable.', 'Custom loaded license.', 'readme generated with tldw v']) {
    expect(secondOutput).toContain(text)
  }
})
test('top-level and nested load hooks start in parallel before collection or priorities', async () => {
  const gate = Promise.withResolvers<void>()
  const started: Array<string> = []
  const finished = new Set<string>
  const collected: Array<string> = []
  class GatedSection extends HeaderSection {
    override readonly children: ReadonlyArray<Section>
    readonly id: string

    constructor(context: Context, id: string, children: ReadonlyArray<Section> = []) {
      super(context)
      this.id = id
      this.children = children
    }

    override collectContents(): SectionContents {
      expect(finished.size).toBe(3)
      collected.push(this.id)
      return {content: [this.id, ...this.children.filter(section => section.active).map(section => section.render() ?? '')]}
    }

    override getPriority() {
      expect(finished.size).toBe(3)
      return 100
    }

    override async load(): Promise<SectionLoadResult> {
      started.push(this.id)
      await gate.promise
      finished.add(this.id)
      return true
    }
  }
  await using project = await makeProject({generationComment: false})
  const context = await project.getContext()
  const leaf = new GatedSection(context, 'leaf')
  const parent = new GatedSection(context, 'parent', [leaf])
  const sibling = new GatedSection(context, 'sibling')
  const readme = new ReadmeSection(context, [parent, sibling])
  const loading = loadSections([readme])
  try {
    expect(started).toEqual(['parent', 'leaf', 'sibling'])
    expect(collected).toEqual([])
  } finally {
    gate.resolve()
  }
  await loading
  expect(collected).toEqual([])
  const output = readme.render()
  expect(output).toContain('## parent')
  expect(output).toContain('## sibling')
  expect(collected).toEqual(['parent', 'leaf', 'sibling'])
})
test('only an explicit false load result deactivates a root', async () => {
  await using project = await makeProject()
  const context = await project.getContext()
  const sections = [undefined, async () => {}, async () => true, async () => false].map(load => {
    const section = new NotesSection(context)
    section.load = load
    return section
  })
  expect(await loadSections(sections)).toEqual(sections.slice(0, 3))
})
test('false prevents every later method and title lookup on the section', async () => {
  const calls: Array<string> = []
  class DisabledSection extends HeaderSection {
    readonly id = 'disabled'

    override collectContents(): SectionContents {
      throw new Error('Contents must not be collected.')
    }

    override getPriority(): number {
      throw new Error('Priority must not be read.')
    }

    override getTitle(): string {
      throw new Error('Title must not be read.')
    }

    override async load() {
      calls.push('load')
      return false
    }

    override render(): string {
      throw new Error('Section must not render.')
    }

    override renderContents(): string {
      throw new Error('Contents must not render.')
    }
  }
  await using project = await makeProject({generationComment: false})
  const context = await project.getContext()
  await Bun.write(path.join(context.args.configDirectory, 'notes.md'), 'Still active.')
  const disabled = new DisabledSection(context)
  const readme = new ReadmeSection(context, [disabled, new NotesSection(context)])
  await loadSections([readme])
  expect(disabled.active).toBeFalse()
  expect(readme.render()).toContain('## notes\n\nStill active.')
  await loadSections([readme])
  expect(readme.render()).toContain('Still active.')
  expect(calls).toEqual(['load'])
})
test('disabled inline and result children never collect or render', async () => {
  await using project = await makeProject({
    banner: true,
    generationComment: true,
  })
  const context = await project.getContext()
  await Bun.write(path.join(context.args.configDirectory, 'usage.md'), 'Usage remains.')
  await Bun.write(path.join(context.args.configDirectory, 'example.md'), 'Example remains.')
  const usage = new UsageSection(context)
  const example = new ExampleSection(context)
  const readme = new ReadmeSection(context, [usage, example])
  const inline = readme.children.filter(section => !(section instanceof HeaderSection))
  const children = [...inline, ...usage.children, ...example.children]
  for (const child of children) {
    child.load = async () => false
    child.collectContents = () => {
      throw new Error('Disabled inline content was collected.')
    }
    child.render = () => {
      throw new Error('Disabled inline block was rendered.')
    }
  }
  await loadSections([readme])
  const output = readme.render()
  expect(output).toBe('# test-package\n\n## example\n\nExample remains.\n\n## usage\n\nUsage remains.')
  expect(children.every(section => !section.active)).toBeTrue()
})
test('shared section instances load once per batch', async () => {
  let calls = 0
  class SharedSection extends Section {
    readonly id = 'shared'

    override async load() {
      calls++
      return true
    }
  }
  class ParentSection extends Section {
    override readonly children: ReadonlyArray<Section>
    readonly id = 'parent'
    override load = undefined

    constructor(context: Context, child: Section) {
      super(context)
      this.children = [child]
    }
  }
  await using project = await makeProject({generationComment: false})
  const context = await project.getContext()
  const shared = new SharedSection(context)
  await loadSections<Section>([new ParentSection(context, shared), new ParentSection(context, shared), shared])
  expect(calls).toBe(1)
})
test('load rejection propagates without beginning rendering', async () => {
  const error = new Error('Loading failed.')
  const calls: Array<string> = []
  class FailedSection extends HeaderSection {
    readonly id = 'failed'

    override collectContents(): SectionContents {
      throw new Error('Rendering started after a rejected load.')
    }

    override getTitle() {
      return 'Failed'
    }

    override async load(): Promise<SectionLoadResult> {
      calls.push('failed')
      throw error
    }
  }
  class SiblingSection extends FailedSection {
    override async load() {
      calls.push('sibling')
      return true
    }
  }
  await using project = await makeProject({generationComment: false})
  const context = await project.getContext()
  const readme = new ReadmeSection(context, [new FailedSection(context), new SiblingSection(context)])
  const results = await Promise.allSettled([loadSections([readme])])
  expect(results).toEqual([{
    status: 'rejected',
    reason: error,
  }])
  expect(calls).toEqual(['failed', 'sibling'])
})
test('a synchronously throwing hook does not prevent sibling hooks from starting', async () => {
  const error = new Error('Synchronous loading failure.')
  const calls: Array<string> = []
  class ThrowsSection extends Section {
    readonly id = 'throws'

    override load(): Promise<SectionLoadResult> {
      calls.push('throws')
      throw error
    }
  }
  class SiblingSection extends Section {
    readonly id = 'sibling'

    override async load() {
      calls.push('sibling')
      return true
    }
  }
  await using project = await makeProject({generationComment: false})
  const context = await project.getContext()
  const results = await Promise.allSettled([loadSections<Section>([new ThrowsSection(context), new SiblingSection(context)])])
  expect(results).toEqual([{
    status: 'rejected',
    reason: error,
  }])
  expect(calls).toEqual(['throws', 'sibling'])
})
test('reloading active sections refreshes their cached Markdown without duplication', async () => {
  await using project = await makeProject({generationComment: false})
  const context = await project.getContext()
  const file = path.join(context.args.configDirectory, 'notes.md')
  await Bun.write(file, 'Before.')
  const section = new NotesSection(context)
  await loadSections([section])
  await Bun.write(file, 'After.')
  const mini = path.join(context.args.configDirectory, 'notes/cache.md')
  await Bun.write(mini, 'Fresh mini.')
  expect(section.render()).toBe('## notes\n\nBefore.')
  await loadSections([section])
  expect(section.render()).toBe('## notes\n\nAfter.\n\n### cache\n\nFresh mini.')
  await fs.remove(mini)
  await loadSections([section])
  expect(section.render()).toBe('## notes\n\nAfter.')
})
