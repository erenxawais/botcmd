import { cmd } from '#lib/registry.js'
import { getJSON, getBuffer, need } from '#lib/util.js'

const search = def => cmd({ cat: 'search', ...def })
const q = ctx => encodeURIComponent(need(ctx.q, `Usage: ${ctx.prefix}${ctx.command} <name>`))

search({
  name: 'wiki', alias: ['wikipedia'], desc: 'Wikipedia summary',
  async run(ctx) {
    const found = await getJSON(`https://en.wikipedia.org/w/api.php?action=opensearch&limit=1&format=json&search=${q(ctx)}`)
    const title = need(found[1]?.[0], 'Nothing found.')
    const d = await getJSON(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`)
    await ctx.reply(`📚 *${d.title}*\n\n${d.extract}\n\n${d.content_urls?.desktop?.page || ''}`)
  }
})
search({
  name: 'define', alias: ['dict'], desc: 'English dictionary',
  async run(ctx) {
    const [d] = await getJSON(`https://api.dictionaryapi.dev/api/v2/entries/en/${q(ctx)}`)
    await ctx.reply(`📖 *${d.word}* ${d.phonetic || ''}\n\n` + d.meanings.slice(0, 3).map(m => `_${m.partOfSpeech}_: ${m.definitions[0].definition}`).join('\n'))
  }
})
search({
  name: 'github', alias: ['gh'], desc: 'GitHub profile',
  async run(ctx) {
    const d = await getJSON(`https://api.github.com/users/${q(ctx)}`)
    await ctx.send({ image: await getBuffer(d.avatar_url), caption: `*${d.name || d.login}*\n${d.bio || ''}\nRepos: ${d.public_repos} | Followers: ${d.followers}\n${d.html_url}` })
  }
})
search({
  name: 'npm', desc: 'npm package info',
  async run(ctx) {
    const d = await getJSON(`https://registry.npmjs.org/${q(ctx)}/latest`)
    await ctx.reply(`📦 *${d.name}* ${d.version}\n${d.description || ''}\nnpm i ${d.name}`)
  }
})
search({
  name: 'country', desc: 'Country facts (Wikipedia)',
  async run(ctx) {
    const d = await getJSON(`https://en.wikipedia.org/api/rest_v1/page/summary/${q(ctx)}`)
    await ctx.reply(`🌍 *${d.title}*\n\n${d.extract}`)
  }
})
search({
  name: 'lyrics', desc: 'Find a song and link to lyrics info',
  async run(ctx) {
    const list = await getJSON(`https://lrclib.net/api/search?q=${q(ctx)}`)
    need(list.length, 'Song not found.')
    await ctx.reply('🎵 *Matches*\n' + list.slice(0, 5).map(s => `▸ ${s.trackName} — ${s.artistName}\n  https://genius.com/search?q=${encodeURIComponent(`${s.trackName} ${s.artistName}`)}`).join('\n'))
  }
})
search({
  name: 'movie', alias: ['series'], desc: 'TV show info',
  async run(ctx) {
    const d = await getJSON(`https://api.tvmaze.com/singlesearch/shows?q=${q(ctx)}`)
    await ctx.reply(`🎬 *${d.name}* (${d.premiered?.slice(0, 4) || '?'})\nRating: ${d.rating?.average || '-'}\nGenres: ${d.genres?.join(', ')}\n\n${(d.summary || '').replace(/<[^>]+>/g, '')}`)
  }
})
search({
  name: 'book', desc: 'Find a book',
  async run(ctx) {
    const d = await getJSON(`https://openlibrary.org/search.json?limit=5&q=${q(ctx)}`)
    await ctx.reply(d.docs.map(b => `📘 *${b.title}* — ${b.author_name?.[0] || '?'} (${b.first_publish_year || '?'})`).join('\n') || 'Nothing found.')
  }
})
