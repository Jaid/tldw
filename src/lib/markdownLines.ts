export function *scanMarkdownLines(lines: ReadonlyArray<string>) {
  let fence: string | undefined
  for (const [index, line] of lines.entries()) {
    const marker = /^ {0,3}(?<marker>`{3,}|~{3,})(?<rest>.*)$/u.exec(line)?.groups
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
