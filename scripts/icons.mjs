import sharp from 'sharp'
import { readFile } from 'node:fs/promises'
const svg = await readFile('public/icon.svg', 'utf8')
for (const [name, size] of [
  ['192', 192],
  ['512', 512],
  ['apple', 180],
  ['maskable', 512],
]) {
  const image = name === 'maskable' ? svg.replace('rx="22"', 'rx="0"') : svg
  await sharp(Buffer.from(image))
    .resize(size)
    .png()
    .toFile('public/' + name + '.png')
}
