import { createHash, randomInt, randomUUID } from 'node:crypto'
import QRCode from 'qrcode'
import { cmd } from '#lib/registry.js'
import { calculate } from '#lib/calc.js'
import { getJSON, getBuffer, need, ffmpeg, UserError } from '#lib/util.js'

const tool = def => cmd({ cat: 'tools', ...def })
const input = ctx => need(ctx.q || ctx.quoted?.text, `Usage: ${ctx.prefix}${ctx.command} <text>`)
const text = (name, desc, fn, alias) => tool({ name, alias, desc, run: async ctx => ctx.reply(String(fn(input(ctx)))) })

tool({ name: 'calc', alias: ['math'], desc: 'Calculator', run: ctx => ctx.reply(`🧮 ${calculate(input(ctx))}`) })
tool({ name: 'qr', desc: 'Make a QR code', async run(ctx) { await ctx.send({ image: await QRCode.toBuffer(input(ctx), { width: 600, margin: 2 }) }) } })
text('base64', 'Encode base64', t => Buffer.from(t).toString('base64'))
text('unbase64', 'Decode base64', t => Buffer.from(t, 'base64').toString('utf8'))
text('binary', 'Text to binary', t => [...Buffer.from(t)].map(b => b.toString(2).padStart(8, '0')).join(' '))
text('unbinary', 'Binary to text', t => Buffer.from((t.match(/[01]{8}/g) || []).map(b => parseInt(b, 2))).toString())
text('hex', 'Text to hex', t => Buffer.from(t).toString('hex'))
text('sha256', 'SHA-256 hash', t => createHash('sha256').update(t).digest('hex'))
text('md5', 'MD5 hash', t => createHash('md5').update(t).digest('hex'))
text('upper', 'UPPERCASE', t => t.toUpperCase())
text('lower', 'lowercase', t => t.toLowerCase())
text('fliptext', 'Reverse text', t => [...t].reverse().join(''))
text('count', 'Count words and characters', t => `Characters: ${[...t].length}\nWords: ${t.trim().split(/\s+/).length}\nLines: ${t.split('\n').length}`)
text('mock', 'aLtErNaTiNg CaPs', t => [...t].map((c, i) => (i % 2 ? c.toUpperCase() : c.toLowerCase())).join(''))

const MORSE = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', ' ': '/' }
const UNMORSE = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]))
text('morse', 'Text to Morse', t => [...t.toLowerCase()].map(c => MORSE[c] || '').filter(Boolean).join(' '))
text('unmorse', 'Morse to text', t => t.split(/\s+/).map(c => UNMORSE[c] || '').join(''))

const FONTS = { bold: [0x1d400, 0x1d41a], script: [0x1d4d0, 0x1d4ea], fraktur: [0x1d56c, 0x1d586], sans: [0x1d5d4, 0x1d5ee], italic: [0x1d608, 0x1d622], mono: [0x1d670, 0x1d68a] }
text('fancy', 'Stylish fonts', t => Object.values(FONTS).map(([U, L]) => t.replace(/[A-Za-z]/g, c => String.fromCodePoint(c <= 'Z' ? U + c.charCodeAt(0) - 65 : L + c.charCodeAt(0) - 97))).join('\n'), ['font'])

tool({
  name: 'password', alias: ['pass'], desc: 'Strong password',
  run(ctx) {
    const len = Math.min(64, Math.max(8, Number(ctx.args[0]) || 16))
    const set = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*?'
    return ctx.reply(Array.from({ length: len }, () => set[randomInt(set.length)]).join(''))
  }
})
tool({ name: 'uuid', desc: 'Random UUID', run: ctx => ctx.reply(randomUUID()) })
tool({
  name: 'time', desc: 'Time in a timezone',
  run(ctx) {
    const zone = ctx.q || 'Asia/Karachi'
    try { return ctx.reply(`🕒 ${new Date().toLocaleString('en-GB', { timeZone: zone, dateStyle: 'full', timeStyle: 'medium' })}\n${zone}`) }
    catch { throw new UserError('Unknown timezone. Example: Asia/Dubai') }
  }
})
tool({
  name: 'age', desc: 'Age from date: .age 2000-05-14',
  run(ctx) {
    const d = new Date(need(ctx.q.match(/^\d{4}-\d{2}-\d{2}$/)?.[0], `Usage: ${ctx.prefix}age 2000-05-14`))
    need(!isNaN(d) && d < new Date(), 'Invalid date.')
    const days = Math.floor((Date.now() - d) / 864e5)
    return ctx.reply(`🎂 ${Math.floor(days / 365.2425)} years (${days.toLocaleString()} days)`)
  }
})
tool({
  name: 'translate', alias: ['tr'], desc: 'Translate: .tr ur hello',
  async run(ctx) {
    const hasLang = /^[a-z]{2}(-[A-Z]{2})?$/.test(ctx.args[0] || '')
    const to = hasLang ? ctx.args[0] : 'en'
    const t = need((hasLang ? ctx.args.slice(1).join(' ') : ctx.q) || ctx.quoted?.text, `Usage: ${ctx.prefix}tr ur hello`)
    const d = await getJSON(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${to}&dt=t&q=${encodeURIComponent(t.slice(0, 1500))}`)
    await ctx.reply(d[0].map(x => x[0]).join(''))
  }
})
tool({
  name: 'tts', alias: ['say'], desc: 'Text to speech: .tts ur salam',
  async run(ctx) {
    const hasLang = ctx.args.length > 1 && /^[a-z]{2}$/.test(ctx.args[0])
    const t = need((hasLang ? ctx.args.slice(1).join(' ') : ctx.q) || ctx.quoted?.text, `Usage: ${ctx.prefix}tts hello`)
    const mp3 = await getBuffer(`https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${hasLang ? ctx.args[0] : 'en'}&q=${encodeURIComponent(t.slice(0, 200))}`)
    await ctx.send({ audio: await ffmpeg(mp3, ['-c:a', 'libopus', '-ac', '1'], 'ogg'), mimetype: 'audio/ogg; codecs=opus', ptt: true })
  }
})
tool({
  name: 'tinyurl', alias: ['short'], desc: 'Shorten a link',
  async run(ctx) {
    const url = need(ctx.q.match(/^https?:\/\/\S+$/)?.[0], 'Send a link.')
    await ctx.reply((await getBuffer(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(url)}`)).toString())
  }
})
tool({
  name: 'url', alias: ['tourl', 'upload'], desc: 'Upload media and get a public link',
  async run(ctx) {
    const media = need(ctx.quoted?.media || ctx.media, 'Reply to a file.')
    const ext = media.mime.split('/')[1]?.split(';')[0].replace(/[^a-z0-9]/g, '') || 'bin'
    const form = new FormData()
    form.append('reqtype', 'fileupload')
    form.append('fileToUpload', new Blob([await media.download()]), `file.${ext}`)
    const res = await fetch('https://catbox.moe/user/api.php', { method: 'POST', body: form, signal: AbortSignal.timeout(60000) })
    if (!res.ok) throw new UserError('Upload failed.')
    await ctx.reply(`${await res.text()}\n\n⚠️ Anyone with this link can open the file.`)
  }
})
tool({
  name: 'weather', desc: 'Weather for a city',
  async run(ctx) {
    const city = need(ctx.q, `Usage: ${ctx.prefix}weather Lahore`)
    const d = await getJSON(`https://wttr.in/${encodeURIComponent(city)}?format=j1`)
    const c = d.current_condition[0]
    const a = d.nearest_area[0]
    await ctx.reply(`🌤️ *${a.areaName[0].value}, ${a.country[0].value}*\n${c.weatherDesc[0].value}\nTemp: ${c.temp_C}°C (feels ${c.FeelsLikeC}°C)\nHumidity: ${c.humidity}%\nWind: ${c.windspeedKmph} km/h`)
  }
})
tool({
  name: 'currency', alias: ['convert'], desc: '.currency 100 USD PKR',
  async run(ctx) {
    const [a, from, to] = ctx.args
    need(Number(a) > 0 && from && to, `Usage: ${ctx.prefix}currency 100 USD PKR`)
    const d = await getJSON(`https://open.er-api.com/v6/latest/${encodeURIComponent(from.toUpperCase())}`)
    const rate = need(d.rates?.[to.toUpperCase()], 'Unknown currency.')
    await ctx.reply(`💱 ${a} ${from.toUpperCase()} = ${(a * rate).toFixed(2)} ${to.toUpperCase()}`)
  }
})
tool({
  name: 'crypto', desc: 'Coin price: .crypto bitcoin',
  async run(ctx) {
    const id = (ctx.args[0] || 'bitcoin').toLowerCase()
    const d = await getJSON(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(id)}&vs_currencies=usd,pkr&include_24hr_change=true`)
    const c = need(d[id], 'Coin not found. Use the full name, e.g. ethereum.')
    await ctx.reply(`🪙 *${id}*\n$${c.usd.toLocaleString()}\nPKR ${c.pkr.toLocaleString()}\n24h: ${c.usd_24h_change?.toFixed(2)}%`)
  }
})
