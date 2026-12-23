import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { relative, join, sep } from 'node:path'
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== 'sw.js')
  .map((f) => './' + relative('dist', join(f.parentPath, f.name)).split(sep).join('/'))
  .filter((f) => !f.startsWith('./licenses/'))
  .sort()
const worker = readFileSync('scripts/worker.js', 'utf8')
const hash = createHash('sha256').update(worker)
for (const file of files) hash.update(file).update(readFileSync('dist/' + file))
writeFileSync(
  'dist/sw.js',
  'const files=' +
    JSON.stringify(files) +
    ', version="' +
    hash.digest('hex').slice(0, 16) +
    '";\n' +
    worker,
)
