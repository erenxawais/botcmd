import { cmd } from '#lib/registry.js'
import { getGroup, saveGroup } from '#lib/settings.js'
import { groupMeta } from '#lib/handler.js'
import { need, num, pick } from '#lib/util.js'

const grp = def => cmd({ cat: 'group', group: true, admin: true, ...def })
const pub = def => cmd({ cat: 'group', group: true, ...def })
const members = async ctx => (await groupMeta(ctx.sock, ctx.chat, true)).participants
const change = async (ctx, fn) => { const g = await getGroup(ctx.session.number, ctx.chat); fn(g); await saveGroup(ctx.session.number, ctx.chat, g) }

for (const [name, desc] of [['antisticker', 'Delete stickers'], ['antimedia', 'Delete photos, videos and files'], ['antiforward', 'Delete forwarded messages'], ['antimention', 'Delete mass mentions']]) {
  grp({
    name, desc: `${desc}: on/off`, botAdmin: true,
    async run(ctx) {
      const v = ctx.args[0]
      need(v === 'on' || v === 'off', `Usage: ${ctx.prefix}${name} on/off`)
      await change(ctx, g => { g[name] = v === 'on' })
      await ctx.react('✅')
    }
  })
}
pub({
  name: 'groupsettings', desc: 'Protection status',
  async run(ctx) {
    const g = await getGroup(ctx.session.number, ctx.chat)
    await ctx.reply(['antilink', 'antibad', 'antisticker', 'antimedia', 'antiforward', 'antimention', 'welcome', 'goodbye'].map(k => `▸ ${k}: ${g[k] || 'off'}`).join('\n'))
  }
})
grp({ name: 'setrules', desc: 'Save group rules', async run(ctx) { const t = need(ctx.q || ctx.quoted?.text, 'Type the rules.'); await change(ctx, g => { g.rules = t }); await ctx.react('✅') } })
pub({ name: 'rules', desc: 'Show group rules', async run(ctx) { await ctx.reply((await getGroup(ctx.session.number, ctx.chat)).rules || 'No rules set.') } })
grp({
  name: 'tagadmins', desc: 'Mention admins',
  async run(ctx) {
    const a = (await members(ctx)).filter(p => p.admin).map(p => p.id)
    await ctx.sock.sendMessage(ctx.chat, { text: `📣 ${ctx.q || 'Admins'}\n${a.map(j => `@${num(j)}`).join(' ')}`, mentions: a })
  }
})
pub({ name: 'membercount', desc: 'Number of members', async run(ctx) { await ctx.reply(`👥 ${(await members(ctx)).length} members`) } })
pub({ name: 'owneroftheday', alias: ['memberoftheday'], desc: 'Random member of the day', async run(ctx) { const p = pick(await members(ctx)); await ctx.reply(`🌟 Member of the day: @${num(p.id)}`, { mentions: [p.id] }) } })
pub({ name: 'randomcouple', alias: ['couple'], desc: 'Random pair', async run(ctx) { const m = await members(ctx); need(m.length > 1, 'Not enough members.'); const a = pick(m); const b = pick(m.filter(x => x !== a)); await ctx.reply(`💑 @${num(a.id)} + @${num(b.id)}`, { mentions: [a.id, b.id] }) } })
pub({
  name: 'topmembers', alias: ['groupstats', 'active'], desc: 'Most active since bot restart',
  async run(ctx) {
    const top = [...(ctx.session.counts?.get(ctx.chat) || [])].sort((a, b) => b[1] - a[1]).slice(0, 10)
    need(top.length, 'No messages counted yet.')
    await ctx.reply('🏆 *Most active*\n' + top.map(([j, n], i) => `${i + 1}. @${num(j)} — ${n}`).join('\n'), { mentions: top.map(t => t[0]) })
  }
})
for (const [name, action] of [['approve1', 'approve'], ['reject1', 'reject']]) {
  grp({
    name, desc: `${action} one join request by number`, botAdmin: true,
    async run(ctx) {
      const n = need(ctx.q.replace(/\D/g, ''), 'Type the number.')
      const r = (await ctx.sock.groupRequestParticipantsList(ctx.chat)).find(x => num(x.phone_number || x.jid) === n)
      need(r, 'No request from that number.')
      await ctx.sock.groupRequestParticipantsUpdate(ctx.chat, [r.jid], action)
      await ctx.react('✅')
    }
  })
}
for (const [name, fn, desc] of [['membersadd', ['groupMemberAddMode', 'all_member_add'], 'Everyone can add members'], ['adminsadd', ['groupMemberAddMode', 'admin_add'], 'Only admins add members'], ['approvalon', ['groupJoinApprovalMode', 'on'], 'Require join approval'], ['approvaloff', ['groupJoinApprovalMode', 'off'], 'No join approval']]) {
  grp({ name, desc, botAdmin: true, async run(ctx) { await ctx.sock[fn[0]](ctx.chat, fn[1]); await ctx.react('✅') } })
}
