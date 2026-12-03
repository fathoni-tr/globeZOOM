// Builds the core (vanilla), the React wrapper and copies the Svelte wrapper into `dist/`.
import { execFileSync } from 'node:child_process'
import { cpSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const require = createRequire(import.meta.url)

rmSync(dist, { recursive: true, force: true })

const shared = {
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2020',
  minify: true,
  legalComments: 'none',
  external: ['cobe', 'maplibre-gl', 'react', 'react/jsx-runtime'],
  logLevel: 'info',
}

// Core.
await build({
  ...shared,
  entryPoints: [join(root, 'src/index.ts')],
  outfile: join(dist, 'index.js'),
})

// React wrapper: import the core from `../index.js` instead of bundling a second copy.
await build({
  ...shared,
  entryPoints: [join(root, 'src/react/index.tsx')],
  outfile: join(dist, 'react/index.js'),
  jsx: 'automatic',
  plugins: [
    {
      name: 'core-external',
      setup(b) {
        b.onResolve({ filter: /^\.\.\/index(\.js)?$/ }, () => ({
          path: '../index.js',
          external: true,
        }))
      },
    },
  ],
})

// Type declarations (core + React).
const tsc = require.resolve('typescript/bin/tsc')
execFileSync(process.execPath, [tsc, '-p', join(root, 'tsconfig.json'), '--emitDeclarationOnly'], {
  stdio: 'inherit',
})

// Svelte wrapper ships as source; the consumer's Svelte compiler builds it.
cpSync(join(root, 'src/svelte'), join(dist, 'svelte'), { recursive: true })

console.log('Built dist/')
