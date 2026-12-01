import {HeaderSection} from './base/HeaderSection.ts'

export class ApiSection extends HeaderSection {
  readonly id = 'api'

  protected override getDefaultTitle() {
    return 'API'
  }

  override getPriority() {
    return 149
  }
}
