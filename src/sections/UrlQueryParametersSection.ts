import {HeaderSection} from './base/HeaderSection.ts'

export class UrlQueryParametersSection extends HeaderSection {
  readonly id = 'urlQueryParameters'

  protected override getDefaultTitle() {
    return 'URL query parameters'
  }

  override getPriority() {
    return 125
  }
}
