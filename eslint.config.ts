import type {Linter} from 'eslint'

import {makeEslintConfig, yamlConfig} from 'eslint-config-jaid'

const config: Array<Linter.Config> = [
  {ignores: ['private/']},
  ...makeEslintConfig({excludeSegments: ['yaml']}),
  {
    ...yamlConfig,
    files: ['**/*.{yaml,yml}'],
  },
]

export default config
