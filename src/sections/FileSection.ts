import type {Context} from '../lib/types.ts'
import type {SectionContents, SectionLoadResult} from './base/Section.ts'

import fencen from 'fencen'
import * as path from 'forward-slash-path'

import {HeaderSection} from './base/HeaderSection.ts'

export class FileSection extends HeaderSection {
  readonly id: string
  #content = ''
  readonly #file: string
  readonly #original: HeaderSection | undefined

  constructor(context: Context, id: string, file: string, original?: HeaderSection, key?: string) {
    super(context, key)
    this.id = id
    this.#file = path.resolve(context.args.configDirectory, file)
    this.#original = original
  }

  override collectContents(): SectionContents {
    return {content: this.#content ? [this.#content] : []}
  }

  override getPriority() {
    return this.#original?.getPriority() ?? super.getPriority()
  }

  override getTitle() {
    const original = this.#original
    return original && (this.key === original.key || this.key === this.id) ? original.getTitle() : super.getTitle()
  }

  override async load(): Promise<SectionLoadResult> {
    const content = await Bun.file(this.#file).text()
    const extension = path.extname(this.#file).slice(1).toLowerCase()
    this.#content = extension === 'md' ? content : fencen.block(content, {language: extension || undefined})
  }
}
