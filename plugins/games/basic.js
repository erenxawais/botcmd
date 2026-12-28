import { randomInt } from 'node:crypto'
import { cmd } from '#lib/registry.js'
import { onText } from '#lib/handler.js'
import { need, num, pick } from '#lib/util.js'

const games = new Map() // one game per chat
const key = ctx => `${ctx.session.number}:${ctx.chat}`
const game = def => cmd({ cat: 'games', ...def })

function start(ctx, data) {
  const k = key(ctx)
  clearTimeout(games.get(k)?.timer)
  data.timer = setTimeout(() => games.delete(k), 300000)
  data.timer.unref()
  games.set(k, data)
}
const end = ctx => { clearTimeout(games.get(key(ctx))?.timer); games.delete(key(ctx)) }

game({ name: 'guess', desc: 'Guess a number 1-100', run(ctx) { start(ctx, { type: 'guess', n: randomInt(1, 101), tries: 0 }); return ctx.reply('🔢 I picked a number from 1 to 100. Send your guess!') } })
game({
  name: 'mathquiz', desc: 'Quick maths',
  run(ctx) {
    const a = randomInt(2, 50), b = randomInt(2, 20), op = pick(['+', '-', '*'])
    start(ctx, { type: 'answer', answer: String(op === '+' ? a + b : op === '-' ? a - b : a * b) })
    return ctx.reply(`🧮 ${a} ${op} ${b} = ?`)
  }
})
game({
  name: 'scramble', desc: 'Unscramble the word',
  run(ctx) {
    const word = pick(['pakistan', 'mountain', 'keyboard', 'sticker', 'whatsapp', 'computer', 'biryani', 'cricket', 'journey', 'library'])
    let s = word
    while (s === word) { const a = [...word]; for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]] } s = a.join('') }
    start(ctx, { type: 'answer', answer: word })
    return ctx.reply(`🔤 Unscramble: *${s}*`)
  }
})
game({
  name: 'hangman', desc: 'Guess the word letter by letter',
  run(ctx) {
    const word = pick(['elephant', 'network', 'mango', 'diamond', 'rocket', 'language', 'monsoon', 'falcon'])
    start(ctx, { type: 'hangman', word, got: new Set(), lives: 6 })
    return ctx.reply(`🪢 ${'_ '.repeat(word.length)}\nSend one letter. Lives: 6`)
  }
})

const WINS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
const draw = b => [0, 3, 6].map(i => b.slice(i, i + 3).map((v, j) => v || `${i + j + 1}️⃣`).join('')).join('\n')
game({
  name: 'tictactoe', alias: ['ttt'], desc: 'Play against the bot',
  run(ctx) {
    const board = Array(9).fill(null)
    start(ctx, { type: 'ttt', board, player: ctx.sender })
    return ctx.reply(`${draw(board)}\nYou are ❌. Send 1-9.`)
  }
})
game({ name: 'endgame', desc: 'Stop the current game', run(ctx) { end(ctx); return ctx.react('✅') } })

onText(async ctx => {
  const g = games.get(key(ctx))
  if (!g) return false
  const t = ctx.text.trim().toLowerCase()
  if (g.type === 'guess') {
    if (!/^\d{1,3}$/.test(t)) return false
    g.tries++
    if (Number(t) === g.n) { end(ctx); await ctx.reply(`🎉 Correct! ${g.n} in ${g.tries} tries.`) }
    else await ctx.reply(Number(t) < g.n ? '⬆️ Higher' : '⬇️ Lower')
    return true
  }
  if (g.type === 'answer') {
    if (t !== g.answer) return false
    end(ctx)
    await ctx.reply(`🎉 @${num(ctx.sender)} got it!`, { mentions: [ctx.sender] })
    return true
  }
  if (g.type === 'hangman') {
    if (!/^[a-z]$/.test(t) || g.got.has(t)) return false
    g.got.add(t)
    if (!g.word.includes(t)) g.lives--
    const shown = [...g.word].map(c => (g.got.has(c) ? c : '_')).join(' ')
    if (!shown.includes('_')) { end(ctx); await ctx.reply(`🎉 You got it: *${g.word}*`) }
    else if (g.lives <= 0) { end(ctx); await ctx.reply(`💀 Out of lives. The word was *${g.word}*`) }
    else await ctx.reply(`${shown}\nLives: ${g.lives}`)
    return true
  }
  if (g.type === 'ttt') {
    const i = Number(t) - 1
    if (ctx.sender !== g.player || !/^[1-9]$/.test(t) || g.board[i]) return false
    const b = g.board
    b[i] = '❌'
    const winner = () => WINS.find(w => b[w[0]] && w.every(x => b[x] === b[w[0]]))
    const finishing = mark => { for (const w of WINS) { if (w.filter(x => b[x] === mark).length === 2) { const free = w.find(x => !b[x]); if (free !== undefined) return free } } }
    if (!winner() && b.some(v => !v)) {
      const free = b.map((v, n) => (v ? null : n)).filter(n => n !== null)
      b[finishing('⭕') ?? finishing('❌') ?? (b[4] ? pick(free) : 4)] = '⭕'
    }
    const w = winner()
    const over = w || b.every(Boolean)
    if (over) end(ctx)
    await ctx.reply(`${draw(b)}${w ? (b[w[0]] === '❌' ? '\n🎉 You win!' : '\n🤖 Bot wins!') : over ? '\n🤝 Draw' : ''}`)
    return true
  }
  return false
})
