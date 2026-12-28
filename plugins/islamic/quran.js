import { cmd } from '#lib/registry.js'
import { getJSON, getBuffer, need } from '#lib/util.js'

const isl = def => cmd({ cat: 'islamic', ...def })
const ref = (ctx, fallback) => need((ctx.args[0] || fallback).match(/^\d{1,3}(:\d{1,3})?$/)?.[0], `Usage: ${ctx.prefix}${ctx.command} 2:255`)

isl({
  name: 'ayah', alias: ['quran'], desc: 'Quran verse with Urdu and English: .ayah 2:255',
  async run(ctx) {
    const r = ref(ctx, String(1 + Math.floor(Math.random() * 6236)))
    const { data } = await getJSON(`https://api.alquran.cloud/v1/ayah/${r}/editions/quran-uthmani,ur.jalandhry,en.sahih`)
    const [ar, ur, en] = data
    await ctx.reply(`📖 *${ar.surah.englishName}* ${ar.surah.number}:${ar.numberInSurah}\n\n${ar.text}\n\n${ur.text}\n\n${en.text}`)
  }
})
isl({
  name: 'recite', desc: 'Verse audio: .recite 2:255',
  async run(ctx) {
    const { data } = await getJSON(`https://api.alquran.cloud/v1/ayah/${ref(ctx, '1:1')}/ar.alafasy`)
    await ctx.send({ audio: await getBuffer(data.audio), mimetype: 'audio/mpeg' })
  }
})
isl({
  name: 'prayer', alias: ['namaz'], desc: 'Prayer times: .prayer Lahore, Pakistan',
  async run(ctx) {
    const [city, country = 'Pakistan'] = need(ctx.q, `Usage: ${ctx.prefix}prayer Lahore, Pakistan`).split(',').map(x => x.trim())
    const { data } = await getJSON(`https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}&method=1`)
    const t = data.timings
    await ctx.reply(`🕌 *${city}* — ${data.date.readable}\n${data.date.hijri.date} AH\n\nFajr: ${t.Fajr}\nSunrise: ${t.Sunrise}\nDhuhr: ${t.Dhuhr}\nAsr: ${t.Asr}\nMaghrib: ${t.Maghrib}\nIsha: ${t.Isha}`)
  }
})
isl({
  name: 'surah', desc: 'Surah information: .surah 36',
  async run(ctx) {
    const n = need(Number(ctx.args[0]) >= 1 && Number(ctx.args[0]) <= 114 && Number(ctx.args[0]), 'Usage: .surah 1-114')
    const { data } = await getJSON(`https://api.alquran.cloud/v1/surah/${n}`)
    await ctx.reply(`📖 *${data.englishName}* (${data.name})\n${data.englishNameTranslation}\nAyahs: ${data.numberOfAyahs}\nRevealed: ${data.revelationType}`)
  }
})
isl({
  name: 'qibla', desc: 'Qibla direction: share latitude longitude',
  async run(ctx) {
    const [lat, lon] = ctx.args.map(Number)
    need(Number.isFinite(lat) && Number.isFinite(lon), `Usage: ${ctx.prefix}qibla 31.52 74.35`)
    const { data } = await getJSON(`https://api.aladhan.com/v1/qibla/${lat}/${lon}`)
    await ctx.reply(`🧭 Qibla: ${data.direction.toFixed(1)}° from true north`)
  }
})
