import {pathToFileURL} from 'node:url'

import * as path from 'forward-slash-path'

import {writeReadme} from '#src/index.ts'

const packageFile = path.resolve(Bun.argv[2] ?? 'package.json')
const {readmeText} = await writeReadme({
  packageFile,
  outputFile: 'temp/readme.md',
})
const base = new URL('./', pathToFileURL(packageFile))
const css = await Bun.file(Bun.resolveSync('github-markdown-css/github-markdown-dark.css', import.meta.dir)).text()
const html = Bun.markdown.html(readmeText, {
  hardSoftBreaks: true,
  headings: {ids: true},
})
const outputFile = path.resolve('temp/readme.html')
await Bun.write(outputFile, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><base href="${base.href}"><title>README preview</title><style>${css}</style><body class="markdown-body">${html}</body></html>`)
console.log(pathToFileURL(outputFile).href)
