import type {Context} from '../lib/types.ts'
import type {Section, SectionContents} from './base/Section.ts'

import flattenString from 'flatten-string'
import MarkdownMap from 'markdown-map'

import {BannerSection} from './BannerSection.ts'
import {HeaderSection} from './base/HeaderSection.ts'
import {hasSectionContents, normalizeSectionContentHeadings, sortSectionsByPriority} from './base/Section.ts'
import {DescriptionSection} from './DescriptionSection.ts'
import {GenerationCommentSection} from './GenerationCommentSection.ts'
import {createSections} from './index.ts'
import {PageSection} from './PageSection.ts'
import {ShieldsSection} from './ShieldsSection.ts'

export class ReadmeSection extends HeaderSection {
  override readonly children: ReadonlyArray<Section>
  readonly headerSections: ReadonlyArray<HeaderSection>
  readonly id = 'readme'
  readonly inlineSections: ReadonlyArray<Section>
  readonly #banner = new BannerSection(this.context)
  readonly #comment = new GenerationCommentSection(this.context)
  readonly #description = new DescriptionSection(this.context)
  readonly #page = new PageSection(this.context)
  readonly #shields = new ShieldsSection(this.context)

  constructor(context: Context, sections: ReadonlyArray<Section> = createSections(context), key?: string) {
    super(context, key)
    this.headerSections = sections.filter(section => section instanceof HeaderSection)
    this.inlineSections = [this.#page, this.#description, ...sections.filter(section => !(section instanceof HeaderSection))]
    this.children = [this.#banner, this.#comment, this.#shields, ...this.inlineSections, ...this.headerSections]
    this.#comment.includeSourceAliases(sections)
  }

  override collectContents(): SectionContents {
    const inlineContent = sortSectionsByPriority(this.inlineSections.filter(section => section.active))
      .map(section => {
        const contents = section.collectContents()
        return hasSectionContents(contents) ? section.renderContents(contents, 2) : null
      })
      .filter((content): content is string => content !== null)
    const titles = new Set<string>
    const keys = new Set<string>
    const entries = this.headerSections.filter(section => section.active).map(section => {
      const title = section.getTitle()
      if (titles.has(title)) {
        throw new Error('README sections must have unique titles.')
      }
      if (keys.has(section.key)) {
        throw new Error(`Duplicate README section key: ${section.key}`)
      }
      titles.add(title)
      keys.add(section.key)
      const contents = normalizeSectionContentHeadings(section.collectContents(), 2)
      return [title, {
        ...contents,
        priority: section.getPriority(),
      }] as const
    })
    return {
      content: inlineContent,
      sections: Object.fromEntries(entries.filter(([, contents]) => hasSectionContents(contents))),
    }
  }

  protected override getDefaultTitle() {
    return this.context.title
  }

  override getMarkdownFiles(): Array<string> {
    return []
  }

  override render(): string {
    const contents = this.collectContents()
    const banner = this.#banner.active ? this.#banner.render() : null
    const shields = this.#shields.active ? this.#shields.render() : null
    const comment = this.#comment.active ? this.#comment.render() : null
    const markdown = new MarkdownMap({
      [this.getTitle()]: contents,
    })
    const body = markdown.render() || markdown.render({omitEmpty: false})
    return flattenString.paragraphs(banner, shields, body, comment)
  }
}
