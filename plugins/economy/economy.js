// Play-money game. No real value.
import { randomInt } from 'node:crypto'
import { cmd } from '#lib/registry.js'
import kv, { getJSON, setJSON } from '#lib/store.js'
import { need, num, UserError } from '#lib/util.js'

const eco = def => cmd({ cat: 'economy', ...def })
const load = (ctx, who = ctx.sender) => getJSON(`eco:${ctx.session.number}`, who, { coins: 100, bank: 0 })
const save = (ctx, u, who = ctx.sender) => setJSON(`eco:${ctx.session.number}`, who, u)

// Serialise per session so two quick commands cannot spend the same coins
const queues = new Map()
const locked = fn => ctx => {
  const k = ctx.session.number
  const next = (queues.get(k) || Promise.resolve()).then(() => fn(ctx))
  queues.set(k, next.catch(() => {}))
  return next
}
const amount = (ctx, max) => {
  const n = ctx.args.find(a => a === 'all') ? max : Number(ctx.args.find(a => /^\d{1,9}$/.test(a)))
  need(Number.isInteger(n) && n > 0, 'Type an amount.')
  if (n > max) throw new UserError(`You only have ${max}.`)
  return n
}
function cooldown(u, field, ms) {
  const left = (u[field] || 0) + ms - Date.now()
  if (left > 0) throw new UserError(`Wait ${Math.ceil(left / 60000)} minutes.`)
  u[field] = Date.now()
}

eco({ name: 'balance', alias: ['bal', 'wallet'], desc: 'Your coins', async run(ctx) { const u = await load(ctx); await ctx.reply(`👛 Wallet: ${u.coins}\n🏦 Bank: ${u.bank}`) } })
for (const [name, field, ms, min, max, desc] of [['daily', 'daily', 864e5, 500, 501, 'Daily reward'], ['work', 'work', 36e5, 50, 201, 'Earn coins hourly'], ['fish', 'fish', 6e5, 5, 81, 'Go fishing']]) {
  eco({
    name, desc,
    run: locked(async ctx => {
      const u = await load(ctx)
      cooldown(u, field, ms)
      const won = randomInt(min, max)
      u.coins += won
      await save(ctx, u)
      await ctx.reply(`✅ +${won} coins. Wallet: ${u.coins}`)
    })
  })
}
for (const [name, from, to] of [['deposit', 'coins', 'bank'], ['withdraw', 'bank', 'coins']]) {
  eco({
    name, desc: `${name} coins`,
    run: locked(async ctx => {
      const u = await load(ctx)
      const n = amount(ctx, u[from])
      u[from] -= n
      u[to] += n
      await save(ctx, u)
      await ctx.reply(`✅ Wallet: ${u.coins} | Bank: ${u.bank}`)
    })
  })
}
eco({
  name: 'gamble', alias: ['bet'], desc: 'Double or lose',
  run: locked(async ctx => {
    const u = await load(ctx)
    const n = amount(ctx, u.coins)
    const win = randomInt(100) < 47
    u.coins += win ? n : -n
    await save(ctx, u)
    await ctx.reply(`${win ? '🎉 Won' : '💸 Lost'} ${n}. Wallet: ${u.coins}`)
  })
})
eco({
  name: 'transfer', alias: ['give'], desc: 'Send coins to someone',
  run: locked(async ctx => {
    const who = ctx.mentions[0] || ctx.quoted?.sender
    need(who && who !== ctx.sender, 'Tag or reply to someone.')
    const u = await load(ctx)
    const n = amount(ctx, u.coins)
    const other = await load(ctx, who)
    u.coins -= n
    other.coins += n
    await save(ctx, u)
    await save(ctx, other, who)
    await ctx.reply(`✅ Sent ${n} to @${num(who)}`, { mentions: [who] })
  })
})
eco({
  name: 'leaderboard', alias: ['top'], desc: 'Richest players',
  async run(ctx) {
    const top = Object.entries(await kv.hgetall(`eco:${ctx.session.number}`))
      .map(([who, v]) => { const u = JSON.parse(v); return { who, total: u.coins + u.bank } })
      .sort((a, b) => b.total - a.total).slice(0, 10)
    await ctx.reply(top.map((t, i) => `${i + 1}. @${num(t.who)} — ${t.total}`).join('\n') || 'No players yet.', { mentions: top.map(t => t.who) })
  }
})
