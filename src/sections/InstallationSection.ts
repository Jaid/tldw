import type {InstallationType} from '../config.schema.ts'
import type {PackageManager} from '../lib/packageManagers.ts'
import type {SectionContents} from './base/Section.ts'

import fencen from 'fencen'
import flattenString from 'flatten-string'

import {getBrowserModuleUrl} from '../lib/helpers.ts'
import {renderBuiltinShield} from '../lib/renderShield.ts'
import {HeaderSection} from './base/HeaderSection.ts'

interface InstallationCommand {
  bonusText?: string | undefined
  command: string
  header: PackageManager | 'githubPackages'
}
const installationCommandFactories = {
  bun: {
    production: (packageSpec: string) => `bun add ${packageSpec}`,
    development: (packageSpec: string) => `bun add --dev ${packageSpec}`,
    global: (packageSpec: string) => `bun add --global ${packageSpec}`,
  },
  npm: {
    production: (packageSpec: string) => `npm install ${packageSpec}`,
    development: (packageSpec: string) => `npm install --save-dev ${packageSpec}`,
    global: (packageSpec: string) => `npm install --global ${packageSpec}`,
  },
  pnpm: {
    production: (packageSpec: string) => `pnpm add ${packageSpec}`,
    development: (packageSpec: string) => `pnpm add --save-dev ${packageSpec}`,
    global: (packageSpec: string) => `pnpm add --global ${packageSpec}`,
  },
  yarn: {
    production: (packageSpec: string) => `yarn add ${packageSpec}`,
    development: (packageSpec: string) => `yarn add --dev ${packageSpec}`,
    global: (packageSpec: string) => `yarn dlx ${packageSpec}`,
  },
  deno: {
    production: (packageSpec: string) => `deno add npm:${packageSpec}`,
    development: (packageSpec: string) => `deno add --dev npm:${packageSpec}`,
    global: (packageSpec: string) => `deno install --global npm:${packageSpec}`,
  },
} satisfies Record<PackageManager, Record<InstallationType, (packageSpec: string) => string>>

export class InstallationSection extends HeaderSection {
  readonly id = 'installation'

  protected override collectBody(): SectionContents {
    const contents = super.collectBody()
    const commands = this.getCommands()
    const generated = commands.map(command => {
      const shield = renderBuiltinShield(command.header, this.context)
      const header = command.bonusText ? flattenString.spaced(`${shield}<br>`, command.bonusText) : shield
      return flattenString.paragraphs(header, fencen.block(command.command, {language: 'sh'}))
    })
    if (commands.length && !this.context.config.tldw.needsNodeRuntime) {
      generated.push(flattenString.paragraphs(
        flattenString.spaced(renderBuiltinShield('jsdelivr', this.context), renderBuiltinShield('unpkg', this.context)),
        fencen.block(`<script type="module">\n  import * as pkg from ${JSON.stringify(getBrowserModuleUrl(this.context.pkg))}\n</script>`, {language: 'html'}),
      ))
    }
    return {
      ...contents,
      content: [...contents.content ?? [], ...generated],
    }
  }

  getCommands(): Array<InstallationCommand> {
    const context = this.context
    const commands: Array<InstallationCommand> = []
    const installation = context.config.installation
    if (!installation) {
      return commands
    }
    const packageSpec = (name: string) => (installation.version ? `${name}@^${context.pkg.version}` : name)
    for (const packageManager of installation.packageManagers) {
      commands.push({
        header: packageManager,
        command: installationCommandFactories[packageManager][installation.type](packageSpec(context.pkg.name)),
        bonusText: packageManager === 'yarn' && installation.type === 'global' ? 'Run on demand with Yarn:' : undefined,
      })
    }
    if (installation.githubPackage) {
      const slug = context.slug
      if (!slug) {
        throw new Error('GitHub Packages installation requires package.json#repository to point to a GitHub repository.')
      }
      commands.push({
        header: 'githubPackages',
        bonusText: '(if [configured properly](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry))',
        command: installationCommandFactories.npm[installation.type](packageSpec(`@${slug}`)),
      })
    }
    return commands
  }

  override getPriority() {
    return 200
  }
}
