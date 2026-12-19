import type {ConfiguredShield, Context} from './types.ts'

import generateShield from './generateShield.ts'

export type ShieldRenderContext = Pick<Context, 'config' | 'fundingLink' | 'licenseUrl' | 'pkg' | 'slug' | 'tag'>
const splitPath = (path: string) => {
  return path.split('/')
}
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

export const renderBuiltinShield = (type: string, context: ShieldRenderContext) => {
  if (isExcluded(context, type)) {
    return ''
  }
  if (type === 'bun') {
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
  if (type === 'types') {
    return generateShield({
      altText: 'TypeScript types included',
      path: 'badge/types-included-377cc8',
      logo: 'typescript',
      logoColor: 'fff',
      colorSchemeAware: true,
    })
  }
  if (type === 'npm') {
    return generateShield({
      altText: `${context.pkg.name} on npm`,
      leftText: 'npm',
      rightText: context.pkg.name,
      logo: 'npm',
      color: 'C23039',
      link: `https://npmjs.com/package/${context.pkg.name}`,
    })
  }
  if (type === 'npmx') {
    return generateShield({
      altText: `${context.pkg.name} on npm`,
      leftText: 'npmx',
      rightText: context.pkg.name,
      logo: 'npm',
      color: 'C23039',
      link: `https://npmx.dev/package/${context.pkg.name}`,
    })
  }
  if (type === 'pnpm') {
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
  if (type === 'yarn') {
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
  if (type === 'deno') {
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
  if (type === 'jsdelivr') {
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
  if (type === 'unpkg') {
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
  if (type === 'web') {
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
  if (type === 'commitsSince') {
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
  if (type === 'issues') {
    const slug = requireGitHubSlug(context, type)
    return generateShield({
      path: ['github', 'issues', ...splitPath(slug)],
      altText: 'Issues',
      logo: 'github',
      link: `https://github.com/${slug}/issues`,
    })
  }
  if (type === 'license') {
    const slug = requireGitHubSlug(context, type)
    return generateShield({
      path: ['github', 'license', ...splitPath(slug)],
      altText: 'License',
      link: context.licenseUrl ?? undefined,
    })
  }
  if (type === 'lastCommit') {
    const slug = requireGitHubSlug(context, type)
    return generateShield({
      path: ['github', 'last-commit', ...splitPath(slug)],
      altText: 'Last commit',
      logo: 'github',
      link: `https://github.com/${slug}/commits`,
    })
  }
  if (type === 'githubPackages') {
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
  if (type === 'dependents') {
    return generateShield({
      path: ['npm', 'dependents', ...splitPath(context.pkg.name)],
      altText: 'Dependents',
      logo: 'npm',
      link: context.slug ? `https://github.com/${context.slug}/network/dependents` : undefined,
    })
  }
  if (type === 'npmDownloads') {
    return generateShield({
      path: ['npm', 'dm', ...splitPath(context.pkg.name)],
      altText: 'Downloads',
      logo: 'npm',
      link: `https://npmjs.com/package/${context.pkg.name}`,
    })
  }
  if (type === 'npmLatest') {
    return generateShield({
      path: ['npm', 'v', ...splitPath(context.pkg.name)],
      altText: 'Latest version on npm',
      logo: 'npm',
      link: `https://npmjs.com/package/${context.pkg.name}`,
      label: 'latest version',
    })
  }
  if (type === 'actions') {
    if (context.config.shields === false || !context.config.shields.githubActions) {
      return ''
    }
    const slug = requireGitHubSlug(context, type)
    return generateShield({
      altText: 'Build status',
      link: `https://github.com/${slug}/actions`,
      logo: 'github',
      path: ['github', 'ci', ...splitPath(slug)],
    })
  }
  if (type === 'sponsor') {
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
  throw new Error(`Unknown shield type: ${type}`)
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
