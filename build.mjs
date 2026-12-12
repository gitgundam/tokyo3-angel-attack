import { build } from 'esbuild'
import { readFileSync as read, writeFileSync, mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
const load = (p) => read(p, 'utf8')
const embed = (p) => 'data:font/woff2;base64,' + read(p).toString('base64')
const fonts = 'node_modules/@fontsource/'
function font(family, weight, p) {
  const name = p + '-latin-' + weight + '-normal.woff2'
  return `@font-face{font-family:${family};font-weight:${weight};src:url(${embed(fonts + p + '/files/' + name)}) format('woff2')}`
}
function titleFont() {
  const dir = fonts + 'noto-serif-sc/'
  const css = load(dir + '900.css')
  let out = ''
  for (const c of '使徒、袭来初号机') {
    const id = c.codePointAt(0)
    for (const m of css.matchAll(/url\(\.\/(files\/[^)]+woff2)\)[^;]*;\s*unicode-range: ([^;]+);/g)) {
      const hit = m[2].split(',').some((range) => {
        const [s, e = s] = range
          .trim()
          .slice(2)
          .split('-')
          .map((i) => parseInt(i, 16))
        return id >= s && id <= e
      })
      if (hit) {
        out += `@font-face{font-family:Mincho;font-weight:900;src:url(${embed(dir + m[1])}) format('woff2');unicode-range:U+${id.toString(16)};}`
        break
      }
    }
  }
  return out
}
const css = titleFont() + font('Barlow', 700, 'barlow-condensed') + font('Mono', 500, 'ibm-plex-mono')
const licenses = [
  'three',
  'camera-controls',
  '@fontsource/noto-serif-sc',
  '@fontsource/barlow-condensed',
  '@fontsource/ibm-plex-mono',
]
  .map((p) => p + '\n' + load('node_modules/' + p + '/LICENSE'))
  .join('\n')
async function bundle() {
  let result = await build({
    entryPoints: ['src/main.js'],
    write: false,
    minify: true,
    bundle: true,
    loader: { '.mp3': 'base64' },
    format: 'iife',
    target: ['es2020'],
    legalComments: 'inline',
  })
  return load('src/page.html')
    .replace('/*STYLE*/', () => css + '\n' + load('src/style.css') + '\n' + load('src/battle.css') + '\n' + load('src/timeline.css'))
    .replace('/*APP*/', () => result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
    .replace('<!--LICENSES-->', () => '<!--\n' + licenses.replaceAll('-->', '-- >') + '\n-->')
}
mkdirSync('dist', { recursive: true })
if (process.argv.includes('--serve')) {
  const port = Number(process.env.PORT) || 4173
  createServer(async (req, res) => {
    if (req.url === '/favicon.ico') {
      res.writeHead(204)
      res.end()
      return
    }
    try {
      const html = await bundle()
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(html)
    } catch (err) {
      res.writeHead(500)
      res.end(String(err))
    }
  }).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port))
} else {
  const html = await bundle()
  writeFileSync('dist/index.html', html)
  console.log(resolve('dist/index.html'), Math.round(html.length / 1024) + ' KiB')
}
