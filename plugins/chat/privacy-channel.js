// Chat management, privacy and channels. All act on the linked account, so owner only.
import { jidNormalizedUser } from 'baileys'
import { cmd } from '#lib/registry.js'
import { need, num, UserError } from '#lib/util.js'

const own = def => cmd({ cat: 'chat', owner: true, ...def })
const last = ctx => [{ key: ctx.m.key, messageTimestamp: ctx.m.messageTimestamp }]
const done = ctx => ctx.react('✅')
const person = ctx => ctx.mentions[0] || ctx.quoted?.sender || (ctx.q.replace(/\D/g, '') ? `${ctx.q.replace(/\D/g, '')}@s.whatsapp.net` : ctx.chat)

for (const [name, desc, mod] of [
  ['archive', 'Archive this chat', ctx => ({ archive: true, lastMessages: last(ctx) })],
  ['unarchive', 'Unarchive this chat', ctx => ({ archive: false, lastMessages: last(ctx) })],
  ['pinchat', 'Pin this chat', () => ({ pin: true })],
  ['unpinchat', 'Unpin this chat', () => ({ pin: false })],
  ['mutechat', 'Mute this chat (hours)', ctx => ({ mute: Date.now() + (Number(ctx.args[0]) || 8) * 36e5 })],
  ['unmutechat', 'Unmute this chat', () => ({ mute: null })],
  ['markread', 'Mark chat as read', ctx => ({ markRead: true, lastMessages: last(ctx) })],
  ['markunread', 'Mark chat as unread', ctx => ({ markRead: false, lastMessages: last(ctx) })]
]) own({ name, desc, async run(ctx) { await ctx.sock.chatModify(mod(ctx), ctx.chat); await done(ctx) } })

for (const [name, star] of [['star', true], ['unstar', false]]) {
  own({
    name, desc: `${star ? 'Star' : 'Unstar'} the replied message`,
    async run(ctx) {
      need(ctx.quoted, 'Reply to a message.')
      await ctx.sock.chatModify({ star: { messages: [{ id: ctx.quoted.key.id, fromMe: ctx.quoted.key.fromMe }], star } }, ctx.chat)
      await done(ctx)
    }
  })
}
own({ name: 'pinmsg', desc: 'Pin the replied message for 24h', async run(ctx) { need(ctx.quoted, 'Reply to a message.'); await ctx.sock.sendMessage(ctx.chat, { pin: ctx.quoted.key, type: 1, time: 86400 }) } })
own({ name: 'unpinmsg', desc: 'Unpin the replied message', async run(ctx) { need(ctx.quoted, 'Reply to a message.'); await ctx.sock.sendMessage(ctx.chat, { pin: ctx.quoted.key, type: 2 }) } })
own({ name: 'edit', desc: 'Edit your replied message', async run(ctx) { need(ctx.quoted?.key.fromMe, 'Reply to your own message.'); await ctx.sock.sendMessage(ctx.chat, { text: need(ctx.q, 'Type the new text.'), edit: ctx.quoted.key }) } })
own({ name: 'react', desc: 'React to the replied message', async run(ctx) { need(ctx.quoted, 'Reply to a message.'); await ctx.sock.sendMessage(ctx.chat, { react: { text: need(ctx.args[0], 'Add an emoji.'), key: ctx.quoted.key } }) } })
own({ name: 'save', desc: 'Copy the replied message to your own chat', async run(ctx) { need(ctx.quoted, 'Reply to a message.'); await ctx.sock.sendMessage(ctx.me[0], { forward: { key: ctx.quoted.key, message: ctx.quoted.raw } }); await done(ctx) } })
cmd({ name: 'quoted', alias: ['q'], cat: 'chat', desc: 'Show details of the replied message', run(ctx) { need(ctx.quoted, 'Reply to a message.'); return ctx.reply(`From: @${num(ctx.quoted.sender)}\nID: ${ctx.quoted.key.id}\nType: ${ctx.quoted.media?.kind || 'text'}`, { mentions: [ctx.quoted.sender] }) } })

// Privacy
const PRIVACY = {
  lastseen: ['updateLastSeenPrivacy', ['all', 'contacts', 'contact_blacklist', 'none']],
  onlineprivacy: ['updateOnlinePrivacy', ['all', 'match_last_seen']],
  pfpprivacy: ['updateProfilePicturePrivacy', ['all', 'contacts', 'contact_blacklist', 'none']],
  statusprivacy: ['updateStatusPrivacy', ['all', 'contacts', 'contact_blacklist', 'none']],
  readreceipts: ['updateReadReceiptsPrivacy', ['all', 'none']],
  groupprivacy: ['updateGroupsAddPrivacy', ['all', 'contacts', 'contact_blacklist']]
}
for (const [name, [method, values]] of Object.entries(PRIVACY)) {
  own({
    name, desc: `Privacy: ${values.join('/')}`,
    async run(ctx) {
      const v = ctx.args[0]?.toLowerCase()
      need(values.includes(v), `Usage: ${ctx.prefix}${name} ${values.join('/')}`)
      await ctx.sock[method](v)
      await done(ctx)
    }
  })
}
own({ name: 'privacy', desc: 'Show privacy settings', async run(ctx) { const p = await ctx.sock.fetchPrivacySettings(true); await ctx.reply('🔒 *Privacy*\n' + Object.entries(p).map(([k, v]) => `▸ ${k}: ${v}`).join('\n')) } })
own({
  name: 'defaultdisappear', desc: 'Default disappearing timer: off/1/7/90',
  async run(ctx) {
    const map = { off: 0, 1: 86400, 7: 604800, 90: 7776000 }
    need(ctx.args[0] in map, `Usage: ${ctx.prefix}defaultdisappear off/1/7/90`)
    await ctx.sock.updateDefaultDisappearingMode(map[ctx.args[0]])
    await done(ctx)
  }
})
own({ name: 'blocklist', desc: 'Blocked users', async run(ctx) { const l = (await ctx.sock.fetchBlocklist()).filter(Boolean); await ctx.reply(l.map(j => `▸ ${num(j)}`).join('\n') || 'Nobody is blocked.') } })
own({ name: 'removepp', desc: 'Remove your profile picture', async run(ctx) { await ctx.sock.removeProfilePicture(ctx.me[0]); await done(ctx) } })
own({ name: 'removegpp', desc: 'Remove the group photo', group: true, botAdmin: true, async run(ctx) { await ctx.sock.removeProfilePicture(ctx.chat); await done(ctx) } })
own({
  name: 'getbio', desc: 'About text of a user',
  async run(ctx) {
    const res = await ctx.sock.fetchStatus(jidNormalizedUser(person(ctx)))
    await ctx.reply(res?.[0]?.status?.status || 'Not visible.')
  }
})
own({
  name: 'bizprofile', desc: 'Business profile of a user',
  async run(ctx) {
    const b = await ctx.sock.getBusinessProfile(jidNormalizedUser(person(ctx)))
    need(b, 'Not a business account.')
    await ctx.reply(`🏢 ${b.category || ''}\n${b.description || ''}\n${b.email || ''}\n${(b.website || []).join(' ')}\n${b.address || ''}`)
  }
})

// Groups by the linked account
own({ name: 'newgroup', desc: 'Create a group: .newgroup Name', async run(ctx) { const g = await ctx.sock.groupCreate(need(ctx.q, 'Type a group name.'), ctx.mentions); await ctx.reply(`✅ Created *${g.subject}*`) } })
own({
  name: 'inviteinfo', desc: 'Details of a group link',
  async run(ctx) {
    const code = need((ctx.q || ctx.quoted?.text || '').match(/chat\.whatsapp\.com\/([\w-]+)/)?.[1], 'Send a group invite link.')
    const m = await ctx.sock.groupGetInviteInfo(code)
    await ctx.reply(`*${m.subject}*\nMembers: ${m.size ?? m.participants?.length}\n${m.desc || ''}`)
  }
})

// Channels
async function channel(ctx) {
  const link = ctx.q.match(/whatsapp\.com\/channel\/([\w-]+)/)?.[1]
  const jid = ctx.q.match(/\d+@newsletter/)?.[0] || (ctx.chat.endsWith('@newsletter') ? ctx.chat : null)
  need(link || jid, 'Send a channel link or JID.')
  const meta = await ctx.sock.newsletterMetadata(link ? 'invite' : 'jid', link || jid)
  if (!meta?.id) throw new UserError('Channel not found.')
  return meta
}
own({ name: 'channelinfo', desc: 'Channel details', async run(ctx) { const m = await channel(ctx); await ctx.reply(`📢 *${m.name || m.thread_metadata?.name?.text}*\n${m.id}\nFollowers: ${m.subscribers ?? m.thread_metadata?.subscribers_count ?? '-'}`) } })
for (const [name, method] of [['followchannel', 'newsletterFollow'], ['unfollowchannel', 'newsletterUnfollow'], ['mutechannel', 'newsletterMute'], ['unmutechannel', 'newsletterUnmute']]) {
  own({ name, desc: `${name.replace('channel', '')} a channel`, async run(ctx) { await ctx.sock[method]((await channel(ctx)).id); await done(ctx) } })
}
