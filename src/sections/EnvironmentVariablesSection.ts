import type {SectionContents, SectionLoadResult} from './base/Section.ts'

import flattenString from 'flatten-string'
import * as path from 'forward-slash-path'

import {alphabeticalCollator} from '../lib/collator.ts'
import {readOptionalYaml} from '../lib/helpers.ts'
import markdownElements from '../lib/markdownElements.ts'
import {HeaderSection} from './base/HeaderSection.ts'

export class EnvironmentVariablesSection extends HeaderSection {
  readonly id = 'environmentVariables'
  #variables: Record<string, string> | null = null

  protected override collectBody(): SectionContents {
    const contents = super.collectBody()
    const config = this.context.config.environmentVariables
    const entries = Object.entries({
      ...config === false ? {} : config.values,
      ...this.#variables,
    }).toSorted(([a], [b]) => alphabeticalCollator.compare(a, b))
    const table = entries.length ? flattenString.paragraphs(
      `The following environment variables are read by ${this.context.title}:`,
      flattenString.lines('name|description', '---|---', entries.map(([name, info]) => `${markdownElements.tableCell(name)}|${markdownElements.tableCell(info)}`)),
    ) : ''
    return {
      ...contents,
      content: [...contents.content ?? [], ...table ? [table] : []],
    }
  }

  override getPriority() {
    return 120
  }

  override async load(): Promise<SectionLoadResult> {
    const [, variables] = await Promise.all([
      super.load(),
      readOptionalYaml<Record<string, string>>(path.join(this.context.args.configDirectory, 'envVars.yml')),
    ])
    this.#variables = variables
  }
}
