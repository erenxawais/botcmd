import { randomInt } from 'node:crypto'
import { cmd } from '#lib/registry.js'
import { getJSON, getBuffer, need, num, pick } from '#lib/util.js'

const fun = def => cmd({ cat: 'fun', ...def })
const list = (name, desc, items, alias) => fun({ name, alias, desc, run: ctx => ctx.reply(pick(items)) })

list('truth', 'Truth question', ['What is a fear you have never told anyone?', 'What was your most embarrassing moment?', 'Who here do you trust the most?', 'What is one habit you want to quit?', 'What did you last search online?', 'What is the biggest lie you told as a kid?'])
list('dare', 'Dare challenge', ['Send a voice note singing any song.', 'Talk in rhymes for the next 3 messages.', 'Send the 5th photo you find in your gallery of food or scenery.', 'Text a friend "I believe in you".', 'Change your About to "I lost a dare" for one hour.'])
list('quote', 'Motivational quote', ['Small steps every day add up.', 'Done is better than perfect.', 'Discipline beats motivation.', 'Start where you are. Use what you have.', 'A river cuts rock by persistence, not force.', 'Learn something today that your yesterday self did not know.'])
list('fact', 'Random fact', ['Honey can stay edible for centuries.', 'Octopuses have three hearts.', 'A day on Venus is longer than its year.', 'Bananas are berries, strawberries are not.', 'Sharks existed before trees.', 'Wombat droppings are cube shaped.'])
list('riddle', 'Riddle', ['What has keys but no locks? ||A keyboard||', 'What gets wetter as it dries? ||A towel||', 'What has a neck but no head? ||A bottle||', 'The more you take, the more you leave behind. ||Footsteps||'])
list('wyr', 'Would you rather', ['Would you rather fly or be invisible?', 'Would you rather never use social media or never watch films again?', 'Would you rather visit the past or the future?', 'Would you rather be rich and busy or modest and free?'])
list('compliment', 'Nice words', ['You make people feel welcome.', 'Your effort shows.', 'You have great taste.', 'The group is better with you in it.'])
list('roast', 'Gentle roast', ['You are the reason "seen" was invented.', 'Your battery has more drama than your life.', 'You type "on my way" from bed.', 'Your WiFi has more commitment than you.'])

fun({ name: '8ball', desc: 'Magic 8-ball', run: ctx => { need(ctx.q, 'Ask a question.'); return ctx.reply(`🎱 ${pick(['Yes.', 'No.', 'Definitely.', 'Not likely.', 'Ask again later.', 'Signs point to yes.'])}`) } })
fun({ name: 'dice', alias: ['roll'], desc: 'Roll a die', run: ctx => ctx.reply(`🎲 ${randomInt(1, 7)}`) })
fun({ name: 'coin', alias: ['toss'], desc: 'Toss a coin', run: ctx => ctx.reply(randomInt(2) ? '🪙 Heads' : '🪙 Tails') })
fun({ name: 'random', desc: 'Random number: .random 1 100', run: ctx => { const [a = 1, b = 100] = ctx.args.map(Number); need(Number.isSafeInteger(a) && Number.isSafeInteger(b) && b > a && b - a < 1e12, 'Usage: .random 1 100'); return ctx.reply(String(randomInt(a, b + 1))) } })
fun({ name: 'choose', desc: 'Pick one: .choose tea | coffee', run: ctx => { const o = ctx.q.split('|').map(x => x.trim()).filter(Boolean); need(o.length > 1, 'Usage: .choose tea | coffee'); return ctx.reply(`👉 ${pick(o)}`) } })
fun({ name: 'rate', desc: 'Rate anything', run: ctx => ctx.reply(`⭐ ${need(ctx.q, 'Rate what?')}: ${randomInt(1, 11)}/10`) })
fun({
  name: 'ship', alias: ['love'], desc: 'Match percentage',
  run(ctx) {
    const [a, b = ctx.sender] = ctx.mentions.length ? ctx.mentions : [ctx.quoted?.sender]
    need(a, 'Tag one or two people.')
    return ctx.reply(`💞 @${num(a)} + @${num(b)} = ${randomInt(0, 101)}%`, { mentions: [a, b] })
  }
})
fun({ name: 'rps', desc: 'Rock paper scissors', run(ctx) { const all = ['rock', 'paper', 'scissors']; const me = all.indexOf(ctx.args[0]?.toLowerCase()); need(me >= 0, 'Usage: .rps rock'); const bot = randomInt(3); return ctx.reply(`You: ${all[me]}\nBot: ${all[bot]}\n${me === bot ? '🤝 Draw' : (me - bot + 3) % 3 === 1 ? '🎉 You win' : '😎 Bot wins'}`) } })
fun({ name: 'joke', desc: 'Random joke', async run(ctx) { const j = await getJSON('https://official-joke-api.appspot.com/random_joke'); await ctx.reply(`${j.setup}\n\n${j.punchline} 😄`) } })
fun({ name: 'catfact', desc: 'Cat fact', async run(ctx) { await ctx.reply(`🐱 ${(await getJSON('https://catfact.ninja/fact')).fact}`) } })
fun({ name: 'dog', desc: 'Random dog photo', async run(ctx) { const d = await getJSON('https://dog.ceo/api/breeds/image/random'); await ctx.send({ image: await getBuffer(d.message) }) } })
fun({ name: 'cat', desc: 'Random cat photo', async run(ctx) { const [d] = await getJSON('https://api.thecatapi.com/v1/images/search'); await ctx.send({ image: await getBuffer(d.url) }) } })
fun({ name: 'meme', desc: 'Random meme', async run(ctx) { const d = await getJSON('https://meme-api.com/gimme/wholesomememes'); need(!d.nsfw && !d.spoiler, 'Try again.'); await ctx.send({ image: await getBuffer(d.url), caption: d.title }) } })
fun({ name: 'advice', desc: 'Random advice', async run(ctx) { await ctx.reply(`💡 ${(await getJSON('https://api.adviceslip.com/advice')).slip.advice}`) } })
