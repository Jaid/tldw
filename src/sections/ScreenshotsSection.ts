import type {SectionContents, SectionLoadResult} from './base/Section.ts'

import * as path from 'forward-slash-path'
import {globby} from 'globby'

import {naturalCollator} from '../lib/collator.ts'
import {getMarkdownFileSource} from '../lib/helpers.ts'
import markdownElements from '../lib/markdownElements.ts'
import {HeaderSection} from './base/HeaderSection.ts'

const supportedScreenshotExtensions = ['avif', 'gif', 'jpeg', 'jpg', 'jxl', 'png', 'svg', 'webp'] as const
interface Screenshot {
  alt: string
  source: string
}

export class ScreenshotsSection extends HeaderSection {
  readonly id = 'screenshots'
  #screenshots: Array<Screenshot> = []

  protected override collectBody(): SectionContents {
    const contents = super.collectBody()
    return {
      ...contents,
      content: [
        ...contents.content ?? [],
        ...this.#screenshots.map(screenshot => markdownElements.image(screenshot.alt, screenshot.source)),
      ],
    }
  }

  override getPriority() {
    return 215
  }

  override async load(): Promise<SectionLoadResult> {
    const [, screenshots] = await Promise.all([
      super.load(),
      this.loadScreenshots(),
    ])
    this.#screenshots = screenshots
  }

  private async loadScreenshots(): Promise<Array<Screenshot>> {
    const groups = await Promise.all(this.getContentDirectories().map(async directory => {
      const cwd = path.join(directory, this.key)
      const files = await globby(`**/*.{${supportedScreenshotExtensions.join(',')}}`, {
        cwd,
        caseSensitiveMatch: false,
        onlyFiles: true,
      })
      return files.toSorted(naturalCollator.compare).map(file => ({
        alt: path.stem(file).replaceAll(/[-_]+/gu, ' '),
        source: getMarkdownFileSource(this.context.projectDirectory, path.join(cwd, file)),
      }))
    }))
    return groups.flat()
  }
}
