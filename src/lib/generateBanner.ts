export interface GenerateBannerOptions {
  bottomColor?: string | undefined
  font?: string | undefined
  text: string
  topColor?: string | undefined
}

const defaultFont = 'JetBrains Mono, JetBrainsMono, monospace'
const defaultTopColor = 'oklch(70% 0.2 294)'
const defaultBottomColor = 'oklch(66% 0.4 268)'

export default ({bottomColor = defaultBottomColor, font = defaultFont, text, topColor = defaultTopColor}: GenerateBannerOptions) => {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16000 1000"><style>.text { font-size: 500px; font-weight: 200; font-family: ${Bun.escapeHTML(font)} }</style><defs><linearGradient id="color" x1="50%" y1="0%" x2="50%" y2="100%"><stop stop-color="${Bun.escapeHTML(topColor)}"/><stop offset="100%" stop-color="${Bun.escapeHTML(bottomColor)}"/></linearGradient></defs><rect width="16000" height="1000" fill="url(#color)" rx="100"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" fill="white" class="text">${Bun.escapeHTML(text)}</text></svg>`
}
