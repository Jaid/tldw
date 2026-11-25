import * as path from 'forward-slash-path'
import {globby} from 'globby'

import collator from './collator.ts'
import {getFileStem, readCodeFragment, supportedCodeExtensions} from './helpers.ts'

export default async (configDirectory: string) => {
  const relevantFiles = await globby(supportedCodeExtensions.map(extension => `result*.${extension}`), {
    cwd: configDirectory,
    onlyFiles: true,
    caseSensitiveMatch: true,
  })
  const ids = [...new Set(relevantFiles.map(getFileStem).filter(id => id !== 'result'))].toSorted((idA, idB) => collator.compare(idA, idB))
  const entries = await Promise.all(ids.map(async id => {
    const fragment = await readCodeFragment(path.join(configDirectory, id))
    return fragment && {
      id,
      ...fragment,
    }
  }))
  return entries.filter(entry => entry !== null)
}
