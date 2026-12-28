import type {CliArgsInput, WriteReadmeResult} from './lib/types.ts'

import {filesize} from 'filesize'
import * as path from 'forward-slash-path'

import generateReadme from './generateReadme.ts'
import {createReadmeContext} from './lib/createReadmeContext.ts'
import {applyMaxBlankLines} from './lib/markdownLines.ts'

export const writeReadme = async (args: CliArgsInput = {}, cwd = process.cwd()): Promise<WriteReadmeResult> => {
  const context = await createReadmeContext(args, cwd)
  const {outputFile} = context.args
  const readmeText = applyMaxBlankLines(await generateReadme(context), context.config.tldw.maxBlankLines)
  const file = Bun.file(outputFile)
  const previous = await file.exists() ? await file.text() : null
  const status = previous === null ? 'created' : (previous === readmeText ? 'unchanged' : 'overwritten')
  if (status !== 'unchanged') {
    await Bun.write(file, readmeText)
  }
  return {
    status,
    outputFile,
    readmeText,
    bytes: Buffer.byteLength(readmeText),
  }
}

export const logWriteReadmeResult = (result: WriteReadmeResult, cwd = process.cwd(), log: (message: string) => void = console.log) => {
  const verbs = {
    created: 'Created',
    overwritten: 'Overwrote',
    unchanged: 'Left unchanged',
  }
  const size = filesize(result.bytes, {
    standard: 'si',
    spacer: ' ',
  }).toLowerCase()
  log(`${verbs[result.status]} ${path.relative(cwd, result.outputFile)} with ${size}`)
}

export {configSchema} from './config.schema.ts'
export type {InstallationType, ResolvedConfig, SvgStrategy, TypedOption} from './config.schema.ts'
export {createReadmeContext} from './lib/createReadmeContext.ts'
export {defaultValueSchema} from './lib/defaultValue.ts'
export type {DefaultValue} from './lib/defaultValue.ts'
export type {PackageManager} from './lib/packageManagers.ts'
export {formatPropertyId, propertyIdSchema} from './lib/propertyId.ts'
export type {PropertyId} from './lib/propertyId.ts'
export type {BannerConfig, BannerDefinition, CliArgs, CliArgsInput, Config, ConfiguredShield, Context, CustomShieldDefinition, PackageData, ShieldsConfig, WriteReadmeResult} from './lib/types.ts'
export * from './sections/index.ts'

export {ReadmeSection} from './sections/ReadmeSection.ts'

export default writeReadme
