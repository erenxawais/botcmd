import fs from 'node:fs/promises'
import os from 'node:os'
import config from '#config'
import { cmd, all, commands, CATEGORIES } from '#lib/registry.js'
import { sessions } from '#lib/sessions.js'
import { BANNER, need, num, UserError } from '#lib/util.js'

export const uptime = (s = process.uptime()) => `${Math.floor(s / 86400)}d ${Math.floor(s / 3600) % 24}h ${Math.floor(s / 60) % 60}m ${Math.floor(s) % 60}s`
const catKeys = Object.keys(CATEGORIES)

const section = (key, p) => `╭───〔 *${CATEGORIES[key]}* 〕\n` + all.filter(c => c.cat === key).map(c => `│ ▸ ${p}${c.name}`).join('\n') + '\n╰──────────'
let banner

cmd({
  name: 'menu', alias: ['help', 'list'], cat: 'general', desc: 'All commands. .menu group or .help sticker',
  async run(ctx) {
    const p = ctx.prefix
    const arg = ctx.args[0]?.toLowerCase()
    if (arg && arg !== 'all' && commands.has(arg) && !catKeys.includes(arg)) {
      const c = commands.get(arg)
      return ctx.reply(`*${p}${c.name}*\n${c.desc}${c.alias ? `\nAliases: ${c.alias.join(', ')}` : ''}`)
    }
    const head = `╭━━━〔 *${config.botName}* 〕━━━╮\n┃ 👤 User: ${ctx.pushName}\n┃ 👑 Owner: ${config.ownerName}\n┃ ⚙️ Mode: ${ctx.settings.mode}\n┃ 🔣 Prefix: ${p}\n┃ ⏱️ Uptime: ${uptime()}\n┃ 📦 Commands: ${all.length}\n╰━━━━━━━━━━━━━━╯`
    const index = catKeys.findIndex((k, i) => k === arg || String(i + 1) === arg)
    const body = (index >= 0 ? [catKeys[index]] : catKeys).filter(k => all.some(c => c.cat === k)).map(k => section(k, p)).join('\n\n')
    banner ||= await fs.readFile(BANNER)
    await ctx.send({ image: banner, caption: `${head}\n\n${body}\n\n🌐 ${config.siteUrl}` })
    if (config.buttons && !arg) {
      await ctx.send({ interactive: { body: 'Quick menu', footer: config.botName, nativeFlow: { buttons: [
        { type: 'quick_reply', id: `${p}ping`, text: 'Ping' }
      ] } } })
    }
  }
})

cmd({
  name: 'ping', cat: 'general', desc: 'Response speed',
  async run(ctx) {
    const t = Date.now()
    await ctx.react('⚡')
    await ctx.reply(`🏓 Pong! *${Date.now() - t} ms*`)
  }
})
cmd({
  name: 'alive', cat: 'general', desc: 'Check the bot is running',
  run: async ctx => ctx.send({ image: await fs.readFile(BANNER), caption: `💙 *${config.botName} is alive*\nUptime: ${uptime()}\nPrefix: ${ctx.prefix}\n${config.siteUrl}` })
})
cmd({ name: 'runtime', alias: ['uptime'], cat: 'general', desc: 'Bot uptime', run: ctx => ctx.reply(`⏱️ ${uptime()}`) })
cmd({
  name: 'botinfo', alias: ['info'], cat: 'general', desc: 'Server information',
  run: ctx => ctx.reply(`*${config.botName}*\nNode ${process.version}\nPlatform: ${os.platform()}\nMemory: ${(process.memoryUsage().rss / 1048576).toFixed(0)} MB\nUsers on this server: ${sessions.size}/${config.maxSessions}\nCommands: ${all.length}`)
})
cmd({
  name: 'owner', cat: 'general', desc: 'Owner contact',
  async run(ctx) {
    const n = need(config.ownerNumber, 'The owner number is not set.')
    await ctx.send({ contacts: { displayName: config.ownerName, contacts: [{ vcard: `BEGIN:VCARD\nVERSION:3.0\nFN:${config.ownerName}\nTEL;type=CELL;waid=${n}:+${n}\nEND:VCARD` }] } })
  }
})
cmd({ name: 'website', alias: ['pair', 'web'], cat: 'general', desc: 'Pairing website link', run: ctx => ctx.reply(`🔗 Pair your own *${config.botName}*:\n${config.siteUrl}`) })
cmd({ name: 'channel', cat: 'general', desc: 'Official channel', run: ctx => ctx.reply(config.channelLink ? `📢 ${config.channelLink}` : 'No channel link is set yet.') })
cmd({ name: 'jid', cat: 'general', desc: 'Show chat and user IDs', run: ctx => ctx.reply(`Chat: ${ctx.chat}\nYou: ${ctx.sender}${ctx.quoted?.sender ? `\nQuoted: ${ctx.quoted.sender}` : ''}`) })
cmd({
  name: 'channeljid', alias: ['newsletter'], cat: 'general', desc: 'Get a channel JID from its link',
  async run(ctx) {
    const code = need(ctx.q.match(/whatsapp\.com\/channel\/([\w-]+)/)?.[1], `Usage: ${ctx.prefix}channeljid https://whatsapp.com/channel/...`)
    const meta = await ctx.sock.newsletterMetadata('invite', code)
    if (!meta?.id) throw new UserError('Channel not found.')
    await ctx.reply(`📢 *${meta.name || meta.thread_metadata?.name?.text || 'Channel'}*\nJID: ${meta.id}`)
  }
})
cmd({ name: 'mynumber', alias: ['whoami'], cat: 'general', desc: 'Your number', run: ctx => ctx.reply(`wa.me/${num(ctx.senderAlt?.endsWith('@s.whatsapp.net') ? ctx.senderAlt : ctx.sender)}`) })
