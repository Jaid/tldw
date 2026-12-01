import {HeaderSection} from './base/HeaderSection.ts'

export class FaqSection extends HeaderSection {
  readonly id = 'faq'
  protected override getDefaultTitle() {
    return 'questions & answers'
  }

  override getPriority() {
    return 80
  }
}
