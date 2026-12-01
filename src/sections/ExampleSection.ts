import type {SectionContents, SectionLoadResult} from './base/Section.ts'

import fencen from 'fencen'
import flattenString from 'flatten-string'

import readExampleResults from '../lib/readExampleResults.ts'
import {CodeExampleSection} from './base/CodeExampleSection.ts'
import {ResultSection} from './ResultSection.ts'

export class ExampleSection extends CodeExampleSection {
  override readonly children = [new ResultSection(this.context)]
  readonly id = 'example'
  #results: Awaited<ReturnType<typeof readExampleResults>> = []

  protected override collectBody(): SectionContents {
    const contents = super.collectBody()
    const resultVerb = this.context.config.example !== false && this.context.config.example.resultMayVary ? 'will be something like' : 'will be'
    return {
      ...contents,
      content: [
        ...contents.content ?? [],
        ...this.#results.map(({id, content, extension}) => flattenString.paragraphs(
          `Variable ${fencen.inline(id)} ${resultVerb}:`,
          fencen.block(content, {language: extension}),
        )),
        ...this.collectInlineChildren(),
      ],
    }
  }

  override getPriority() {
    return 180
  }

  override async load(): Promise<SectionLoadResult> {
    const [, results] = await Promise.all([super.load(), readExampleResults(this.context.args.configDirectory)])
    this.#results = results
  }
}
