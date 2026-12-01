import type {SectionContents, SectionLoadResult} from './base/Section.ts'

import flattenString from 'flatten-string'
import * as path from 'forward-slash-path'
import {convertPathToPattern, globby} from 'globby'

import markdownElements from '#src/lib/markdownElements.ts'

import {supportedCodeExtensions} from '../lib/helpers.ts'
import {HeaderSection, miniMarkdownPattern} from './base/HeaderSection.ts'
import {Section} from './base/Section.ts'
import {FileSection} from './FileSection.ts'

const sourcePatterns = [
  '*.md',
  'config.yml',
  'config.ts',
  'envVars.yml',
  'usageOptions.yml',
  ...supportedCodeExtensions.flatMap(extension => [
    `example.${extension}`,
    `minimalExample.${extension}`,
    `result*.${extension}`,
    `usage.${extension}`,
  ]),
  'screenshots/**/*.*',
  'usage/*.*',
] as const
const formatSourceDirectory = (projectDirectory: string, directory: string) => {
  const relative = path.relative(projectDirectory, directory)
  if (!relative) {
    return '.'
  }
  return relative.startsWith('..') ? relative : `./${relative}`
}

export class GenerationCommentSection extends Section {
  readonly id = 'generationComment'
  #sourceDirectories: Array<string> = []
  readonly #sourcePatterns = new Set<string>(sourcePatterns)

  override collectContents(): SectionContents {
    const sourceDirectories = flattenString.with(' and ', this.#sourceDirectories)
    const sourceSuffix = sourceDirectories ? ` from ${sourceDirectories}` : ''
    return {
      content: this.context.config.generationComment !== false ? [markdownElements.comment(
        `readme generated with tldw v${this.context.tldwVersion}${sourceSuffix}`,
        'github.com/Jaid/tldw',
      )] : [],
    }
  }

  includeSourceAliases(sections: ReadonlyArray<Section>) {
    for (const section of sections) {
      const {id, key} = section
      if (section instanceof HeaderSection && !(section instanceof FileSection)) {
        this.#sourcePatterns.add(miniMarkdownPattern(key))
      }
      if (id === key) {
        continue
      }
      const prefix = convertPathToPattern(key)
      for (const pattern of sourcePatterns) {
        if (pattern.startsWith(`${id}.`) || pattern.startsWith(`${id}/`)) {
          this.#sourcePatterns.add(prefix + pattern.slice(id.length))
        }
      }
    }
  }

  override async load(): Promise<SectionLoadResult> {
    if (this.context.config.generationComment === false) {
      return false
    }
    this.#sourceDirectories = await this.findSourceDirectories()
  }

  private async findSourceDirectories() {
    const directories: Array<string> = []
    for (const directory of this.getContentDirectories()) {
      const files = await globby([...this.#sourcePatterns], {
        caseSensitiveMatch: true,
        cwd: directory,
        onlyFiles: true,
      })
      if (files.length) {
        directories.push(formatSourceDirectory(this.context.projectDirectory, directory))
      }
    }
    for (const file of Object.values(this.context.config.sections)) {
      const absoluteFile = path.resolve(this.context.args.configDirectory, file)
      if (!await Bun.file(absoluteFile).exists()) {
        continue
      }
      const contentDirectory = this.getContentDirectories().findLast(directory => {
        const relative = path.relative(directory, absoluteFile)
        return relative !== '..' && !relative.startsWith('../') && !path.isAbsolute(relative)
      })
      const directory = formatSourceDirectory(this.context.projectDirectory, contentDirectory ?? path.dirname(absoluteFile))
      if (!directories.includes(directory)) {
        directories.push(directory)
      }
    }
    return directories
  }
}
