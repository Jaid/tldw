import type {SectionContents} from './base/Section.ts'

import {getLinkHost} from '../lib/helpers.ts'
import {Section} from './base/Section.ts'

export class PageSection extends Section {
  readonly id = 'page'

  override collectContents(): SectionContents {
    const config = this.context.config.page
    if (config === false) {
      return {}
    }
    const urls = typeof config.url === 'string' ? [config.url] : config.url
    const links = urls.map(url => {
      const label = getLinkHost(url) ?? url
      return `<a href="${Bun.escapeHTML(url)}">${Bun.escapeHTML(label)}</a>`
    })
    return {content: [`<center>${links.join(' | ')}</center>`]}
  }

  override getMarkdownFiles(): Array<string> {
    return []
  }

  override getPriority() {
    return 110
  }
}
