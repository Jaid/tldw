import type {CliArgs, Context} from './types.ts'

import * as path from 'forward-slash-path'

import metadata from '#root/package.json' with {type: 'json'}

import {getFundingLink, getRepositoryUrl, parseGitHubSlug} from './helpers.ts'
import readConfig from './readConfig.ts'
import readPkg from './readPkg.ts'

export const createReadmeContext = async (input: Partial<CliArgs> = {}, cwd = process.cwd()): Promise<Context> => {
  const packageFile = path.resolve(cwd, input.packageFile ?? 'package.json')
  const projectDirectory = path.dirname(packageFile)
  const args: CliArgs = {
    configDirectory: path.resolve(cwd, input.configDirectory ?? path.join(projectDirectory, 'docs/tldw')),
    licenseFile: path.resolve(cwd, input.licenseFile ?? path.join(projectDirectory, 'license.txt')),
    outputFile: path.resolve(cwd, input.outputFile ?? 'readme.md'),
    packageFile,
  }
  const [pkg, config, licenseExists] = await Promise.all([
    readPkg(packageFile),
    readConfig(args.configDirectory, projectDirectory),
    Bun.file(args.licenseFile).exists(),
  ])
  const repositoryUrl = getRepositoryUrl(pkg.repository)
  const slug = repositoryUrl ? parseGitHubSlug(repositoryUrl) : null
  const packageDirectory = typeof pkg.repository === 'object' ? pkg.repository.directory ?? '' : ''
  const relativeLicenseFile = path.join(packageDirectory, path.relative(projectDirectory, args.licenseFile))
  const licenseUrl = slug && licenseExists && relativeLicenseFile !== '..' && !relativeLicenseFile.startsWith('../') && !path.isAbsolute(relativeLicenseFile) ? `https://github.com/${slug}/raw/HEAD/${relativeLicenseFile.split('/').map(part => encodeURIComponent(part)).join('/')}` : null
  return {
    args,
    config,
    fundingLink: getFundingLink(pkg.funding),
    licenseUrl,
    pkg,
    projectDirectory,
    slug,
    tag: `v${pkg.version}`,
    title: pkg.displayName || pkg.title || pkg.domain || pkg.name,
    tldwVersion: metadata.version,
  }
}
