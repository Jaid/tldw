import type {Context, PackageData} from './types.ts'

import * as path from 'forward-slash-path'
import trimAround from 'trim-around'
import vectorizeTerminal from 'vectorize-terminal'
import {parse as parseYaml} from 'yaml'

import collator from './collator.ts'

export const supportedCodeExtensions = ['ts', 'tsx', 'js', 'jsx'] as const
export type SupportedCodeExtension = typeof supportedCodeExtensions[number]

export interface CodeFragment {
  content: string
  extension: SupportedCodeExtension
}

export const getMarkdownFileSource = (projectDirectory: string, file: string) => {
  return path.relative(projectDirectory, file).split('/').map(part => encodeURIComponent(part)).join('/')
}
const getSvgDisplaySize = (svg: string, maxWidth?: false | number) => {
  if (typeof maxWidth !== 'number') {
    return null
  }
  const openingTag = /^<svg\b[^>]*>/u.exec(svg)?.[0]
  if (!openingTag) {
    return null
  }
  const widthText = /\bwidth="(?<value>\d+(?:\.\d+)?)"/u.exec(openingTag)?.groups?.value
  const heightText = /\bheight="(?<value>\d+(?:\.\d+)?)"/u.exec(openingTag)?.groups?.value
  if (!widthText || !heightText || Number(widthText) <= maxWidth) {
    return null
  }
  return {
    height: Math.round(Number(heightText) * maxWidth / Number(widthText) * 1000) / 1000,
    openingTag,
    width: maxWidth,
  }
}
const renderHtmlImage = (source: string, alt: string, width: number | null) => {
  const widthAttribute = width === null ? '' : ` width="${width}"`
  return `<img src="${Bun.escapeHTML(source)}" alt="${Bun.escapeHTML(alt)}"${widthAttribute}/>`
}

export const renderSvg = async (context: Context, svg: string, options: {
  alt: string
  file: string
  width?: false | number
}) => {
  const {svgStrategy} = context.config.tldw
  const size = getSvgDisplaySize(svg, options.width)
  if (svgStrategy === 'bundleSvg') {
    if (!size) {
      return svg
    }
    const openingTag = size.openingTag
      .replace(/\bwidth="[^"]+"/u, () => `width="${size.width}"`)
      .replace(/\bheight="[^"]+"/u, () => `height="${size.height}"`)
    return openingTag + svg.slice(size.openingTag.length)
  }
  const width = size?.width ?? null
  if (svgStrategy === 'bundleImg') {
    const source = `data:image/svg+xml;base64,${Buffer.from(svg).toBase64()}`
    return renderHtmlImage(source, options.alt, width)
  }
  const file = Bun.file(options.file)
  if (!await file.exists() || await file.text() !== svg) {
    await Bun.write(file, svg)
  }
  const source = getMarkdownFileSource(context.projectDirectory, options.file)
  return width === null ? `![${options.alt}](${source})` : renderHtmlImage(source, options.alt, width)
}

const getAutomaticTerminalPrompt = (context: Context, scriptFile: string) => {
  const contentDirectories = [...new Set([
    path.resolve(context.projectDirectory, 'docs'),
    path.resolve(context.args.configDirectory),
  ])].toSorted((directoryA, directoryB) => directoryB.length - directoryA.length)
  const contentDirectory = contentDirectories.find(directory => {
    const relative = path.relative(directory, scriptFile)
    return relative !== '..' && !relative.startsWith('../') && !path.isAbsolute(relative)
  })
  const relativeFile = path.relative(contentDirectory ?? path.dirname(scriptFile), scriptFile)
  return `\u{1B}[32m> \u{1B}[0mbun \u{1B}[34m./${relativeFile}\u{1B}[0m`
}

export const readOptionalTerminalScreenshot = async (context: Context, stem: string, scriptFile: string) => {
  const file = Bun.file(`${stem}.ansi.log`)
  if (!await file.exists()) {
    return null
  }
  const content = await file.text()
  const configuredPrompt = context.config.tldw.terminal.prompt
  let prompt: string | null = null
  if (configuredPrompt === true) {
    prompt = getAutomaticTerminalPrompt(context, scriptFile)
  } else if (typeof configuredPrompt === 'string') {
    prompt = configuredPrompt
  }
  const terminalContent = prompt === null ? content : `${prompt}\n${content}`
  const decoration = context.config.tldw.terminal.decoration === 'windowsTerminal' ? {
    type: 'windowsTerminal' as const,
    tabTitle: context.pkg.name,
  } : undefined
  const svg = vectorizeTerminal({
    columns: context.config.tldw.terminal.columns,
    content: terminalContent,
    decoration,
    rows: Math.max(1, terminalContent.replaceAll(/\r\n?/gu, '\n').split('\n').length),
  })
  return renderSvg(context, svg, {
    alt: 'Terminal screenshot',
    file: `${stem}.ansi.svg`,
    width: context.config.tldw.terminal.width,
  })
}

export const readOptionalText = async (filename: string) => {
  const file = Bun.file(filename)
  return await file.exists() ? trimAround(await file.text()) : null
}

export const readOptionalYaml = async <Type>(file: string) => {
  const content = await readOptionalText(file)
  if (content === null) {
    return null
  }
  const parsed = parseYaml(content) as Type | null
  return parsed ?? null
}

export const readCodeFragment = async (stem: string): Promise<CodeFragment | null> => {
  for (const extension of supportedCodeExtensions) {
    const content = await readOptionalText(`${stem}.${extension}`)
    if (content !== null) {
      return {
        content,
        extension,
      }
    }
  }
  return null
}

export const isExcludedShield = (excludedShields: ReadonlyArray<string>, shieldId: string) => {
  const normalizedShieldId = shieldId.trim().toLowerCase()
  return excludedShields.some(excludedShield => excludedShield.toLowerCase() === normalizedShieldId)
}

export const sortRecord = <Type>(input: Record<string, Type>) => {
  return Object.fromEntries(Object.entries(input).toSorted(([keyA], [keyB]) => collator.compare(keyA, keyB)))
}

export const getRepositoryUrl = (repository: PackageData['repository']) => {
  return typeof repository === 'string' ? repository : repository?.url
}

export const parseGitHubSlug = (input: string) => {
  const slug = input
    .trim()
    .replace(/^git\+/u, '')
    .replace(/[#?].*$/u, '')
    .replace(/\/$/u, '')
    .replace(/\.git$/u, '')
    .replace(/^(?:github:|(?:(?:git|https?|ssh):\/\/)?(?:git@)?github\.com[/:])/iu, '')
  return /^[\w-]+\/[\w\-.]+$/u.test(slug) ? slug : null
}

export const getFundingLink = (funding: PackageData['funding']): string | null => {
  if (typeof funding === 'string') {
    return funding
  }
  if (Array.isArray(funding)) {
    for (const entry of funding) {
      const link = getFundingLink(entry)
      if (link) {
        return link
      }
    }
    return null
  }
  if (funding?.url) {
    return funding.url
  }
  return null
}

export const getDefaultBinName = (pkg: PackageData) => {
  if (pkg.bin && typeof pkg.bin === 'object' && !Array.isArray(pkg.bin)) {
    const [commandName] = Object.keys(pkg.bin)
    if (commandName) {
      return commandName
    }
  }
  if (pkg.name.startsWith('@')) {
    const [, commandName = pkg.name] = pkg.name.split('/')
    return commandName
  }
  return pkg.name
}

export const getLinkHost = (link: string) => URL.parse(link)?.host

export const getBrowserModuleUrl = (pkg: PackageData) => `https://cdn.jsdelivr.net/npm/${pkg.name}@${pkg.version}/+esm`

export const getFileStem = (file: string) => {
  return path.basename(file, path.extname(file))
}
