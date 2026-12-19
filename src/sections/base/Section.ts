import type {Context} from '../../lib/types.ts'

import * as path from 'forward-slash-path'
import MarkdownMap from 'markdown-map'

import {sectionSchemas} from '../../config.schema.ts'
import {readOptionalText} from '../../lib/helpers.ts'
import {normalizeMarkdownHeadingDepth} from '../../lib/markdownLines.ts'

export type SectionContents = NonNullable<ReturnType<MarkdownMap['get']>>
/** Return false to omit the section from this and subsequent renders. */
export type SectionLoadResult = boolean | void

export const hasSectionContents = (contents: SectionContents): boolean => {
  return contents.content?.some(content => content.trim().length > 0) || Object.values(contents.sections ?? {}).some(hasSectionContents)
}

export const sortSectionsByPriority = <SectionType extends Section>(sections: ReadonlyArray<SectionType>): Array<SectionType> => {
  return sections.toSorted((sectionA, sectionB) => sectionB.getPriority() - sectionA.getPriority())
}

export const normalizeSectionContentHeadings = (contents: SectionContents, sectionDepth: number): SectionContents => {
  return {
    ...contents,
    ...contents.content ? {content: contents.content.map(content => normalizeMarkdownHeadingDepth(content, sectionDepth + 1))} : {},
    ...contents.sections ? {sections: Object.fromEntries(Object.entries(contents.sections).map(([title, childContents]) => {
      return [title, normalizeSectionContentHeadings(childContents, sectionDepth + 1)]
    }))} : {},
  }
}

export abstract class Section {
  active = true
  readonly children: ReadonlyArray<Section> = []
  protected readonly context: Context
  abstract readonly id: string
  readonly #customKey: string | undefined
  #markdown: Array<string> = []

  constructor(context: Context, key?: string) {
    if (key !== undefined && (key === '' || key.trim() !== key || key === '.' || key === '..' || /[\n\r/\\]/u.test(key))) {
      throw new TypeError('A section key must be a nonempty name, not a path or a multiline heading.')
    }
    this.context = context
    this.#customKey = key
  }

  /** The instance name used for conventional files and headings. The class ID still selects its configuration. */
  get key() {
    return this.#customKey ?? this.id
  }

  collectContents(): SectionContents {
    return {content: [...this.#markdown]}
  }

  protected collectInlineChildren() {
    return sortSectionsByPriority(this.children.filter(section => section.active)).flatMap(section => section.collectContents().content ?? [])
  }

  getContentDirectories() {
    return [...new Set([
      path.resolve(this.context.projectDirectory, 'docs'),
      path.resolve(this.context.args.configDirectory),
    ])]
  }

  getMarkdownFiles() {
    return this.getContentDirectories().map(directory => path.join(directory, `${this.key}.md`))
  }

  /** Higher priorities render first among sibling sections; equal priorities retain registration order. */
  getPriority(): number {
    return 100
  }

  isEnabled(): boolean {
    const config: Record<string, unknown> = this.context.config
    return !Object.hasOwn(sectionSchemas, this.id) || config[this.id] !== false
  }

  async load(): Promise<SectionLoadResult> {
    const content = await Promise.all(this.getMarkdownFiles().map(readOptionalText))
    this.#markdown = content.filter((entry): entry is string => entry !== null && entry.trim().length > 0)
  }

  render(): string | null {
    if (!this.active) {
      return null
    }
    const contents = this.collectContents()
    return hasSectionContents(contents) ? this.renderContents(contents) : null
  }

  renderContents(contents: SectionContents, startDepth = 1) {
    const normalizedContents = normalizeSectionContentHeadings(contents, startDepth - 1)
    const markdown = new MarkdownMap({[this.key]: normalizedContents})
    return markdown.renderSection(this.key, {
      header: false,
      startDepth,
    })
  }
}
