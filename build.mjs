// Puts the images, music and scripts from src/ inside one self-contained file: index.html
// Run it with: node build.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const at = (p) => new URL(p, import.meta.url);
const scripts = ['util', 'art', 'world', 'spine', 'intro', 'main'].map((f) => readFileSync(at(`src/js/${f}.js`), 'utf8')).join('\n');
const html = readFileSync(at('src/index.html'), 'utf8')
  .replace('<!--INCLUDE:script-->', () => `<script>\n(() => {\n'use strict';\n${scripts}\n})();\n</script>`)
  .replace(/%%([a-z]+\.(webp|mp3|bin))%%/g, (_, f, ext) => (ext === 'bin' ? '' : `data:${ext === 'mp3' ? 'audio/mpeg' : 'image/webp'};base64,`) + readFileSync(at('src/assets/' + f)).toString('base64'));
writeFileSync(at('index.html'), html);
console.log('index.html written, ' + (html.length / 1024).toFixed(0) + ' KB');
