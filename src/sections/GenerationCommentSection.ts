import type {SectionContents, SectionLoadResult} from './base/Section.ts'

import flattenString from 'flatten-string'
import * as path from 'forward-slash-path'
import {convertPathToPattern, globby} from 'globby'

import {staysInside, supportedCodeExtensions} from '../lib/helpers.ts'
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
    const sourceDirectories = this.#sourceDirectories.join(' and ')
    const sourceSuffix = sourceDirectories ? ` from ${sourceDirectories}` : ''
    return {
      content: this.context.config.generationComment !== false ? [flattenString.lines(
        '<!--',
        `readme generated with tldw v${this.context.tldwVersion}${sourceSuffix}`,
        'github.com/Jaid/tldw',
        '-->',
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
    const directories = new Set<string>
    const roots = this.getContentDirectories()
    for (const directory of roots) {
      const files = await globby([...this.#sourcePatterns], {
        caseSensitiveMatch: true,
        cwd: directory,
        onlyFiles: true,
      })
      if (files.length) {
        directories.add(formatSourceDirectory(this.context.projectDirectory, directory))
      }
    }
    for (const file of Object.values(this.context.config.sections)) {
      const absoluteFile = path.resolve(this.context.args.configDirectory, file)
      if (!await Bun.file(absoluteFile).exists()) {
        continue
      }
      const contentDirectory = roots.findLast(directory => staysInside(path.relative(directory, absoluteFile)))
      directories.add(formatSourceDirectory(this.context.projectDirectory, contentDirectory ?? path.dirname(absoluteFile)))
    }
    return [...directories]
  }
}
