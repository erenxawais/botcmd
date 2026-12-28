import { randomInt } from 'node:crypto'
import { cmd } from '#lib/registry.js'
import { getJSON, need, pick } from '#lib/util.js'

const game = def => cmd({ cat: 'games', ...def })
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]] } return a }
const decode = s => decodeURIComponent(s)

// quiz: reveal the answer after 30 seconds
const quiz = async (ctx, question, answer) => {
  await ctx.reply(`${question}\n\n_Answer in 30 seconds_`)
  setTimeout(() => ctx.reply(`✅ Answer: *${answer}*`).catch(() => {}), 30000).unref()
}
game({
  name: 'trivia', desc: 'General knowledge question',
  async run(ctx) {
    const { results } = await getJSON('https://opentdb.com/api.php?amount=1&type=multiple&encode=url3986')
    const q = need(results?.[0], 'Try again in a few seconds.')
    const options = shuffle([q.correct_answer, ...q.incorrect_answers].map(decode))
    await quiz(ctx, `❓ ${decode(q.question)}\n\n${options.map((o, i) => `${'ABCD'[i]}. ${o}`).join('\n')}`, decode(q.correct_answer))
  }
})
const CAPITALS = [['Pakistan', 'Islamabad'], ['Japan', 'Tokyo'], ['Turkey', 'Ankara'], ['Egypt', 'Cairo'], ['Canada', 'Ottawa'], ['Australia', 'Canberra'], ['Brazil', 'Brasília'], ['Malaysia', 'Kuala Lumpur'], ['Qatar', 'Doha'], ['Kenya', 'Nairobi']]
game({ name: 'capital', desc: 'Capital city quiz', run: ctx => { const [c, a] = pick(CAPITALS); return quiz(ctx, `🌍 Capital of *${c}*?`, a) } })
const FLAGS = [['🇵🇰', 'Pakistan'], ['🇯🇵', 'Japan'], ['🇹🇷', 'Turkey'], ['🇸🇦', 'Saudi Arabia'], ['🇧🇷', 'Brazil'], ['🇨🇦', 'Canada'], ['🇩🇪', 'Germany'], ['🇳🇬', 'Nigeria']]
game({ name: 'flag', desc: 'Guess the flag', run: ctx => { const [f, a] = pick(FLAGS); return quiz(ctx, `${f} Which country?`, a) } })
game({ name: 'slot', desc: 'Slot machine', run: ctx => { const r = [0, 0, 0].map(() => pick(['🍒', '🍋', '🍉', '⭐', '💎'])); const n = new Set(r).size; return ctx.reply(`🎰 ${r.join(' | ')}\n${n === 1 ? 'JACKPOT!' : n === 2 ? 'Two match!' : 'No match.'}`) } })
game({
  name: 'blackjack', alias: ['21'], desc: 'One-round blackjack',
  run(ctx) {
    const hand = () => { const h = []; let sum = 0; while (sum < 17) { const c = Math.min(10, randomInt(1, 14)); h.push(c); sum += c } return [h, sum] }
    const [a, x] = hand(), [b, y] = hand()
    const you = x > 21 ? 0 : x, bot = y > 21 ? 0 : y
    return ctx.reply(`🃏 You: ${a.join(' ')} = ${x}\nBot: ${b.join(' ')} = ${y}\n${you === bot ? 'Draw' : you > bot ? '🎉 You win' : 'Bot wins'}`)
  }
})
game({ name: 'highlow', desc: '.highlow high or low (1-100)', run: ctx => { const g = ctx.args[0]?.toLowerCase(); need(g === 'high' || g === 'low', 'Usage: .highlow high'); const n = randomInt(1, 101); return ctx.reply(`Number: ${n}\n${(n > 50) === (g === 'high') ? '🎉 You win' : '😅 You lose'}`) } })
