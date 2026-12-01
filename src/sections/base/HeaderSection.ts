import type {SectionContents, SectionLoadResult} from './Section.ts'

import * as path from 'forward-slash-path'
import {convertPathToPattern, globbySync} from 'globby'
import MarkdownMap from 'markdown-map'

import {formatMiniMarkdown} from '../../lib/markdownLines.ts'
import {normalizeSectionContentHeadings, Section} from './Section.ts'

const titleFromKey = (key: string) => key.replaceAll(/(?<=[\da-z])(?=[A-Z])/gu, ' ').toLowerCase()
const miniFileCollator = new Intl.Collator('en', {numeric: true})
const readMiniMarkdown = async (file: string) => formatMiniMarkdown(await Bun.file(file).text(), path.stem(file))
export const miniMarkdownPattern = (key: string) => `${convertPathToPattern(key)}/*.md`

export abstract class HeaderSection extends Section {
  #minis: Array<string> = []

  /** Parent-level prose and generated content must precede the first mini-file heading. */
  protected collectBody(): SectionContents {
    return super.collectContents()
  }

  override collectContents(): SectionContents {
    const body = this.collectBody()
    return this.#minis.length ? {
      ...body,
      content: [...body.content ?? [], ...this.#minis],
    } : body
  }

  /** Override the unkeyed heading without changing how custom instance keys are rendered. */
  protected getDefaultTitle() {
    return titleFromKey(this.id)
  }

  getMiniMarkdownFiles() {
    const direct = new Set(this.getMarkdownFiles())
    return [...direct].flatMap(file => globbySync(miniMarkdownPattern(path.stem(file)), {
      cwd: path.dirname(file),
      absolute: true,
      caseSensitiveMatch: true,
      expandDirectories: false,
      onlyFiles: true,
    }).toSorted(miniFileCollator.compare)).filter(file => !direct.has(file))
  }

  getTitle() {
    return this.key === this.id ? this.getDefaultTitle() : titleFromKey(this.key)
  }

  override async load?(): Promise<SectionLoadResult> {
    const [, minis] = await Promise.all([
      super.load?.(),
      Promise.all(this.getMiniMarkdownFiles().map(readMiniMarkdown)),
    ])
    this.#minis = minis.filter(mini => mini !== null)
  }

  override renderContents(contents: SectionContents, startDepth = 2) {
    const normalizedContents = normalizeSectionContentHeadings(contents, startDepth)
    return MarkdownMap.render({
      [this.getTitle()]: {
        ...normalizedContents,
        priority: this.getPriority(),
      },
    }, {startDepth})
  }
}
