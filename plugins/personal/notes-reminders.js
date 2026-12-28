// Notes, reminders, AFK, auto-reply filters and bot controls
import { cmd, commands, all } from '#lib/registry.js'
import { getSettings, saveSettings } from '#lib/settings.js'
import { onAny, onText, onOpen } from '#lib/handler.js'
import { sessions } from '#lib/sessions.js'
import config from '#config'
import { need, num, UserError } from '#lib/util.js'

const own = def => cmd({ cat: 'personal', owner: true, ...def })
const save = ctx => saveSettings(ctx.session.number, ctx.settings)
const done = ctx => ctx.react('✅')
const key = s => s.toLowerCase().slice(0, 40)
const has = (o, k) => Object.hasOwn(o, k)

// notes and filters
for (const [field, add, del, list] of [['notes', 'addnote', 'delnote', 'notes'], ['filters', 'filter', 'stopfilter', 'filters']]) {
  own({
    name: add, desc: `Save: .${add} name | text`,
    async run(ctx) {
      const [name, ...rest] = ctx.q.split('|')
      const value = rest.join('|').trim() || ctx.quoted?.text
      need(name?.trim() && value, `Usage: ${ctx.prefix}${add} name | text`)
      need(Object.keys(ctx.settings[field]).length < 100, 'Limit of 100 reached.')
      ctx.settings[field] = { ...ctx.settings[field], [key(name.trim())]: value.slice(0, 2000) }
      await save(ctx)
      await done(ctx)
    }
  })
  own({
    name: del, desc: `Delete from ${field}`,
    async run(ctx) {
      const k = key(need(ctx.q, 'Which name?'))
      need(has(ctx.settings[field], k), 'Not found.')
      const { [k]: _, ...rest } = ctx.settings[field]
      ctx.settings[field] = rest
      await save(ctx)
      await done(ctx)
    }
  })
  own({ name: list, desc: `List ${field}`, run: ctx => ctx.reply(Object.keys(ctx.settings[field]).map(k => `▸ ${k}`).join('\n') || 'Empty.') })
}
own({ name: 'note', desc: 'Read a note: .note name', run: ctx => { const k = key(need(ctx.q, 'Which note?')); need(has(ctx.settings.notes, k), 'Not found.'); return ctx.reply(ctx.settings.notes[k]) } })
onText(async ctx => {
  const k = key(ctx.text)
  if (ctx.fromMe || !has(ctx.settings.filters, k)) return false
  await ctx.reply(ctx.settings.filters[k])
  return true
})

// AFK
own({
  name: 'afk', desc: 'Away message: .afk reason',
  async run(ctx) {
    ctx.session.afk = { reason: ctx.q || 'Busy', since: Date.now(), told: new Map() }
    await ctx.reply('💤 AFK is on. It turns off when you send a message.')
  }
})
onAny(async ctx => {
  const afk = ctx.session.afk
  if (!afk) return false
  if (ctx.fromMe) {
    if (ctx.text && !ctx.text.startsWith(ctx.settings.prefix + 'afk')) {
      ctx.session.afk = null
      await ctx.reply(`👋 Welcome back. You were away ${Math.round((Date.now() - afk.since) / 60000)} min.`)
    }
    return false
  }
  const called = !ctx.isGroup || ctx.mentions.some(j => ctx.me.includes(j)) || ctx.me.includes(ctx.quoted?.sender)
  if (called && Date.now() - (afk.told.get(ctx.chat) || 0) > 300000) {
    afk.told.set(ctx.chat, Date.now())
    await ctx.reply(`💤 I am away: ${afk.reason}`)
  }
  return false
})

// Private message guard: warns unknown chats 3 times, then blocks. Reply in a chat to approve it.
own({
  name: 'antipm', desc: 'Block unapproved private messages: on/off',
  async run(ctx) {
    const v = ctx.args[0]
    need(v === 'on' || v === 'off', `Usage: ${ctx.prefix}antipm on/off\nUse ${ctx.prefix}approve inside a chat to allow it.`)
    ctx.settings.antipm = v === 'on'
    await save(ctx)
    await done(ctx)
  }
})
for (const [name, add] of [['approve', true], ['disapprove', false]]) {
  own({
    name, desc: `${name} this private chat`,
    async run(ctx) {
      const ids = [ctx.chat, ctx.m.key.remoteJidAlt].filter(Boolean).map(num)
      const list = (ctx.settings.approved || []).filter(n => !ids.includes(n))
      ctx.settings.approved = add ? [...list, ...ids] : list
      await save(ctx)
      await done(ctx)
    }
  })
}
onAny(async ctx => {
  if (!ctx.settings.antipm || ctx.isGroup) return false
  // people you write to yourself are approved automatically
  if (ctx.fromMe) {
    const ids = [ctx.chat, ctx.m.key.remoteJidAlt].filter(Boolean).map(num).filter(n => !(ctx.settings.approved || []).includes(n))
    if (ids.length && !ctx.text.startsWith(ctx.settings.prefix)) {
      ctx.settings.approved = [...(ctx.settings.approved || []), ...ids]
      await save(ctx)
    }
    return false
  }
  if (ctx.isOwner) return false
  if ([ctx.sender, ctx.senderAlt].some(j => j && (ctx.settings.approved || []).includes(num(j)))) return false
  ctx.session.pm ||= new Map()
  const n = (ctx.session.pm.get(ctx.chat) || 0) + 1
  ctx.session.pm.set(ctx.chat, n)
  if (n > 3) await ctx.sock.updateBlockStatus(ctx.chat, 'block')
  else await ctx.reply(`🛡️ Private messages need approval. Please wait. (${n}/3)`)
  return true
})

// Reminders
const timers = new Map()
function schedule(sock, number, r) {
  const id = `${number}:${r.id}`
  clearTimeout(timers.get(id))
  timers.set(id, setTimeout(async () => {
    try {
      const live = sessions.get(number)
      const s = await getSettings(number)
      if (!live || !s.reminders.some(x => x.id === r.id)) return
      await live.sock.sendMessage(r.chat, { text: `⏰ *Reminder:* ${r.text}` })
      s.reminders = s.reminders.filter(x => x.id !== r.id)
      await saveSettings(number, s)
    } catch (e) {
      console.error('reminder:', e.message)
    }
  }, Math.max(1000, r.at - Date.now())).unref())
}
onOpen(async (sock, s) => { for (const r of (await getSettings(s.number)).reminders) schedule(sock, s.number, r) })
own({
  name: 'remind', alias: ['remindme'], desc: '.remind 10m drink water (m/h/d)',
  async run(ctx) {
    const m = ctx.q.match(/^(\d{1,4})\s*([mhd])\s+([\s\S]+)/i)
    need(m, `Usage: ${ctx.prefix}remind 10m drink water`)
    const ms = Number(m[1]) * { m: 6e4, h: 36e5, d: 864e5 }[m[2].toLowerCase()]
    need(ms > 0 && ms <= 7 * 864e5, 'Maximum is 7 days.')
    need(ctx.settings.reminders.length < 20, 'Limit of 20 reminders.')
    const r = { id: Date.now().toString(36), chat: ctx.chat, at: Date.now() + ms, text: m[3].slice(0, 500) }
    ctx.settings.reminders = [...ctx.settings.reminders, r]
    await save(ctx)
    schedule(ctx.sock, ctx.session.number, r)
    await done(ctx)
  }
})
own({ name: 'reminders', desc: 'List reminders', run: ctx => ctx.reply(ctx.settings.reminders.map(r => `▸ ${r.id}: ${r.text} (in ${Math.max(0, Math.round((r.at - Date.now()) / 60000))} min)`).join('\n') || 'No reminders.') })
own({ name: 'delreminder', desc: 'Delete a reminder by id', async run(ctx) { ctx.settings.reminders = ctx.settings.reminders.filter(r => r.id !== ctx.args[0]); await save(ctx); await done(ctx) } })

// Command control and user bans
const commandName = ctx => need(commands.get(ctx.args[0]?.toLowerCase().replace(/^\W/, '')), 'Unknown command.').name
own({ name: 'disablecmd', desc: 'Stop others using a command', async run(ctx) { ctx.settings.disabled = [...new Set([...ctx.settings.disabled, commandName(ctx)])]; await save(ctx); await done(ctx) } })
own({ name: 'enablecmd', desc: 'Allow a disabled command', async run(ctx) { const n = commandName(ctx); ctx.settings.disabled = ctx.settings.disabled.filter(x => x !== n); await save(ctx); await done(ctx) } })
own({ name: 'disabledcmds', desc: 'List disabled commands', run: ctx => ctx.reply(ctx.settings.disabled.join(', ') || 'None.') })
for (const [name, add] of [['ban', true], ['unban', false]]) {
  own({
    name, desc: `${name} a user from using your bot`,
    async run(ctx) {
      const who = ctx.mentions[0] || ctx.quoted?.sender
      const n = who ? num(who) : ctx.q.replace(/\D/g, '')
      need(n, 'Reply, tag or type a number.')
      if (ctx.me.some(j => num(j) === n)) throw new UserError('That is you.')
      const rest = ctx.settings.banned.filter(x => x !== n)
      ctx.settings.banned = add ? [...rest, n] : rest
      await save(ctx)
      await done(ctx)
    }
  })
}
own({ name: 'banlist', desc: 'Banned users', run: ctx => ctx.reply(ctx.settings.banned.join('\n') || 'None.') })
own({
  name: 'autobio', desc: 'Keep your About updated with uptime: on/off',
  async run(ctx) {
    const v = ctx.args[0]
    need(v === 'on' || v === 'off', `Usage: ${ctx.prefix}autobio on/off`)
    ctx.settings.autobio = v === 'on'
    await save(ctx)
    await done(ctx)
  }
})
setInterval(async () => {
  for (const s of sessions.values()) {
    if (s.status !== 'online' || !(await getSettings(s.number)).autobio) continue
    await s.sock.updateProfileStatus(`💙 ${config.botName} | online ${Math.floor(process.uptime() / 3600)}h`).catch(() => {})
  }
}, 36e5).unref()

own({
  name: 'resetsettings', desc: 'Reset all bot settings',
  async run(ctx) {
    need(ctx.q === 'confirm', `Send ${ctx.prefix}resetsettings confirm`)
    const { DEFAULTS } = await import('#lib/settings.js')
    Object.assign(ctx.settings, structuredClone(DEFAULTS), { approved: [] })
    await save(ctx)
    await done(ctx)
  }
})
cmd({ name: 'report', alias: ['feedback', 'bug'], cat: 'personal', desc: 'Send feedback to the server owner',
  async run(ctx) {
    need(ctx.q, 'Describe the problem.')
    const admin = sessions.get(config.ownerNumber)
    need(admin?.status === 'online', 'The server owner is not reachable.')
    await admin.sock.sendMessage(`${config.ownerNumber}@s.whatsapp.net`, { text: `📩 Report from ${num(ctx.senderAlt || ctx.sender)}:\n${ctx.q.slice(0, 1000)}` })
    await ctx.react('✅')
  }
})
cmd({ name: 'searchcmd', alias: ['findcmd'], cat: 'personal', desc: 'Find a command', run(ctx) { const t = need(ctx.q, 'Search what?').toLowerCase(); return ctx.reply(all.filter(c => `${c.name} ${c.desc}`.toLowerCase().includes(t)).slice(0, 30).map(c => `▸ ${ctx.prefix}${c.name} - ${c.desc}`).join('\n') || 'Nothing found.') } })
