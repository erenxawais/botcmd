import { cmd } from '#lib/registry.js'
import { getJSON, getBuffer, need, num, ffmpeg } from '#lib/util.js'

const anime = def => cmd({ cat: 'anime', ...def })

for (const type of ['waifu', 'neko', 'kitsune', 'husbando']) {
  anime({
    name: type, desc: `Random ${type} art (SFW)`,
    async run(ctx) {
      const d = await getJSON(`https://nekos.best/api/v2/${type}`)
      await ctx.send({ image: await getBuffer(d.results[0].url), caption: d.results[0].artist_name ? `Art: ${d.results[0].artist_name}` : '' })
    }
  })
}
for (const [type, verb] of [['hug', 'hugs'], ['pat', 'pats'], ['slap', 'slaps'], ['wave', 'waves at'], ['highfive', 'high-fives'], ['poke', 'pokes'], ['dance', 'dances with'], ['cry', 'cries with'], ['smile', 'smiles at']]) {
  anime({
    name: type, desc: `${type} reaction`,
    async run(ctx) {
      const who = ctx.mentions[0] || ctx.quoted?.sender
      const d = await getJSON(`https://nekos.best/api/v2/${type}`)
      const video = await ffmpeg(await getBuffer(d.results[0].url), ['-movflags', '+faststart', '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264'], 'mp4')
      await ctx.send({ video, gifPlayback: true, caption: `@${num(ctx.sender)} ${verb} ${who ? '@' + num(who) : 'everyone'}`, mentions: [ctx.sender, who].filter(Boolean) })
    }
  })
}
for (const [name, path] of [['animeinfo', 'anime'], ['manga', 'manga'], ['character', 'characters']]) {
  anime({
    name, desc: `Search ${path}`,
    async run(ctx) {
      need(ctx.q, `Usage: ${ctx.prefix}${name} naruto`)
      const d = (await getJSON(`https://api.jikan.moe/v4/${path}?limit=1&sfw=true&q=${encodeURIComponent(ctx.q)}`)).data?.[0]
      need(d, 'Nothing found.')
      await ctx.send({ image: await getBuffer(d.images.jpg.image_url), caption: `*${d.title || d.name}*\n${d.score ? `Score: ${d.score}\n` : ''}\n${(d.synopsis || d.about || '').slice(0, 800)}\n\n${d.url}` })
    }
  })
}
