// Text styles and text stickers
import fs from 'node:fs/promises'
import { Jimp, loadFont, HorizontalAlign, VerticalAlign } from 'jimp'
import { SANS_64_WHITE, SANS_64_BLACK } from 'jimp/fonts'
import jsQR from 'jsqr'
import { cmd } from '#lib/registry.js'
import { toSticker, ffmpeg, need, UserError } from '#lib/util.js'

const input = ctx => need(ctx.q || ctx.quoted?.text, `Usage: ${ctx.prefix}${ctx.command} <text>`).slice(0, 1000)
const style = (name, desc, fn) => cmd({ name, cat: 'tools', desc, run: ctx => ctx.reply(fn(input(ctx))) })

const alpha = (U, L, D) => t => t.replace(/[A-Za-z0-9]/g, c => {
  const n = c.charCodeAt(0)
  if (c >= 'A' && c <= 'Z') return String.fromCodePoint(U + n - 65)
  if (c >= 'a' && c <= 'z') return String.fromCodePoint(L + n - 97)
  return D ? String.fromCodePoint(D + n - 48) : c
})
style('boldfont', 'Bold letters', alpha(0x1d5d4, 0x1d5ee, 0x1d7ec))
style('italicfont', 'Italic letters', alpha(0x1d608, 0x1d622))
style('scriptfont', 'Script letters', alpha(0x1d4d0, 0x1d4ea))
style('gothic', 'Gothic letters', alpha(0x1d56c, 0x1d586))
style('monofont', 'Typewriter letters', alpha(0x1d670, 0x1d68a, 0x1d7f6))
style('fullwidth', 'Wide letters', alpha(0xff21, 0xff41, 0xff10))
style('smallcaps', 'Small capitals', t => t.toLowerCase().replace(/[a-z]/g, c => 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘꞯʀꜱᴛᴜᴠᴡxʏᴢ'[c.charCodeAt(0) - 97]))
style('bubble', 'Circled letters', t => t.replace(/[a-z]/gi, c => String.fromCodePoint((c <= 'Z' ? 0x24b6 - 65 : 0x24d0 - 97) + c.charCodeAt(0))))
style('upsidedown', 'Upside down text', t => [...t.toLowerCase()].reverse().map(c => { const i = 'abcdefghijklmnopqrstuvwxyz.,!?'.indexOf(c); return i < 0 ? c : [...'ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz˙\'¡¿'][i] }).join(''))
style('spaced', 'S p a c e d text', t => [...t].join(' '))
style('strike', 'Strikethrough', t => [...t].map(c => c + '\u0336').join(''))
style('underline', 'Underline', t => [...t].map(c => c + '\u0332').join(''))
style('clap', 'Clap between words', t => t.split(/\s+/).join(' 👏 '))
style('leet', '1337 speak', t => t.replace(/[aeiost]/gi, c => ({ a: '4', e: '3', i: '1', o: '0', s: '5', t: '7' })[c.toLowerCase()]))
style('vaporwave', 'A e s t h e t i c', t => [...alpha(0xff21, 0xff41, 0xff10)(t)].join(' '))

// Image text uses a built-in Latin bitmap font
const latin = t => { if (!/^[\x20-\x7e\n]+$/.test(t)) throw new UserError('Picture text supports English letters only.'); return t.slice(0, 80) }
async function textImage(text, fg, bg) {
  const img = new Jimp({ width: 512, height: 512, color: bg })
  img.print({ font: await loadFont(fg), x: 24, y: 24, text: { text, alignmentX: HorizontalAlign.CENTER, alignmentY: VerticalAlign.MIDDLE }, maxWidth: 464, maxHeight: 464 })
  return img.getBuffer('image/png')
}
for (const [name, font, bg, desc] of [
  ['ttp', SANS_64_WHITE, 0x00000000, 'Text to sticker'],
  ['brat', SANS_64_BLACK, 0xffffffff, 'White text sticker'],
  ['neonsticker', SANS_64_WHITE, 0x0b7c8cff, 'Cyan text sticker'],
  ['darksticker', SANS_64_WHITE, 0x05080aff, 'Black text sticker']
]) {
  cmd({ name, cat: 'sticker', desc, async run(ctx) { await ctx.send({ sticker: await toSticker(await textImage(latin(input(ctx)), font, bg)) }) } })
}
cmd({
  name: 'smeme', alias: ['memetext'], cat: 'sticker', desc: 'Meme sticker: .smeme top|bottom',
  async run(ctx) {
    const media = [ctx.quoted?.media, ctx.media].find(m => m?.kind === 'image' || m?.kind === 'sticker' && !m.animated)
    need(media, 'Reply to an image.')
    const [top = '', bottom = ''] = latin(input(ctx)).split('|')
    const img = await Jimp.read(await ffmpeg(await media.download(), ['-vf', 'scale=512:512:force_original_aspect_ratio=decrease', '-frames:v', '1'], 'png'))
    const font = await loadFont(SANS_64_WHITE)
    for (const [text, y] of [[top, 4], [bottom, Math.max(0, img.height - 90)]]) {
      if (text) img.print({ font, x: 8, y, text: { text: text.toUpperCase(), alignmentX: HorizontalAlign.CENTER }, maxWidth: img.width - 16 })
    }
    await ctx.send({ sticker: await toSticker(await img.getBuffer('image/png')) })
  }
})
cmd({
  name: 'readqr', alias: ['qrread'], cat: 'tools', desc: 'Read a QR code from an image',
  async run(ctx) {
    const media = [ctx.quoted?.media, ctx.media].find(m => m?.kind === 'image')
    need(media, 'Reply to a QR image.')
    const img = await Jimp.read(await media.download())
    if (img.width > 1200) img.resize({ w: 1200 })
    const r = jsQR(new Uint8ClampedArray(img.bitmap.data), img.width, img.height)
    need(r, 'No QR code found.')
    await ctx.reply(`🔍 ${r.data}`)
  }
})
cmd({
  name: 'topdf', alias: ['imgtopdf'], cat: 'tools', desc: 'Image to PDF',
  async run(ctx) {
    const media = [ctx.quoted?.media, ctx.media].find(m => m?.kind === 'image')
    need(media, 'Reply to an image.')
    const jpg = await ffmpeg(await media.download(), ['-vf', "scale='min(1600,iw)':-2,format=yuvj420p", '-frames:v', '1'], 'jpg')
    const { width, height } = (await Jimp.read(jpg)).bitmap
    await ctx.send({ document: pdf(jpg, width, height), mimetype: 'application/pdf', fileName: `${(ctx.q || 'AWAIS-XMD').replace(/[^\w -]/g, '')}.pdf` })
  }
})
// Minimal one-page PDF wrapping a JPEG
function pdf(jpg, w, h) {
  const content = `q ${w} 0 0 ${h} 0 0 cm /I Do Q`
  const objects = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>`,
    [`<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n`, jpg, '\nendstream'],
    `<</Length ${content.length}>>\nstream\n${content}\nendstream`
  ]
  const parts = [Buffer.from('%PDF-1.4\n')]
  const offsets = []
  let size = parts[0].length
  const push = v => { const b = Buffer.isBuffer(v) ? v : Buffer.from(v); parts.push(b); size += b.length }
  objects.forEach((o, i) => { offsets.push(size); push(`${i + 1} 0 obj\n`); [].concat(o).forEach(push); push('\nendobj\n') })
  const xref = size
  push(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${objects.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`)
  return Buffer.concat(parts)
}
