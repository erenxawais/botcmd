import { jidNormalizedUser } from 'baileys'
import { cmd } from '#lib/registry.js'
import { getGroup, saveGroup } from '#lib/settings.js'
import { findParticipant, groupMeta } from '#lib/handler.js'
import { need, num, UserError } from '#lib/util.js'

const grp = def => cmd({ cat: 'group', group: true, admin: true, ...def })

function targets(ctx) {
  let list = ctx.mentions.length ? ctx.mentions : ctx.quoted?.sender ? [ctx.quoted.sender] : []
  if (!list.length) list = (ctx.q.match(/\d{8,15}/g) || []).map(n => `${n}@s.whatsapp.net`)
  need(list.length, 'Tag someone, reply to them, or type their number.')
  // never act on your own account by accident
  return list.filter(j => !ctx.me.includes(jidNormalizedUser(j)))
}

for (const [name, action, desc] of [['add', 'add', 'Add members'], ['kick', 'remove', 'Remove members'], ['promote', 'promote', 'Make admin'], ['demote', 'demote', 'Remove admin']]) {
  grp({
    name, desc, botAdmin: true,
    async run(ctx) {
      const list = targets(ctx).slice(0, 5)
      const res = await ctx.sock.groupParticipantsUpdate(ctx.chat, list, action)
      const failed = res.filter(r => String(r.status) !== '200')
      await ctx.reply(failed.length ? `⚠️ ${failed.length} could not be updated (privacy settings or already done).` : '✅ Done')
    }
  })
}
for (const [name, setting, desc] of [['mute', 'announcement', 'Only admins can send'], ['unmute', 'not_announcement', 'Everyone can send'], ['lock', 'locked', 'Only admins edit group info'], ['unlock', 'unlocked', 'Everyone edits group info']]) {
  grp({ name, desc, botAdmin: true, async run(ctx) { await ctx.sock.groupSettingUpdate(ctx.chat, setting); await ctx.react('✅') } })
}
grp({ name: 'setgname', desc: 'Change group name', botAdmin: true, async run(ctx) { await ctx.sock.groupUpdateSubject(ctx.chat, need(ctx.q, 'Type the new name.')); await ctx.react('✅') } })
grp({ name: 'setgdesc', desc: 'Change group description', botAdmin: true, async run(ctx) { await ctx.sock.groupUpdateDescription(ctx.chat, need(ctx.q, 'Type the description.')); await ctx.react('✅') } })
grp({
  name: 'setgpp', desc: 'Change group photo (reply to image)', botAdmin: true,
  async run(ctx) {
    need(ctx.quoted?.media?.kind === 'image', 'Reply to an image.')
    await ctx.sock.updateProfilePicture(ctx.chat, await ctx.quoted.media.download())
    await ctx.react('✅')
  }
})
grp({ name: 'linkgroup', alias: ['grouplink'], desc: 'Group invite link', botAdmin: true, async run(ctx) { await ctx.reply(`https://chat.whatsapp.com/${await ctx.sock.groupInviteCode(ctx.chat)}`) } })
grp({ name: 'revoke', desc: 'Reset invite link', botAdmin: true, async run(ctx) { await ctx.sock.groupRevokeInvite(ctx.chat); await ctx.react('✅') } })
cmd({
  name: 'groupinfo', alias: ['ginfo'], cat: 'group', group: true, desc: 'Group details',
  async run(ctx) {
    const m = await groupMeta(ctx.sock, ctx.chat, true)
    await ctx.reply(`*${m.subject}*\nMembers: ${m.participants.length}\nAdmins: ${m.participants.filter(p => p.admin).length}\nCreated: ${m.creation ? new Date(m.creation * 1000).toDateString() : '-'}\n\n${m.desc || ''}`)
  }
})
cmd({
  name: 'admins', cat: 'group', group: true, desc: 'List admins',
  async run(ctx) {
    const a = (await groupMeta(ctx.sock, ctx.chat, true)).participants.filter(p => p.admin)
    await ctx.reply('👮 *Admins*\n' + a.map(p => `▸ @${num(p.id)}`).join('\n'), { mentions: a.map(p => p.id) })
  }
})
for (const [name, visible] of [['tagall', true], ['hidetag', false]]) {
  grp({
    name, desc: visible ? 'Mention everyone' : 'Silent mention of everyone',
    async run(ctx) {
      const meta = await groupMeta(ctx.sock, ctx.chat, true)
      const ids = meta.participants.map(p => p.id)
      const msg = ctx.q || ctx.quoted?.text || '📢 Attention'
      await ctx.sock.sendMessage(ctx.chat, { text: visible ? `${msg}\n\n${ids.map(i => `@${num(i)}`).join(' ')}` : msg, mentions: ids })
    }
  })
}
grp({
  name: 'del', alias: ['delete'], desc: 'Delete the replied message',
  async run(ctx) {
    need(ctx.quoted, 'Reply to the message to delete.')
    if (!ctx.quoted.key.fromMe && !findParticipant(await groupMeta(ctx.sock, ctx.chat, true), ctx.me)?.admin) throw new UserError('Admin rights needed.')
    await ctx.sock.sendMessage(ctx.chat, { delete: ctx.quoted.key })
  }
})

const withGroup = async (ctx, change) => {
  const g = await getGroup(ctx.session.number, ctx.chat)
  const out = await change(g)
  await saveGroup(ctx.session.number, ctx.chat, g)
  return out
}
grp({
  name: 'warn', desc: 'Warn a member (3 = removed)', botAdmin: true,
  async run(ctx) {
    const [who] = targets(ctx)
    const n = await withGroup(ctx, g => { g.warns ||= {}; return (g.warns[who] = (g.warns[who] || 0) + 1) })
    await ctx.reply(`⚠️ @${num(who)} warning ${n}/3`, { mentions: [who] })
    if (n >= 3) {
      await ctx.sock.groupParticipantsUpdate(ctx.chat, [who], 'remove')
      await withGroup(ctx, g => { delete g.warns[who] })
    }
  }
})
grp({ name: 'warnings', desc: 'Show warnings', async run(ctx) { const [who] = targets(ctx); const g = await getGroup(ctx.session.number, ctx.chat); await ctx.reply(`@${num(who)}: ${g.warns?.[who] || 0}/3`, { mentions: [who] }) } })
grp({ name: 'resetwarn', desc: 'Clear warnings', async run(ctx) { const [who] = targets(ctx); await withGroup(ctx, g => { delete g.warns?.[who] }); await ctx.react('✅') } })
grp({
  name: 'antilink', desc: 'delete, warn, kick or off', botAdmin: true,
  async run(ctx) {
    const v = ctx.args[0]?.toLowerCase()
    need(['delete', 'warn', 'kick', 'off'].includes(v), `Usage: ${ctx.prefix}antilink delete/warn/kick/off`)
    await withGroup(ctx, g => { g.antilink = v === 'off' ? false : v })
    await ctx.reply(`✅ Antilink: ${v}`)
  }
})
for (const [name, key, desc] of [['antibadword', 'antibad', 'Bad word filter on/off'], ['welcome', 'welcome', 'Welcome messages on/off'], ['goodbye', 'goodbye', 'Goodbye messages on/off']]) {
  grp({
    name, desc,
    async run(ctx) {
      const v = ctx.args[0]?.toLowerCase()
      need(v === 'on' || v === 'off', `Usage: ${ctx.prefix}${name} on/off`)
      await withGroup(ctx, g => { g[key] = v === 'on' })
      await ctx.reply(`✅ ${name}: ${v}`)
    }
  })
}
grp({ name: 'addbadword', desc: 'Add a filtered word', async run(ctx) { const w = need(ctx.args[0], 'Type a word.').toLowerCase(); await withGroup(ctx, g => { g.badwords = [...new Set([...(g.badwords || []), w])] }); await ctx.react('✅') } })
grp({ name: 'delbadword', desc: 'Remove a filtered word', async run(ctx) { const w = need(ctx.args[0], 'Type a word.').toLowerCase(); await withGroup(ctx, g => { g.badwords = (g.badwords || []).filter(x => x !== w) }); await ctx.react('✅') } })
grp({ name: 'setwelcome', desc: 'Custom welcome (@user @group @count)', async run(ctx) { need(ctx.q, 'Type the message.'); await withGroup(ctx, g => { g.welcomeText = ctx.q; g.welcome = true }); await ctx.react('✅') } })
grp({ name: 'setgoodbye', desc: 'Custom goodbye (@user @group)', async run(ctx) { need(ctx.q, 'Type the message.'); await withGroup(ctx, g => { g.goodbyeText = ctx.q; g.goodbye = true }); await ctx.react('✅') } })
cmd({
  name: 'poll', cat: 'group', desc: 'poll Question | A | B',
  async run(ctx) {
    const [name, ...values] = ctx.q.split('|').map(x => x.trim()).filter(Boolean)
    need(values.length >= 2 && values.length <= 12, `Usage: ${ctx.prefix}poll Question | Option 1 | Option 2`)
    await ctx.send({ poll: { name, values, selectableCount: 1 } })
  }
})
grp({ name: 'requests', desc: 'Pending join requests', botAdmin: true, async run(ctx) { const r = await ctx.sock.groupRequestParticipantsList(ctx.chat); await ctx.reply(r.map(x => `▸ ${num(x.phone_number || x.jid)}`).join('\n') || 'No pending requests.') } })
for (const [name, action] of [['approveall', 'approve'], ['rejectall', 'reject']]) {
  grp({
    name, desc: `${action} all join requests`, botAdmin: true,
    async run(ctx) {
      const r = await ctx.sock.groupRequestParticipantsList(ctx.chat)
      need(r.length, 'No pending requests.')
      await ctx.sock.groupRequestParticipantsUpdate(ctx.chat, r.map(x => x.jid), action)
      await ctx.reply(`✅ ${action}: ${r.length}`)
    }
  })
}
grp({
  name: 'ephemeral', alias: ['disappear'], desc: 'Disappearing messages: off/1/7/90 days', botAdmin: true,
  async run(ctx) {
    const map = { off: 0, 1: 86400, 7: 604800, 90: 7776000 }
    need(ctx.args[0] in map, `Usage: ${ctx.prefix}ephemeral off/1/7/90`)
    await ctx.sock.groupToggleEphemeral(ctx.chat, map[ctx.args[0]])
    await ctx.react('✅')
  }
})
cmd({ name: 'leave', alias: ['left'], cat: 'group', group: true, owner: true, desc: 'Leave this group', run: ctx => ctx.sock.groupLeave(ctx.chat) })
