import { randomInt } from 'node:crypto'
import { cmd } from '#lib/registry.js'
import { num, pick, need } from '#lib/util.js'

const lines = (name, desc, items, alias) => cmd({ name, alias, cat: 'fun', desc, run: ctx => ctx.reply(pick(items)) })
lines('shayari', 'Urdu shayari (Roman)', ['Khwab wo nahi jo neend mein aayen,\nKhwab wo hain jo neend hi udaa jaayen.', 'Raste mushkil sahi, safar jaari rakho,\nManzil khud pata degi, bas hausla rakho.', 'Dosti woh chiragh hai jo jalta rahe,\nAndheron mein bhi saath chalta rahe.', 'Waqt ki dhoop mein jo saaya ban jaye,\nWohi apna, wohi dost kehlaye.'], ['sher'])
lines('goodmorning', 'Morning message', ['🌅 Good morning! A fresh day, a fresh start.', '☀️ Subah bakhair! Allah aap ka din achha kare.', '🌼 Good morning! Hope today is kind to you.'], ['gm'])
lines('goodnight', 'Night message', ['🌙 Good night! Rest well.', '✨ Shab bakhair! Sukoon ki neend aaye.', '😴 Sleep well, tomorrow is waiting.'], ['gn'])
lines('birthdaywish', 'Birthday message', ['🎂 Happy birthday! May this year bring you joy.', '🎉 Janamdin Mubarak! Khush raho, salamat raho.'], ['hbd'])
lines('eidwish', 'Eid message', ['🌙 Eid Mubarak! May your home be full of joy.', '✨ Eid Mubarak! Taqabbal Allahu minna wa minkum.'], ['eid'])
lines('jummah', 'Jummah message', ['🕌 Jummah Mubarak! Remember me in your duas.', '🤲 Jumma Mubarak! Surah Al-Kahf parhna na bhoolein.'])
lines('pickupline', 'Pickup line', ['Are you Wi-Fi? Because I feel a connection.', 'Are you a keyboard? Because you are just my type.', 'Do you have a map? I got lost in the conversation.'], ['pickup'])
lines('motivate', 'Motivation', ['Keep going. Slow progress is still progress.', 'You have solved hard things before.', 'One focused hour changes a day.'], ['inspire'])
lines('tongue', 'Tongue twister', ['She sells seashells by the seashore.', 'Red lorry, yellow lorry.', 'Kacha papar, pakka papar.'], ['tonguetwister'])
lines('emojistory', 'Guess the story', ['🦁👑 = ?  ||The Lion King||', '🚢🧊💔 = ?  ||Titanic||', '🕷️🧑 = ?  ||Spider-Man||', '❄️👸 = ?  ||Frozen||'])

const meter = (name, desc, label) => cmd({
  name, cat: 'fun', desc,
  run(ctx) {
    const who = ctx.mentions[0] || ctx.quoted?.sender || ctx.sender
    return ctx.reply(`${label} @${num(who)}: *${randomInt(0, 101)}%*\n_Just for fun._`, { mentions: [who] })
  }
})
meter('cute', 'Cute meter', '🥰 Cuteness of')
meter('smart', 'Smart meter', '🧠 Smartness of')
meter('lucky', 'Luck meter', '🍀 Luck of')
meter('hero', 'Hero meter', '🦸 Hero level of')
meter('sleepy', 'Sleepy meter', '😴 Sleepiness of')
meter('foodie', 'Foodie meter', '🍔 Foodie level of')
meter('friendship', 'Friendship meter', '🤝 Friendship with')
cmd({ name: 'iq', cat: 'fun', desc: 'Pretend IQ', run: ctx => ctx.reply(`🧠 Pretend IQ: ${randomInt(90, 161)}\n_Just for fun._`) })
cmd({ name: 'mytrait', alias: ['charcheck'], cat: 'fun', desc: 'Random character trait', run: ctx => ctx.reply(`✨ Today you are *${pick(['generous', 'curious', 'calm', 'funny', 'brave', 'creative', 'loyal', 'patient'])}*.`) })
cmd({ name: 'say2', alias: ['echotext'], cat: 'fun', desc: 'Bot repeats your text', run: ctx => ctx.reply(need(ctx.q, 'Say what?')) })
