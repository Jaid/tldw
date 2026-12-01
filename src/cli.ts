#!/usr/bin/env bun

import {cli as createCli} from 'clerc'

import metadata from '#root/package.json' with {type: 'json'}

import {logWriteReadmeResult, writeReadme} from './index.ts'

export const cli = createCli({
  name: metadata.name,
  version: metadata.version,
  description: metadata.description,
  flags: {
    outputFile: {
      type: String,
      short: 'o',
      description: 'output file (default: ./readme.md)',
    },
    configDirectory: {
      type: String,
      short: 'c',
      description: 'fragment and config directory (default: docs/tldw beside package.json)',
    },
    packageFile: {
      type: String,
      short: 'p',
      description: 'package metadata (default: ./package.json)',
    },
    licenseFile: {
      type: String,
      short: 'l',
      description: 'license file (default: license.txt beside package.json)',
    },
  },
  async run({flags, log, terminal}) {
    const cwd = terminal.cwd()
    const result = await writeReadme(flags, cwd)
    logWriteReadmeResult(result, cwd, message => log.success(message))
  },
})

if (import.meta.main) {
  await cli.runMain()
}
