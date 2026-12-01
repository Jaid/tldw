import type {SectionContents, SectionLoadResult} from './Section.ts'

import fencen from 'fencen'
import * as path from 'forward-slash-path'

import {readCodeFragment, readOptionalTerminalScreenshot} from '../../lib/helpers.ts'
import {HeaderSection} from './HeaderSection.ts'

export abstract class CodeExampleSection extends HeaderSection {
  #code: Array<string> = []

  protected override collectBody(): SectionContents {
    const contents = super.collectBody()
    return {
      ...contents,
      content: [...contents.content ?? [], ...this.#code],
    }
  }

  override async load(): Promise<SectionLoadResult> {
    const stem = path.join(this.context.args.configDirectory, this.key)
    const [, fragment] = await Promise.all([super.load?.(), readCodeFragment(stem)])
    this.#code = []
    if (fragment) {
      this.#code.push(fencen.block(fragment.content, {language: fragment.extension}))
      const screenshot = await readOptionalTerminalScreenshot(this.context, stem, `${stem}.${fragment.extension}`)
      if (screenshot) {
        this.#code.push(screenshot)
      }
    }
  }
}
