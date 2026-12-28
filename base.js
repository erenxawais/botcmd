// ─── Add your own commands here ────────────────────────────────────────────────
// 1. Copy one example below and change the name and code.
// 2. Push to GitHub (botcmd).
// 3. Open /botadmin and press "Update bot from GitHub and restart".
// A name that already exists stops this file from loading, so pick a new one.
import { cmd } from '#lib/registry.js'
import { need, getJSON } from '#lib/util.js'

// Simple reply
cmd({
  name: 'salam',
  cat: 'fun', // general owner group download ai sticker audio tools search islamic fun games anime economy chat personal convert
  desc: 'Greet',
  run: ctx => ctx.reply(`Wa alaikum assalam, ${ctx.pushName}!`)
})

// Command that takes text: .shout hello
cmd({
  name: 'shout',
  alias: ['loud'],
  cat: 'fun',
  desc: 'Repeat in capitals',
  run: ctx => ctx.reply(need(ctx.q, `Usage: ${ctx.prefix}shout hello`).toUpperCase())
})

// Command that calls a web API
cmd({
  name: 'myip',
  cat: 'tools',
  owner: true, // only you. Also available: group, admin, botAdmin
  desc: 'IP address of the server',
  async run(ctx) {
    const data = await getJSON('https://api.ipify.org?format=json')
    await ctx.reply(data.ip)
  }
})

// Useful things on ctx:
//   ctx.q (text after the command)   ctx.args (words)      ctx.sender   ctx.chat
//   ctx.quoted?.text                 ctx.quoted?.media     ctx.media    ctx.isGroup
//   ctx.reply('text')                ctx.react('✅')        ctx.send({ image: buffer, caption: 'x' })
