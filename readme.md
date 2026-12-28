![Banner](docs/tldw/banner.svg)

<center><a href="https://npmjs.com/package/tldw"><img src="https://shieldcn.dev/npm/v/tldw.svg?variant=secondary&amp;logo=npm&amp;label=latest+version" alt="Latest version on npm"/></a> <a href="https://github.com/Jaid/tldw/raw/HEAD/license.txt"><img src="https://shieldcn.dev/github/license/Jaid/tldw.svg?variant=secondary" alt="License"/></a></center>

# tl;dw

Generate README files from package metadata and configurable fragments.

## installation

<a href="https://bun.sh"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/Bun-fbf0df.svg?variant=outline&amp;logo=bun&amp;logoColor=fbf0df&amp;mode=dark"><img src="https://shieldcn.dev/badge/Bun-fbf0df.svg?variant=outline&amp;logo=bun&amp;logoColor=fbf0df&amp;mode=light" alt="Bun"/></picture></a>

```sh
bun add --dev tldw
```

## usage

Run `bunx tldw` in a project to generate `readme.md`. Use `--package-file` to select another project. The default config directory and license are relative to that package; `--output-file` and other explicit paths are relative to the working directory. Run `bunx tldw --help` for the flags.

The same defaults apply to the Bun API:

```ts
import {writeReadme} from 'tldw'

const {status, outputFile, readmeText, bytes} = await writeReadme()
```

`status` is `created`, `overwritten` or `unchanged`. An identical README is left on disk without updating its timestamp.

### configuration

Both `docs/tldw/config.yml` and `docs/tldw/config.ts` are optional. When both exist, TypeScript overrides YAML. Objects merge recursively; arrays and scalar values replace earlier values rather than being concatenated. Defaults are applied after merging. Each source is validated independently, so a typo is not silently hidden by the other file.

```yml
installation:
  type: production
  packageManagers: npm
  version: false

development: false

shields:
  items:
    - npmLatest
    - license
    - bun
  exclude: actions

description:
  personal: false
  link: https://example.com
  linkName: project website

tldw:
  maxBlankLines: 1
  needsNodeRuntime: true
  svgStrategy: file
  terminal:
    columns: 120
    decoration: false
    prompt: false
    width: 768

troubleshooting: ./troubleshooting.md
sections:
  sampleConfig: ./examples/settings.json
```

TypeScript configuration must default-export an object. It runs as a Bun module that is loaded afresh for every generation, so imports, top-level `await` and Bun APIs may be used to assemble it. Configuration modules execute project code, so only generate documentation for projects whose configuration you trust.

```ts
import type {Config} from 'tldw'

export default {
  installation: {
    type: 'production',
    packageManagers: ['npm', 'bun'],
  },
  development: false,
} satisfies Config
```

`Config` is the schema’s input type. `ResolvedConfig` is its validated output with defaults. `configSchema` is exported from `tldw`; its implementation lives in `src/config.schema.ts`. Unknown top-level keys are allowed only when their value is a nonempty file path, in which case they define file-backed sections. Invalid known section options are errors.

### section options

Built-in sections have top-level configuration keys matching their IDs. `false` disables the entire section, including discovered Markdown and child loaders. Except for `page`, `true` enables a section with defaults. An omitted key retains the normal default behavior.

| Key | Section-specific options |
| --- | --- |
| `installation` | `type`: `production`, `development` or `global`; `packageManagers`: one or more of `bun`, `npm`, `pnpm`, `yarn` and `deno`; `version`: include `@^<version>`; `githubPackage`: add GitHub Packages instructions |
| `description` | `personal`, `link` and `linkName` |
| `shields` | `items`: one row or an array of rows; `exclude`: shield IDs to omit; `githubActions`: override workflow detection |
| `banner` | `text`, `font`, `topColor` and `bottomColor`; a string is shorthand for `text` |
| `page` | one URL, an array of URLs or `{url: …}`; displays centered links below the title |
| `cliUsage` | `binName`: select a command or use `true` for automatic selection; `example`: the example shell command |
| `environmentVariables` | `values`: environment-variable descriptions, merged with `envVars.yml` |
| `features` | `items`: strings or `{title, description}` objects; defaults to `package.json#features` |
| `props` | `entries`: root properties; `objects`: named property groups; `order`: `original`, `alphabetical` or `jaid`; `style`: `list` or `table` |
| `example` | `resultMayVary`: qualify named example results |
| `usage` | `resultMayVary`: qualify the usage result |
| `generationComment` | `false` omits the generated-file comment |

`installation: true` and `installation: {}` select production installation with npm. A string sets just the type, so `installation: development` is shorthand for `installation: {type: development}`. If `installation` is omitted, automatic install commands remain off but an installation Markdown fragment may still render. `installation: false` suppresses both.

`banner` is off by default. The default shield row contains the npm version and license when provided; the Bun shield is available only when configured explicitly. `shields: false` disables the top shield section; `shields.exclude` also applies to badges embedded in other sections. `cliUsage` automatically selects a command for global installation; otherwise it needs an explicit `binName`. `tryInBrowser: true` explicitly enables browser instructions and `tryInBrowser: false` disables the entire section.

`development: true` or `development: {}` enables generated development commands. When the setting is omitted, either `development.md` or a file matching `development/*.md` enables the section. Explicit `development: false` suppresses both the fragments and the commands.

Document-wide settings live under `tldw`. `tldw.needsNodeRuntime` is shared by Installation and TryInBrowser; when it is `false`, browser instructions are automatically enabled unless explicitly disabled. `tldw.maxBlankLines` is a nonnegative integer and defaults to `1`. `tldw.svgStrategy` controls generated SVG output and defaults to `file`; `bundleSvg` inserts raw SVG markup and `bundleImg` inserts an `<img>` with a base64 data URL. `tldw.terminal.prompt` defaults to `false`; `true` prepends an automatically derived prompt such as `> bun ./minimalExample.ts` to generated terminal screenshots, with `> ` rendered in green and the script path rendered in blue, while a string is inserted verbatim as the prompt line. `tldw.terminal.columns` defaults to `120` and controls the generated terminal grid width. `tldw.terminal.decoration` defaults to `false`; `windowsTerminal` adds Windows Terminal chrome and uses the current package name as the tab title. `tldw.terminal.width` defaults to `768`; a positive integer limits the displayed terminal image width in pixels without changing its columns or generated SVG grid, while `false` disables the display-width limit.

Browser examples import the versioned ESM entry from jsDelivr. GitHub-specific badges and GitHub Packages instructions require a GitHub repository in `package.json`; projects hosted elsewhere can still use npm badges, local development scripts and license text.

### file-backed sections

File-backed sections can be declared either as arbitrary top-level keys or in the `sections` map. These forms are equivalent: `troubleshooting: ./troubleshooting.md` and `sections: {troubleshooting: ./troubleshooting.md}`. Paths resolve relative to the configured tldw directory, not the current working directory. Use `../../` to refer to the project root from `docs/tldw`.

A `.md` file is inserted as Markdown. Other files are safely fenced with their extension as the language, or without a language for extensionless files. Referenced TypeScript files are displayed, not executed. Missing explicit files cause generation to fail before the README is overwritten.

Custom section titles are derived from their IDs, such as `sampleConfig → sample config`. New sections have priority `100`. Mapping an existing built-in headed ID through `sections`, such as `sections.development`, replaces that section’s automatic content while retaining its title and priority. Built-in top-level keys keep their section-option meaning, so `development: false` still disables the replacement.

### automatic Markdown sections

Sections look for `<key>.md` in `docs` and in the configured fragment directory (by default `docs/tldw`), in that order. Headed sections also load **mini files** matching `<key>/*.md` directly inside those directories, without recursing. After the section body, minis render in root order and then in numeric filename order (`2` before `10`). Sorting uses English collation so the host locale does not change the generated README. A file explicitly mapped through `sections` still replaces automatic content.

A mini file that starts with `# Title` uses that heading as its subsection title if the file has no other H1. Otherwise, the filename without `.md` supplies the title, with underscores replaced by spaces. The file’s headings are nested beneath it. For example, `development/build_steps.md` starting with `# Build` and containing `## Tests` renders `### Build` and `#### Tests`. If it instead contains `# Linux` and `# Windows`, it renders `### build steps` with `#### Linux` and `#### Windows`. Heading-like text in fenced code blocks does not count. Blank mini files are skipped.

Available headed IDs, in display order, are `intro`, `screenshots`, `minimalExample`, `features`, `installation`, `requirements`, `setup`, `warning`, `example`, `usage`, `advancedUsage`, `options`, `api`, `props`, `tryInBrowser`, `cliUsage`, `urlQueryParameters`, `environmentVariables`, `notes`, `related`, `faq`, `legal`, `architecture`, `development`, `license` and `thirdParties`.

`description` is inline beneath the README title and `result` is inline within Example. Headings within fragments are relative: their shallowest heading is placed directly beneath the containing section while deeper headings retain their relative hierarchy. Heading-like text inside fenced code is unchanged.

Sections are ordered by `getPriority()`. The default is `100` and higher priorities render first. Intro, Screenshots and Features appear in that order before Installation.

#### reusing a section class in the Bun API

Pass a key when constructing a second instance. For example, this adds release notes alongside the built-in notes section:

```ts
import {createReadmeContext, createSections, loadSections, NotesSection, ReadmeSection} from 'tldw'

const context = await createReadmeContext()
const releaseNotes = new NotesSection(context, 'releaseNotes')
const readme = new ReadmeSection(context, createSections(context, [releaseNotes]))
await loadSections([readme])
const markdown = readme.render()
```

Both instances have `id === 'notes'`, so `notes: false` disables both. Their keys select different fragments and headings: `notes.md` renders under `## notes` and `releaseNotes.md` under `## release notes`. The default key is the ID. Active headed siblings need distinct keys and distinct rendered titles. In a `HeaderSection` subclass, override `getDefaultTitle()` to customize the unkeyed heading without overriding the headings of keyed instances.

`createSections` applies file overrides by key, so `sections.releaseNotes` replaces only the extra instance. A key also names section-specific files and directories such as example scripts or screenshot folders. It does not rename shared inputs such as `license.txt` or `result.ts`.

### specialized source files

`docs/tldw/envVars.yml` supplements `environmentVariables.values`. Values in the YAML file win when a variable occurs in both places. `docs/tldw/usageOptions.yml` describes option types, defaults and explanations, supplemented by inputs from the project’s `action.yml`.

Minimal-example source is loaded from the first existing `docs/tldw/minimalExample.{ts,tsx,js,jsx}` and renders immediately above Features. Full example source is loaded from the first existing `docs/tldw/example.{ts,tsx,js,jsx}`. Named example results use `docs/tldw/result*.{ts,tsx,js,jsx}`. The unqualified `result.{ts,tsx,js,jsx}` belongs below Usage.

Usage also collects `usage.{ts,tsx,js,jsx}` and `usage/*.*` in both `docs` and `docs/tldw`. It skips `.ansi.log` and `.ansi.svg` files as standalone examples. Files matching `usage/*.md` become mini subsections; the other source files appear as code fences in the Usage body. A matching `.ansi.log` beside a Usage, Example or Minimal Example script is rendered with `vectorize-terminal` directly below that script. With the default `file` SVG strategy, tldw writes a sibling `.ansi.svg` and references it from the README. Generated banners use the same strategy; `file` writes `banner.svg` in the configured tldw directory.

Screenshots are discovered recursively under `docs/screenshots` and `docs/tldw/screenshots`. Supported formats are AVIF, GIF, JPEG, JPEG XL, PNG, SVG and WebP. Project-level screenshots come first, with numeric-natural filename ordering within each directory. Image URLs are relative to the project root.

Feature descriptions use the flexible-list renderer: plain items become bullets, one-line descriptions use an en dash and complex descriptions promote the entire list to nested headings. Descriptions also accept MarkdownMap contents.

Props default to `order: jaid`: `key`, `id`, `className`, naturally sorted normal props, `ref`, naturally sorted `on[A-Z]` events, then `children`. `order: original` preserves declaration order and `order: alphabetical` sorts only by prop ID. `props.objects` maps section names to the same entry shapes accepted by `props.entries`; each object becomes a nested heading and inherits the section’s style and ordering. Array-form entries may use an ID path such as `['value', 'nested', 1]`, rendered as `value.nested[1]`; non-identifier string segments use quoted bracket notation.

Options and Props share `markdownElements.optionsList` and `markdownElements.optionsTable`. `options.style` defaults to `table`; `props.style` defaults to `list`. Compact list entries render their ID, optional type and optional default, followed by a one-line `info` description. Structured `default` values are serialized with `serialize-javascript`, preserving JavaScript values such as `NaN` and `-0`. Use `defaultRaw` to supply your own Markdown without serialization or code fences. `default` and `defaultRaw` are mutually exclusive. If any `info` contains a newline, every list entry is promoted to its own heading with type/default metadata bullets and the description beneath it. The table renderer includes only the required, type, default and info columns that occur; when entries contain IDs only, it falls back to the compact bullet list. Table cells escape pipes and replace line breaks with `<br>`. `required: true` is rendered as an unlabeled `*` marker.

The generation comment names documentation directories containing source files, joined with ` and `. It recognizes both configuration formats and custom file sources.

## license

[MIT License](https://github.com/Jaid/tldw/raw/HEAD/license.txt)<br>
Copyright © 2026, Jaid \<jaid.jsx@gmail.com> (https://github.com/Jaid)

<!--
readme generated with tldw v10.0.0 from ./docs/tldw
github.com/Jaid/tldw
-->
