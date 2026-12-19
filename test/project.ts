import type {Config, PackageData} from '#src/index.ts'

import {tmpdir} from 'node:os'

import * as path from 'forward-slash-path'
import fs from 'fs-extra'
import {stringify} from 'yaml'

import {createReadmeContext} from '#src/index.ts'
import readConfig from '#src/lib/readConfig.ts'

export const makeDirectory = () => fs.promises.mkdtempDisposable(path.join(tmpdir(), 'tldw project '))

export const makeProject = async (config?: Config, pkg: {[Key in keyof PackageData]?: PackageData[Key] | undefined} = {}) => {
  const directory = await makeDirectory()
  const projectDirectory = directory.path
  const configDirectory = path.join(projectDirectory, 'docs/tldw')
  const args = {
    configDirectory,
    licenseFile: path.join(projectDirectory, 'license.txt'),
    outputFile: path.join(projectDirectory, 'readme.md'),
    packageFile: path.join(projectDirectory, 'package.json'),
  }
  await Bun.write(args.packageFile, JSON.stringify({
    name: 'test-package',
    version: '1.2.3',
    description: 'Package description.',
    repository: 'github:example/test-repository',
    ...pkg,
  }))
  if (config) {
    await Bun.write(path.join(configDirectory, 'config.yml'), stringify(config))
  }
  return {
    [Symbol.asyncDispose]: () => directory.remove(),
    args,
    configDirectory,
    projectDirectory,
    getContext: () => createReadmeContext(args),
    read: () => readConfig(configDirectory, projectDirectory),
  }
}
