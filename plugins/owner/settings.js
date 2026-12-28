import fs from 'node:fs/promises'
import { jidNormalizedUser } from 'baileys'
import { cmd } from '#lib/registry.js'
import { saveSettings } from '#lib/settings.js'
import { removeSession, sessions } from '#lib/sessions.js'
import { createKey, deleteKey, listKeys } from '#lib/keys.js'
import { LOGO, need, num, UserError } from '#lib/util.js'

const save = ctx => saveSettings(ctx.session.number, ctx.settings)
const own = def => cmd({ cat: 'owner', owner: true, ...def })

const toggles = {
  autoread: 'Read messages automatically', autotyping: 'Show typing', autorecording: 'Show recording',
  alwaysonline: 'Stay online', autostatus: 'View statuses automatically', statusreact: 'React to statuses (needs autostatus)',
  autoreact: 'React to messages', anticall: 'Reject calls', antidelete: 'Send deleted messages to your own chat',
  chatbot: 'AI replies (private chats, or when tagged)'
}
for (const [key, desc] of Object.entries(toggles)) {
  own({
    name: key, desc: `${desc}: on/off`,
    async run(ctx) {
      const v = ctx.args[0]?.toLowerCase()
      if (v !== 'on' && v !== 'off') return ctx.reply(`${desc}\nNow: *${ctx.settings[key] ? 'on' : 'off'}*\nUsage: ${ctx.prefix}${key} on/off`)
      ctx.settings[key] = v === 'on'
      await save(ctx)
      if (key === 'alwaysonline') await ctx.sock.sendPresenceUpdate(ctx.settings[key] ? 'available' : 'unavailable')
      await ctx.reply(`✅ ${key} is now *${v}*`)
    }
  })
}

own({
  name: 'settings', desc: 'Show all settings',
  run: ctx => ctx.reply('⚙️ *Settings*\n' + Object.entries(ctx.settings).filter(([k, v]) => k === 'sudo' || typeof v !== 'object').map(([k, v]) => `▸ ${k}: ${Array.isArray(v) ? v.join(', ') || '-' : v}`).join('\n'))
})
own({
  name: 'mode', desc: 'public or private',
  async run(ctx) {
    const v = ctx.args[0]?.toLowerCase()
    need(['public', 'private'].includes(v), `Now: ${ctx.settings.mode}\nUsage: ${ctx.prefix}mode public/private`)
    ctx.settings.mode = v
    await save(ctx)
    await ctx.reply(`✅ Mode: *${v}*`)
  }
})
own({
  name: 'setprefix', alias: ['prefix'], desc: 'Change the command prefix',
  async run(ctx) {
    need(ctx.q.length === 1, `Usage: ${ctx.prefix}setprefix !`)
    ctx.settings.prefix = ctx.q
    await save(ctx)
    await ctx.reply(`✅ Prefix is now *${ctx.q}*`)
  }
})
own({
  name: 'statusemoji', desc: 'Emoji for status reactions',
  async run(ctx) {
    ctx.settings.statusemoji = need(ctx.args[0], `Usage: ${ctx.prefix}statusemoji 🔥`)
    await save(ctx)
    await ctx.react('✅')
  }
})

const target = ctx => {
  const jid = ctx.mentions[0] || ctx.quoted?.sender
  const n = jid ? num(jid) : ctx.q.replace(/\D/g, '')
  need(n, 'Reply to someone, tag them, or type their number.')
  return { number: n, jid: jid ? jidNormalizedUser(jid) : `${n}@s.whatsapp.net` }
}
own({
  name: 'setsudo', desc: 'Give someone owner access',
  async run(ctx) {
    if (!ctx.fromMe) throw new UserError('Only the linked account itself can change sudo users.')
    const { number } = target(ctx)
    ctx.settings.sudo = [...new Set([...ctx.settings.sudo, number])]
    await save(ctx)
    await ctx.reply(`✅ ${number} added to sudo`)
  }
})
own({
  name: 'delsudo', desc: 'Remove sudo access',
  async run(ctx) {
    if (!ctx.fromMe) throw new UserError('Only the linked account itself can change sudo users.')
    const { number } = target(ctx)
    ctx.settings.sudo = ctx.settings.sudo.filter(n => n !== number)
    await save(ctx)
    await ctx.reply(`✅ ${number} removed`)
  }
})
own({ name: 'sudolist', desc: 'List sudo users', run: ctx => ctx.reply(ctx.settings.sudo.join('\n') || 'No sudo users.') })
own({ name: 'block', desc: 'Block a user', async run(ctx) { await ctx.sock.updateBlockStatus(ctx.isGroup || ctx.quoted || ctx.q ? target(ctx).jid : ctx.chat, 'block'); await ctx.react('✅') } })
own({ name: 'unblock', desc: 'Unblock a user', async run(ctx) { await ctx.sock.updateBlockStatus(target(ctx).jid, 'unblock'); await ctx.react('✅') } })
own({
  name: 'setpp', desc: 'Set your profile picture (reply to an image)',
  async run(ctx) {
    const media = ctx.quoted?.media || ctx.media
    need(media?.kind === 'image', 'Reply to an image.')
    await ctx.sock.updateProfilePicture(ctx.me[0], await media.download())
    await ctx.react('✅')
  }
})
own({ name: 'botpp', desc: 'Use the AWAIS XMD logo as your profile picture', async run(ctx) { await ctx.sock.updateProfilePicture(ctx.me[0], await fs.readFile(LOGO)); await ctx.react('✅') } })
own({ name: 'setbio', desc: 'Set your About text', async run(ctx) { await ctx.sock.updateProfileStatus(need(ctx.q, 'Type the new text.')); await ctx.react('✅') } })
own({ name: 'setname', desc: 'Set your profile name', async run(ctx) { await ctx.sock.updateProfileName(need(ctx.q, 'Type the new name.')); await ctx.react('✅') } })
own({
  name: 'join', desc: 'Join a group by invite link',
  async run(ctx) {
    const code = need((ctx.q || ctx.quoted?.text || '').match(/chat\.whatsapp\.com\/([\w-]+)/)?.[1], 'Send a group invite link.')
    await ctx.sock.groupAcceptInvite(code)
    await ctx.react('✅')
  }
})
own({
  name: 'clearchat', desc: 'Clear this chat on your devices',
  async run(ctx) {
    await ctx.sock.chatModify({ delete: true, lastMessages: [{ key: ctx.m.key, messageTimestamp: ctx.m.messageTimestamp }] }, ctx.chat)
  }
})
own({
  name: 'unlink', alias: ['logout'], desc: 'Disconnect the bot and delete your data',
  async run(ctx) {
    if (!ctx.fromMe) throw new UserError('Only the linked account can do this.')
    need(ctx.q === 'confirm', `This logs the bot out and deletes your session.\nSend *${ctx.prefix}unlink confirm*`)
    await ctx.reply('👋 Disconnected. Your data has been deleted.')
    await ctx.sock.logout().catch(() => {})
    await removeSession(ctx.session.number)
  }
})

// Server admin only (the OWNER_NUMBER session)
const admin = def => own({ ...def, async run(ctx) { if (!ctx.isAdminBot) throw new UserError('Server owner only.'); await def.run(ctx) } })
admin({
  name: 'genkey', desc: 'Server owner: create access key (days)',
  async run(ctx) {
    const days = Number(ctx.args[0] || 30)
    need(days > 0 && days <= 3650, 'Usage: .genkey 30')
    await ctx.reply(`🔑 ${await createKey(days)}\nValid ${days} days, one number.`)
  }
})
admin({ name: 'delkey', desc: 'Server owner: delete a key', async run(ctx) { await deleteKey(need(ctx.args[0], 'Usage: .delkey AXMD-...').toUpperCase()); await ctx.react('✅') } })
admin({
  name: 'keys', desc: 'Server owner: list keys',
  async run(ctx) {
    const keys = await listKeys()
    await ctx.reply(keys.map(k => `${k.key} | ${k.days}d | ${k.number || 'unused'}${k.expires ? ` | ends ${new Date(k.expires).toISOString().slice(0, 10)}` : ''}`).join('\n') || 'No keys.')
  }
})
admin({
  name: 'users', desc: 'Server owner: connected users',
  run: ctx => ctx.reply(`Connected: ${sessions.size}\n` + [...sessions.values()].map(s => `▸ ${s.number.slice(0, 4)}***${s.number.slice(-3)} ${s.status}`).join('\n'))
})
