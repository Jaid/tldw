import type {SectionContents, SectionLoadResult} from './base/Section.ts'

import * as path from 'forward-slash-path'
import {globby} from 'globby'

import {getMarkdownFileSource} from '../lib/helpers.ts'
import markdownElements from '../lib/markdownElements.ts'
import {HeaderSection} from './base/HeaderSection.ts'

const supportedScreenshotExtensions = ['avif', 'gif', 'jpeg', 'jpg', 'jxl', 'png', 'svg', 'webp'] as const
const screenshotCollator = new Intl.Collator(undefined, {numeric: true})
interface Screenshot {
  alt: string
  source: string
}
const getAltText = (file: string) => {
  return path.basename(file, path.extname(file)).replaceAll(/[-_]+/gu, ' ')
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
    const screenshots: Array<Screenshot> = []
    for (const contentDirectory of this.getContentDirectories()) {
      const screenshotDirectory = path.join(contentDirectory, this.key)
      const files = await globby(`**/*.{${supportedScreenshotExtensions.join(',')}}`, {
        absolute: true,
        caseSensitiveMatch: false,
        cwd: screenshotDirectory,
        onlyFiles: true,
      })
      for (const file of files.toSorted((fileA, fileB) => screenshotCollator.compare(
        path.relative(screenshotDirectory, fileA),
        path.relative(screenshotDirectory, fileB),
      ))) {
        screenshots.push({
          alt: getAltText(file),
          source: getMarkdownFileSource(this.context.projectDirectory, file),
        })
      }
    }
    return screenshots
  }
}
