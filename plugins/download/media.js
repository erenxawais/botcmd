import fs from 'node:fs/promises'
import path from 'node:path'
import config from '#config'
import { cmd } from '#lib/registry.js'
import { getJSON, getBuffer, need, run, withTmp, UserError } from '#lib/util.js'

let running = 0
async function ytdlp(args, opts) {
  const base = ['--no-playlist', '--no-warnings', '--js-runtimes', 'node']
  if (config.ytCookies) base.push('--cookies', config.ytCookies)
  return run('yt-dlp', [...base, ...args], { timeout: 240000, ...opts })
}

async function download(target, audio) {
  if (running >= 2) throw new UserError('The server is busy downloading. Try again in a minute.')
  running++
  try {
    return await withTmp(async dir => {
      const format = audio
        ? ['-x', '--audio-format', 'mp3', '--audio-quality', '5']
        : ['-f', 'bv*[height<=480][ext=mp4]+ba[ext=m4a]/b[height<=480][ext=mp4]/b[height<=720]/b', '--merge-output-format', 'mp4']
      await ytdlp([...format, '--max-filesize', '60M', '--match-filter', 'duration<?1200 & !is_live', '-o', path.join(dir, 'file.%(ext)s'), '--write-info-json', '--', target])
      const files = await fs.readdir(dir)
      const media = files.find(f => /^file\.(mp3|mp4|webm|mkv|jpg|jpeg|png)$/.test(f))
      if (!media) throw new UserError('Nothing downloaded. The limit is 20 minutes and 60 MB.')
      const info = JSON.parse(await fs.readFile(path.join(dir, 'file.info.json'), 'utf8').catch(() => '{}'))
      return { buffer: await fs.readFile(path.join(dir, media)), ext: media.split('.').pop(), title: String(info.title || 'file').slice(0, 100) }
    })
  } finally {
    running--
  }
}

// Only known sites, so strangers cannot make the server fetch arbitrary addresses
function link(ctx, hosts) {
  const raw = (ctx.q || ctx.quoted?.text || '').match(/https?:\/\/\S+/)?.[0]
  need(raw, `Usage: ${ctx.prefix}${ctx.command} <link>`)
  const u = new URL(raw)
  if (u.username || u.port || !hosts.some(h => u.hostname === h || u.hostname.endsWith('.' + h))) throw new UserError(`Send a ${hosts[0]} link.`)
  return u.href
}

async function sendMedia(ctx, file, asDocument) {
  if (file.ext === 'mp3') {
    return ctx.send(asDocument
      ? { document: file.buffer, mimetype: 'audio/mpeg', fileName: `${file.title.replace(/[\\/]/g, ' ')}.mp3` }
      : { audio: file.buffer, mimetype: 'audio/mpeg' })
  }
  if (/jpe?g|png/.test(file.ext)) return ctx.send({ image: file.buffer, caption: file.title })
  return ctx.send({ video: file.buffer, mimetype: 'video/mp4', caption: `${file.title}\n\n_${config.botName}_` })
}

const YT = ['youtube.com', 'youtu.be']
const dl = def => cmd({ cat: 'download', ...def })

for (const [name, alias, audio, doc, desc] of [
  ['play', ['song'], true, false, 'Search and send a song'],
  ['songdoc', [], true, true, 'Song as a file'],
  ['video', [], false, false, 'Search and send a video']
]) {
  dl({
    name, alias: alias.length ? alias : undefined, desc,
    async run(ctx) {
      need(ctx.q, `Usage: ${ctx.prefix}${name} <name>`)
      await ctx.react('⏳')
      await sendMedia(ctx, await download(`ytsearch1:${ctx.q}`, audio), doc)
      await ctx.react('✅')
    }
  })
}

for (const [name, alias, hosts, audio, desc] of [
  ['ytmp3', [], YT, true, 'YouTube audio from link'],
  ['ytmp4', [], YT, false, 'YouTube video from link'],
  ['tiktok', ['tt'], ['tiktok.com'], false, 'TikTok video'],
  ['tiktokmp3', ['ttmp3'], ['tiktok.com'], true, 'TikTok audio'],
  ['instagram', ['ig', 'reel'], ['instagram.com'], false, 'Instagram reel/video'],
  ['facebook', ['fb'], ['facebook.com', 'fb.watch'], false, 'Facebook video'],
  ['twitter', ['x'], ['x.com', 'twitter.com'], false, 'X / Twitter video'],
  ['pinterest', ['pin'], ['pinterest.com', 'pin.it'], false, 'Pinterest video'],
  ['soundcloud', ['sc'], ['soundcloud.com'], true, 'SoundCloud audio'],
  ['snapchat', [], ['snapchat.com'], false, 'Snapchat spotlight']
]) {
  dl({
    name, alias: alias.length ? alias : undefined, desc,
    async run(ctx) {
      const url = link(ctx, hosts)
      await ctx.react('⏳')
      await sendMedia(ctx, await download(url, audio))
      await ctx.react('✅')
    }
  })
}

dl({
  name: 'yts', alias: ['ytsearch'], desc: 'Search YouTube',
  async run(ctx) {
    need(ctx.q, `Usage: ${ctx.prefix}yts <words>`)
    const out = await ytdlp(['--flat-playlist', '--print', '%(title)s\n%(duration_string)s | https://youtu.be/%(id)s\n', '--', `ytsearch7:${ctx.q}`])
    await ctx.reply(out.trim() || 'No results.')
  }
})
dl({
  name: 'gitclone', alias: ['repo'], desc: 'Download a GitHub repo as zip',
  async run(ctx) {
    const [, user, repo] = need(ctx.q.match(/github\.com\/([\w.-]+)\/([\w.-]+)/), `Usage: ${ctx.prefix}gitclone <github link>`)
    const name = repo.replace(/\.git$/, '')
    const info = await getJSON(`https://api.github.com/repos/${user}/${name}`)
    if (info.size > 45000) throw new UserError('Repository is too large.')
    const zip = await getBuffer(`https://api.github.com/repos/${user}/${name}/zipball`)
    await ctx.send({ document: zip, mimetype: 'application/zip', fileName: `${name}.zip` })
  }
})
