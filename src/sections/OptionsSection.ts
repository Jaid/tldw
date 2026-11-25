import type {TypedOption} from '../config.schema.ts'
import type {PropertiesData} from './base/PropertiesSection.ts'
import type {SectionLoadResult} from './base/Section.ts'

import * as path from 'forward-slash-path'

import readUsageOptions from '../lib/readUsageOptions.ts'
import {PropertiesSection} from './base/PropertiesSection.ts'

export class OptionsSection extends PropertiesSection {
  readonly id = 'options'
  #options: Array<TypedOption> = []

  override getPriority() {
    return 150
  }

  protected override getProperties(): PropertiesData | null {
    const config = this.context.config.options
    if (!this.#options.length || config === false) {
      return null
    }
    return {
      entries: this.#options,
      style: config.style,
    }
  }

  override async load(): Promise<SectionLoadResult> {
    const [, options] = await Promise.all([
      super.load?.(),
      readUsageOptions(path.join(this.context.args.configDirectory, 'usageOptions.yml'), this.context.projectDirectory),
    ])
    this.#options = options
  }
}
