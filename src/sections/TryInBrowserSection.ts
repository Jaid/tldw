import type {SectionContents} from './base/Section.ts'

import fencen from 'fencen'

import {getBrowserModuleUrl} from '../lib/helpers.ts'
import {renderBuiltinShield} from '../lib/renderShield.ts'
import {HeaderSection} from './base/HeaderSection.ts'

export class TryInBrowserSection extends HeaderSection {
  readonly id = 'tryInBrowser'

  protected override collectBody(): SectionContents {
    const contents = super.collectBody()
    const {config, pkg} = this.context
    if (config.tryInBrowser === false || config.tryInBrowser === undefined && config.tldw.needsNodeRuntime) {
      return contents
    }
    const shield = renderBuiltinShield('web', this.context)
    return {
      ...contents,
      content: [
        ...contents.content ?? [],
        ...shield ? [shield] : [],
        'Open a browser’s JavaScript console and execute:',
        fencen.block(`const pkg = await import(${JSON.stringify(getBrowserModuleUrl(pkg))})\nObject.keys(pkg)`, {language: 'js'}),
      ],
    }
  }

  override getPriority() {
    return 140
  }
}
