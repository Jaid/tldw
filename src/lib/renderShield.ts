import type {ConfiguredShield, Context} from './types.ts'

import generateShield from './generateShield.ts'

type BuiltinShield = Extract<ConfiguredShield, string>
type ShieldRenderContext = Pick<Context, 'config' | 'fundingLink' | 'licenseUrl' | 'pkg' | 'slug' | 'tag'>
const isExcluded = (context: ShieldRenderContext, id: string) => {
  const normalizedId = id.trim().toLowerCase()
  return context.config.shields !== false && context.config.shields.exclude.some(excludedId => excludedId.toLowerCase() === normalizedId)
}
const requireGitHubSlug = (context: ShieldRenderContext, type: string) => {
  if (!context.slug) {
    throw new Error(`Built-in shield ${JSON.stringify(type)} requires package.json#repository to point to a GitHub repository.`)
  }
  return context.slug
}

export const renderBuiltinShield = (type: BuiltinShield, context: ShieldRenderContext): string => {
  if (isExcluded(context, type)) {
    return ''
  }
  switch (type) {
    case 'bun': {
      return generateShield({
        altText: 'Bun',
        path: 'badge/Bun-fbf0df',
        logo: 'bun',
        logoColor: 'fbf0df',
        variant: 'outline',
        colorSchemeAware: true,
        link: 'https://bun.sh',
      })
    }
    case 'types': {
      return generateShield({
        altText: 'TypeScript types included',
        path: 'badge/types-included-377cc8',
        logo: 'typescript',
        logoColor: 'fff',
        colorSchemeAware: true,
      })
    }
    case 'npm':
    case 'npmx': {
      const host = type === 'npm' ? 'npmjs.com' : 'npmx.dev'
      return generateShield({
        altText: `${context.pkg.name} on npm`,
        leftText: type,
        rightText: context.pkg.name,
        logo: 'npm',
        color: 'C23039',
        link: `https://${host}/package/${context.pkg.name}`,
      })
    }
    case 'pnpm': {
      return generateShield({
        altText: `${context.pkg.name} on pnpm`,
        leftText: 'pnpm',
        rightText: context.pkg.name,
        logo: 'pnpm',
        logoColor: 'white',
        color: 'F69220',
        link: `https://npmjs.com/package/${context.pkg.name}`,
      })
    }
    case 'yarn': {
      return generateShield({
        altText: `${context.pkg.name} on Yarn`,
        leftText: 'Yarn',
        rightText: context.pkg.name,
        logo: 'yarn',
        logoColor: 'white',
        color: '2F8CB7',
        link: `https://yarnpkg.com/package/${context.pkg.name}`,
      })
    }
    case 'deno': {
      return generateShield({
        altText: `${context.pkg.name} with Deno`,
        leftText: 'Deno',
        rightText: context.pkg.name,
        logo: 'deno',
        logoColor: 'white',
        color: '000000',
        link: 'https://deno.com',
      })
    }
    case 'jsdelivr': {
      return generateShield({
        altText: `${context.pkg.name} on jsDelivr`,
        leftText: 'jsDelivr',
        rightText: context.pkg.name,
        logo: 'html5',
        color: 'orange',
        logoColor: 'white',
        link: `https://www.jsdelivr.com/package/npm/${context.pkg.name}`,
      })
    }
    case 'unpkg': {
      return generateShield({
        altText: `${context.pkg.name} on UNPKG`,
        leftText: 'UNPKG',
        rightText: context.pkg.name,
        logo: 'html5',
        color: 'orange',
        logoColor: 'white',
        link: `https://unpkg.com/browse/${context.pkg.name}/`,
      })
    }
    case 'web': {
      return generateShield({
        altText: `${context.pkg.name} in the browser`,
        leftText: 'browser',
        rightText: context.pkg.name,
        logo: 'html5',
        color: 'orange',
        logoColor: 'white',
        link: `https://www.jsdelivr.com/package/npm/${context.pkg.name}`,
      })
    }
    case 'commitsSince': {
      const slug = requireGitHubSlug(context, type)
      return generateShield({
        path: 'badge/dynamic/json',
        query: {
          label: `commits since ${context.tag}`,
          query: '$.total_commits',
          url: `https://api.github.com/repos/${slug}/compare/${context.tag}...HEAD`,
        },
        altText: `Commits since ${context.tag}`,
        logo: 'github',
        link: `https://github.com/${slug}/compare/${context.tag}...HEAD`,
      })
    }
    case 'issues': {
      const slug = requireGitHubSlug(context, type)
      return generateShield({
        path: `github/issues/${slug}`,
        altText: 'Issues',
        logo: 'github',
        link: `https://github.com/${slug}/issues`,
      })
    }
    case 'license': {
      const slug = requireGitHubSlug(context, type)
      return generateShield({
        path: `github/license/${slug}`,
        altText: 'License',
        link: context.licenseUrl ?? undefined,
      })
    }
    case 'lastCommit': {
      const slug = requireGitHubSlug(context, type)
      return generateShield({
        path: `github/last-commit/${slug}`,
        altText: 'Last commit',
        logo: 'github',
        link: `https://github.com/${slug}/commits`,
      })
    }
    case 'githubPackages': {
      const slug = requireGitHubSlug(context, type)
      const packageName = `@${slug}`
      return generateShield({
        logo: 'github',
        link: `https://github.com/${slug}/packages`,
        altText: `${packageName} on GitHub Packages`,
        leftText: 'GitHub Packages',
        rightText: packageName,
        color: '24282e',
      })
    }
    case 'dependents': {
      return generateShield({
        path: `npm/dependents/${context.pkg.name}`,
        altText: 'Dependents',
        logo: 'npm',
        link: context.slug ? `https://github.com/${context.slug}/network/dependents` : undefined,
      })
    }
    case 'npmDownloads': {
      return generateShield({
        path: `npm/dm/${context.pkg.name}`,
        altText: 'Downloads',
        logo: 'npm',
        link: `https://npmjs.com/package/${context.pkg.name}`,
      })
    }
    case 'npmLatest': {
      return generateShield({
        path: `npm/v/${context.pkg.name}`,
        altText: 'Latest version on npm',
        logo: 'npm',
        link: `https://npmjs.com/package/${context.pkg.name}`,
        label: 'latest version',
      })
    }
    case 'actions': {
      if (context.config.shields === false || !context.config.shields.githubActions) {
        return ''
      }
      const slug = requireGitHubSlug(context, type)
      return generateShield({
        altText: 'Build status',
        link: `https://github.com/${slug}/actions`,
        logo: 'github',
        path: `github/ci/${slug}`,
      })
    }
    case 'sponsor': {
      if (!context.fundingLink) {
        return ''
      }
      return generateShield({
        altText: `Sponsor ${context.pkg.name}`,
        link: context.fundingLink,
        leftText: '<3',
        rightText: 'Sponsor',
        color: 'FF45F1',
      })
    }
  }
}

export const renderConfiguredShield = (definition: ConfiguredShield, context: ShieldRenderContext) => {
  if (typeof definition === 'string') {
    return renderBuiltinShield(definition, context)
  }
  if (definition.id && isExcluded(context, definition.id)) {
    return ''
  }
  return generateShield(definition)
}
