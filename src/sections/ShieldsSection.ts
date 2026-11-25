import type {ConfiguredShield} from '../lib/types.ts'
import type {SectionContents} from './base/Section.ts'

import flattenString from 'flatten-string'

import {renderConfiguredShield} from '../lib/renderShield.ts'
import {Section} from './base/Section.ts'

export class ShieldsSection extends Section {
  readonly id = 'shields'
  override collectContents(): SectionContents {
    const contents = super.collectContents()
    const {config, pkg} = this.context
    if (config.shields === false) {
      return contents
    }
    const defaults: Array<ConfiguredShield> = ['npmLatest']
    if (this.context.slug && typeof pkg.license === 'string' && pkg.license.trim()) {
      defaults.push('license')
    }
    const lines = config.shields.items ?? [defaults]
    const content = lines.map(line => {
      const shields = flattenString.spaced(line.map(entry => renderConfiguredShield(entry, this.context)))
      return shields ? `<center>${shields}</center>` : ''
    }).filter(Boolean)
    return {
      ...contents,
      content: [...content, ...contents.content ?? []],
    }
  }
}
