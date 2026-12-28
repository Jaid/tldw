import type {TypedOption} from '../config.schema.ts'

import * as path from 'forward-slash-path'

import {typedOptionDefinitionSchema} from '../config.schema.ts'
import {alphabeticalCollator} from './collator.ts'
import {readOptionalYaml} from './helpers.ts'

interface ActionInput {
  default?: unknown
  description?: string
  required?: boolean
}
interface ActionInfo {
  inputs?: Record<string, ActionInput>
}
const toDefinition = (value: unknown): Omit<TypedOption, 'id'> => {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return typedOptionDefinitionSchema.parse(value)
  }
  return {default: value}
}

export default async (file: string, projectDirectory: string) => {
  const {options, actionInfo} = await Promise.allKeyed({
    options: readOptionalYaml<Record<string, unknown>>(file),
    actionInfo: readOptionalYaml<ActionInfo>(path.join(projectDirectory, 'action.yml')),
  })
  const entries = new Map(Object.entries(options ?? {}).map(([id, value]) => [id, toDefinition(value)]))
  for (const [id, input] of Object.entries(actionInfo?.inputs ?? {})) {
    const entry = entries.get(id) ?? {}
    if (typeof input.description === 'string') {
      entry.info ??= input.description
    }
    if (!Object.hasOwn(entry, 'default') && !Object.hasOwn(entry, 'defaultRaw') && Object.hasOwn(input, 'default')) {
      entry.default = input.default
    }
    if (typeof input.required === 'boolean') {
      entry.required ??= input.required
    }
    entries.set(id, entry)
  }
  return [...entries].map(([id, entry]) => ({
    id,
    ...entry,
  })).toSorted((a, b) => Number(Boolean(b.required)) - Number(Boolean(a.required)) || alphabeticalCollator.compare(a.id, b.id))
}
