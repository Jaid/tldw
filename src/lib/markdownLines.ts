export function *scanMarkdownLines(lines: ReadonlyArray<string>) {
  let fence: string | undefined
  for (const [index, line] of lines.entries()) {
    const marker = /^ {0,3}(?<marker>`{3,}(?!`)|~{3,}(?!~))(?<rest>.*)$/u.exec(line)?.groups
    let fenced = fence !== undefined
    if (marker) {
      if (fence) {
        if (marker.marker.startsWith(fence) && /^[\t ]*$/u.test(marker.rest)) {
          fence = undefined
        }
      } else if (marker.marker.startsWith('~') || !marker.rest.includes('`')) {
        fence = marker.marker
        fenced = true
      }
    }
    yield {
      index,
      line,
      fenced,
    }
  }
}

function *markdownHeadings(lines: ReadonlyArray<string>) {
  for (const {index, line, fenced} of scanMarkdownLines(lines)) {
    if (fenced) {
      continue
    }
    const heading = /^( {0,3})(#{1,6})(?=[\t ]|$)/u.exec(line)
    if (heading) {
      yield {
        index,
        indent: heading[1],
        depth: heading[2].length,
      }
    }
  }
}

export const normalizeMarkdownHeadingDepth = (markdown: string, targetDepth: number) => {
  const lines = markdown.split(/\r\n?|\n/u)
  const headings = [...markdownHeadings(lines)]
  if (!headings.length) {
    return markdown
  }
  const offset = targetDepth - headings.reduce((minimum, {depth}) => Math.min(minimum, depth), 6)
  if (targetDepth < 1 || headings.some(({depth}) => depth + offset > 6)) {
    throw new TypeError(`Markdown heading hierarchy cannot fit below heading level ${targetDepth - 1}.`)
  }
  for (const {index, indent, depth} of headings) {
    lines[index] = indent + '#'.repeat(depth + offset) + lines[index].slice(indent.length + depth)
  }
  return lines.join('\n')
}

/** Give each mini file one root heading before placing it at its parent’s render depth. */
export const formatMiniMarkdown = (input: string, stem: string) => {
  const markdown = input.replace(/^\u{FEFF}/u, '').replaceAll(/\r\n?/gu, '\n').trimEnd()
  if (!markdown) {
    return null
  }
  if (markdown.startsWith('# ') && !markdownHeadings(markdown.split('\n')).some(({index, depth}) => index > 0 && depth === 1)) {
    return markdown
  }
  return `# ${stem.replaceAll('_', ' ')}\n\n${normalizeMarkdownHeadingDepth(markdown, 2)}`
}

export const applyMaxBlankLines = (input: string, maxBlankLines: number) => {
  const output: Array<string> = []
  let blankLines = 0
  for (const {line, fenced} of scanMarkdownLines(input.split(/\r\n?|\n/u))) {
    blankLines = !fenced && !line.trim() ? blankLines + 1 : 0
    if (blankLines <= maxBlankLines) {
      output.push(line)
    }
  }
  return `${output.join('\n').trim()}\n`
}
