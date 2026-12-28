import type {ResolvedConfig} from '../config.schema.ts'

import {existsSync} from 'node:fs'

import * as path from 'forward-slash-path'
import zod from 'zod'

import configSchema from '../config.schema.ts'
import {readOptionalYaml} from './helpers.ts'

const isRecord = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }
  const prototype: unknown = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}
const canonicalizeFileSections = (input: unknown): unknown => {
  if (!isRecord(input)) {
    return input
  }
  const config = {...input}
  const sections = isRecord(config.sections) ? {...config.sections} : {}
  for (const [key, value] of Object.entries(config)) {
    if (Object.hasOwn(configSchema.shape, key)) {
      continue
    }
    sections[key] = value
    delete config[key]
  }
  return {
    ...config,
    sections,
  }
}
const mergeConfig = (base: unknown, override: unknown): unknown => {
  if (override === undefined) {
    return base
  }
  if (!isRecord(base) || !isRecord(override)) {
    return override
  }
  return Object.fromEntries(Object.keys({
    ...base,
    ...override,
  }).map(key => [key, mergeConfig(
    Object.hasOwn(base, key) ? base[key] : undefined,
    Object.hasOwn(override, key) ? override[key] : undefined,
  )]))
}
const validateConfig = (input: unknown, source: string): ResolvedConfig => {
  const result = configSchema.safeParse(input)
  if (!result.success) {
    throw new Error(`Invalid tldw configuration in ${source}:\n${zod.prettifyError(result.error)}`, {cause: result.error})
  }
  return result.data
}
const readYamlConfig = async (file: string): Promise<unknown> => {
  try {
    return await readOptionalYaml<unknown>(file) ?? {}
  } catch (error) {
    throw new Error(`Failed to parse tldw configuration from ${file}: ${Error.isError(error) ? error.message : String(error)}`, {cause: error})
  }
}
const describeLoadError = (error: unknown) => {
  if (error instanceof BuildMessage && error.position) {
    const {file, line, column} = error.position
    return `${error.message} at ${path.normalize(file)}:${line}:${column}`
  }
  return Error.isError(error) ? error.message : String(error)
}
const readTypeScriptConfig = async (file: string): Promise<unknown> => {
  if (!existsSync(file)) {
    return {}
  }
  // A fresh graph evaluates config.ts and its imports again, so repeated generations pick up their edits.
  using graph = new Bun.ModuleGraph
  try {
    const module = await graph.import<{default?: unknown}>(file)
    if (!Object.hasOwn(module, 'default')) {
      throw new TypeError('config.ts must default-export a configuration object.')
    }
    return module.default
  } catch (error) {
    throw new Error(`Failed to load tldw configuration from ${file}: ${describeLoadError(error)}`, {cause: error})
  }
}

export default async (configDirectory: string, projectDirectory: string): Promise<ResolvedConfig> => {
  const yamlFile = path.join(configDirectory, 'config.yml')
  const typescriptFile = path.join(configDirectory, 'config.ts')
  const {yamlConfig, typescriptConfig} = await Promise.allKeyed({
    yamlConfig: readYamlConfig(yamlFile),
    typescriptConfig: readTypeScriptConfig(typescriptFile),
  })
  // Validate each source on its own so an override cannot hide a typo. Merge the raw values so schema defaults never override explicit settings.
  validateConfig(yamlConfig, yamlFile)
  validateConfig(typescriptConfig, typescriptFile)
  const canonicalYamlConfig = canonicalizeFileSections(yamlConfig)
  const canonicalTypeScriptConfig = canonicalizeFileSections(typescriptConfig)
  const mergedConfig = mergeConfig(canonicalYamlConfig, canonicalTypeScriptConfig)
  const config = validateConfig(mergedConfig, `${yamlFile} and ${typescriptFile}`)
  if (config.shields !== false) {
    config.shields.githubActions ??= existsSync(path.join(projectDirectory, '.github/workflows'))
  }
  return config
}
