// Joins src/ and three small libraries into one page:  npm install && node build.mjs [output folder, default ../docs]
import { readFileSync as read, writeFileSync as write, readdirSync, mkdirSync } from 'node:fs';
import { transformSync } from 'esbuild';
const out = process.argv[2] || '../docs'; mkdirSync(out, { recursive: true });
const lib = f => transformSync(read('node_modules/' + f, 'utf8'), { minify: true, legalComments: 'none' }).code, font = f => read('node_modules/' + f).toString('base64');
const game = '{\n"use strict";\n' + readdirSync('src').filter(f => /^\d.*\.js$/.test(f)).sort().map(f => read('src/' + f, 'utf8')).join('\n') + '\n}';
const libs = [read('node_modules/peerjs/dist/peerjs.min.js', 'utf8').split('//# sourceMappingURL')[0], lib('qrcode-generator/qrcode.js'), lib('jsqr/dist/jsQR.js')];
for (const s of [game, ...libs]) if (s.includes('</script')) throw Error('unsafe script text');
const face = (name, w, f) => `@font-face{font-family:"${name}";font-weight:${w};src:url(data:font/woff2;base64,${font(f)})}`;
write(out + '/index.html', read('src/page.html', 'utf8')
  .replace(/<link rel="stylesheet"[^>]*>\n<style>/, () => '<style>\n' + face('Lilita One', 400, '@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2') + '\n' + face('Rubik', '300 900', '@fontsource-variable/rubik/files/rubik-latin-wght-normal.woff2'))
  .replace('<!--HEAD-->', '<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icon-192.png">\n<link rel="icon" href="icon-192.png">')
  .replace('<claude-share></claude-share>\n', '')
  .replace('<!--LIBS-->', () => '<!-- PeerJS 1.5.5 (MIT), qrcode-generator 1.4.4 (MIT), jsQR 1.4.0 (Apache-2.0) -->\n' + libs.map(l => `<script>${l}</script>`).join('\n'))
  .replace('/*GAME*/', () => game));
