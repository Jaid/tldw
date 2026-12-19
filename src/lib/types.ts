import type {bannerDefinitionSchema, Config, configuredShieldSchema, customShieldSchema, ResolvedConfig, shieldsListSchema} from '../config.schema.ts'
import type {FlexibleListItem} from './markdownElements.ts'
import type zod from 'zod'

export type {Config, InstallationType, ResolvedConfig, SvgStrategy} from '../config.schema.ts'
export type BannerDefinition = zod.input<typeof bannerDefinitionSchema>
export type BannerConfig = Config['banner']
export type ConfiguredShield = zod.input<typeof configuredShieldSchema>
export type CustomShieldDefinition = zod.input<typeof customShieldSchema>
export type ShieldsConfig = zod.input<typeof shieldsListSchema>

export interface PackageRepositoryObject {
  directory?: string
  type?: string
  url?: string
}

export type PackageFunding = Array<{
  type?: string
  url?: string
} | string> | {
  type?: string
  url?: string
} | string

export interface PackageData {
  bin?: Record<string, string> | string
  description?: string
  displayName?: string
  features?: Array<FlexibleListItem>
  funding?: PackageFunding
  license?: string
  name: string
  repository?: PackageRepositoryObject | string
  scripts?: Record<string, string>
  version: string
}

export interface CliArgs {
  configDirectory: string
  licenseFile: string
  outputFile: string
  packageFile: string
}

export type CliArgsInput = {[Key in keyof CliArgs]?: CliArgs[Key] | undefined}

export interface Context {
  args: CliArgs
  config: ResolvedConfig
  fundingLink: string | null
  licenseUrl: string | null
  pkg: PackageData
  projectDirectory: string
  slug: string | null
  tag: string
  title: string
  tldwVersion: string
}

export interface WriteReadmeResult {
  bytes: number
  outputFile: string
  readmeText: string
  status: 'created' | 'overwritten' | 'unchanged'
}
