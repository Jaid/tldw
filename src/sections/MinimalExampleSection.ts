import {CodeExampleSection} from './base/CodeExampleSection.ts'

export class MinimalExampleSection extends CodeExampleSection {
  readonly id = 'minimalExample'

  override getPriority() {
    return 211
  }
}
