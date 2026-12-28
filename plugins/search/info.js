// Public web APIs
import { cmd } from '#lib/registry.js'
import { getJSON, getBuffer, need, pick, UserError } from '#lib/util.js'

const info = def => cmd({ cat: 'search', ...def })
const enc = (ctx, example) => encodeURIComponent(need(ctx.q, `Usage: ${ctx.prefix}${ctx.command} ${example}`))

async function place(ctx) {
  const d = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${enc(ctx, 'Lahore')}`)
  return need(d.results?.[0], 'City not found.')
}
info({
  name: 'forecast', desc: '5 day forecast',
  async run(ctx) {
    const p = await place(ctx)
    const { daily: d } = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=5&timezone=auto`)
    await ctx.reply(`🌦️ *${p.name}*\n` + d.time.map((t, i) => `${t}: ${d.temperature_2m_min[i]}–${d.temperature_2m_max[i]}°C, rain ${d.precipitation_probability_max[i]}%`).join('\n'))
  }
})
info({
  name: 'airquality', alias: ['aqi'], desc: 'Air quality of a city',
  async run(ctx) {
    const p = await place(ctx)
    const { current: c } = await getJSON(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${p.latitude}&longitude=${p.longitude}&current=us_aqi,pm2_5,pm10`)
    await ctx.reply(`🌫️ *${p.name}*\nUS AQI: ${c.us_aqi}\nPM2.5: ${c.pm2_5}\nPM10: ${c.pm10}`)
  }
})
info({
  name: 'sunrise', alias: ['sunset'], desc: 'Sunrise and sunset',
  async run(ctx) {
    const p = await place(ctx)
    const { daily: d } = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&daily=sunrise,sunset&forecast_days=1&timezone=auto`)
    await ctx.reply(`🌅 *${p.name}*\nSunrise: ${d.sunrise[0].slice(11)}\nSunset: ${d.sunset[0].slice(11)}`)
  }
})
info({
  name: 'news', alias: ['headlines'], desc: 'Latest headlines: .news cricket',
  async run(ctx) {
    const q = ctx.q ? `search?q=${encodeURIComponent(ctx.q)}&` : '?'
    const xml = (await getBuffer(`https://news.google.com/rss/${q}hl=en-PK&gl=PK&ceid=PK:en`)).toString()
    const items = [...xml.matchAll(/<item><title>([\s\S]*?)<\/title>/g)].slice(0, 8)
    need(items.length, 'No news found.')
    await ctx.reply('📰 *Headlines*\n\n' + items.map(m => `▸ ${m[1].replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"')}`).join('\n\n'))
  }
})
info({
  name: 'holidays', desc: 'Public holidays: .holidays PK',
  async run(ctx) {
    const code = (ctx.args[0] || 'PK').toUpperCase()
    need(/^[A-Z]{2}$/.test(code), 'Use a 2 letter country code.')
    const d = await getJSON(`https://date.nager.at/api/v3/NextPublicHolidays/${code}`)
    await ctx.reply(d.slice(0, 8).map(h => `▸ ${h.date} ${h.name}`).join('\n') || 'No data.')
  }
})
info({
  name: 'recipe', desc: 'Find a recipe',
  async run(ctx) {
    const d = await getJSON(`https://www.themealdb.com/api/json/v1/1/search.php?s=${enc(ctx, 'biryani')}`)
    const m = need(d.meals?.[0], 'Recipe not found.')
    const ing = Array.from({ length: 20 }, (_, i) => m[`strIngredient${i + 1}`] && `▸ ${m[`strMeasure${i + 1}`]} ${m[`strIngredient${i + 1}`]}`).filter(Boolean)
    await ctx.send({ image: await getBuffer(m.strMealThumb), caption: `🍲 *${m.strMeal}*\n\n${ing.join('\n')}\n\n${m.strInstructions.slice(0, 1500)}` })
  }
})
info({
  name: 'cocktail', alias: ['drink'], desc: 'Non-alcoholic drink idea',
  async run(ctx) {
    const list = await getJSON('https://www.thecocktaildb.com/api/json/v1/1/filter.php?a=Non_Alcoholic')
    const { drinks } = await getJSON(`https://www.thecocktaildb.com/api/json/v1/1/lookup.php?i=${pick(list.drinks).idDrink}`)
    const d = drinks[0]
    await ctx.send({ image: await getBuffer(d.strDrinkThumb), caption: `🥤 *${d.strDrink}*\n\n${d.strInstructions}` })
  }
})
info({
  name: 'pokemon', alias: ['pokedex'], desc: 'Pokémon details',
  async run(ctx) {
    const d = await getJSON(`https://pokeapi.co/api/v2/pokemon/${enc(ctx, 'pikachu').toLowerCase()}`)
    await ctx.send({ image: await getBuffer(d.sprites.other['official-artwork'].front_default), caption: `*${d.name}* #${d.id}\nType: ${d.types.map(t => t.type.name).join(', ')}\nHeight: ${d.height / 10} m\nWeight: ${d.weight / 10} kg` })
  }
})
info({
  name: 'nasa', alias: ['apod'], desc: 'NASA picture of the day',
  async run(ctx) {
    const d = await getJSON(`https://api.nasa.gov/planetary/apod?api_key=${process.env.NASA_API_KEY || 'DEMO_KEY'}`)
    if (d.media_type !== 'image') return ctx.reply(`${d.title}\n${d.url}`)
    await ctx.send({ image: await getBuffer(d.url), caption: `🚀 *${d.title}*\n\n${d.explanation}` })
  }
})
info({ name: 'poetry', alias: ['classicpoem'], desc: 'Classic poem by title', async run(ctx) { const d = await getJSON(`https://poetrydb.org/title/${enc(ctx, 'Ozymandias')}`); need(Array.isArray(d), 'Not found.'); await ctx.reply(`*${d[0].title}*\n_${d[0].author}_\n\n${d[0].lines.slice(0, 40).join('\n')}`) } })
info({ name: 'bible', desc: 'Bible verse (WEB): .bible john 3:16', async run(ctx) { const d = await getJSON(`https://bible-api.com/${enc(ctx, 'john 3:16')}`); await ctx.reply(`📖 *${d.reference}*\n${d.text.slice(0, 3000)}`) } })
info({
  name: 'hadith', desc: 'Hadith from Bukhari by number',
  async run(ctx) {
    const n = need(ctx.args[0]?.match(/^\d{1,4}$/)?.[0], 'Usage: .hadith 1')
    const d = await getJSON(`https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/eng-bukhari/${n}.json`)
    await ctx.reply(`📿 *Sahih al-Bukhari ${n}*\n\n${need(d.hadiths?.[0]?.text, 'Not found.')}`)
  }
})
info({ name: 'allahnames', alias: ['asmaulhusna'], desc: 'The 99 names', async run(ctx) { const n = Number(ctx.args[0]) || 0; need(n >= 0 && n <= 99, 'Choose 1-99.'); const { data } = await getJSON(`https://api.aladhan.com/v1/asmaAlHusna${n ? `/${n}` : ''}`); await ctx.reply(data.map(x => `${x.number}. ${x.name} — ${x.transliteration}: ${x.en.meaning}`).join('\n')) } })
info({ name: 'hijri', desc: "Today's Islamic date", async run(ctx) { const t = new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi' }).replaceAll('/', '-'); const { data } = await getJSON(`https://api.aladhan.com/v1/gToH/${t}`); const h = data.hijri; await ctx.reply(`🌙 ${h.day} ${h.month.en} ${h.year} AH`) } })

for (const [name, desc, url, take] of [
  ['uselessfact', 'Odd fact', 'https://uselessfacts.jsph.pl/api/v2/facts/random?language=en', d => d.text],
  ['dadjoke', 'Dad joke', 'https://icanhazdadjoke.com/', d => d.joke],
  ['chucknorris', 'Chuck Norris joke', 'https://api.chucknorris.io/jokes/random?category=dev', d => d.value],
  ['kanye', 'Kanye quote', 'https://api.kanye.rest/', d => d.quote],
  ['activity', 'Something to do', 'https://bored-api.appbrewery.com/random', d => d.activity],
  ['animequote', 'Anime quote', 'https://api.animechan.io/v1/quotes/random', d => `${d.data.content}\n— ${d.data.character.name}`]
]) {
  cmd({ name, cat: 'fun', desc, async run(ctx) { await ctx.reply(take(await getJSON(url, { headers: { accept: 'application/json' } }))) } })
}
cmd({
  name: 'onthisday', alias: ['history'], cat: 'search', desc: 'Events on this day',
  async run(ctx) {
    const d = new Date()
    const data = await getJSON(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/selected/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`)
    await ctx.reply('🗓️ *On this day*\n\n' + data.selected.slice(0, 6).map(e => `▸ ${e.year}: ${e.text}`).join('\n\n'))
  }
})
info({
  name: 'screenshot', alias: ['ss', 'ssweb'], desc: 'Screenshot of a website (thum.io)',
  async run(ctx) {
    const url = new URL(need(ctx.q.match(/^https?:\/\/\S+$/)?.[0], 'Send a link.'))
    if (url.username || !url.hostname.includes('.')) throw new UserError('Send a public website link.')
    await ctx.send({ image: await getBuffer(`https://image.thum.io/get/width/1200/crop/900/noanimate/${url.href}`), caption: url.href })
  }
})
