import config from '#config'
import { cmd } from '#lib/registry.js'
import { askAI } from '#lib/ai.js'
import { getBuffer, need } from '#lib/util.js'

const input = ctx => need([ctx.q, ctx.quoted?.text].filter(Boolean).join('\n\n'), `Usage: ${ctx.prefix}${ctx.command} <text> (or reply to a message)`)

for (const [name, alias, desc, system, provider] of [
  ['ai', ['gpt', 'ask'], 'Ask anything', ''],
  ['gemini', null, 'Ask Google Gemini', '', 'gemini'],
  ['llama', ['groq'], 'Ask Llama (Groq)', '', 'groq'],
  ['summarize', ['tldr'], 'Summarise text', 'Summarise the text in a few short points.'],
  ['grammar', null, 'Fix grammar', 'Correct the grammar and spelling. Return only the corrected text.'],
  ['code', null, 'Coding help', 'You are a coding assistant. Give working code with a short explanation.'],
  ['explain', null, 'Explain simply', 'Explain in simple words a beginner understands.'],
  ['urdu', null, 'Translate to Urdu', 'Translate into natural Urdu. Return only the translation.'],
  ['reply', null, 'Suggest a reply', 'Suggest three short replies to this message.'],
  ['poem', null, 'Write a poem', 'Write a short original poem about the topic.'],
  ['story', null, 'Write a story', 'Write a short original story about the topic.'],
  ['caption', null, 'Social media captions', 'Write five short social media captions with hashtags.']
]) {
  cmd({
    name, alias: alias || undefined, cat: 'ai', desc,
    async run(ctx) {
      const text = input(ctx)
      await ctx.react('🤖')
      await ctx.reply(await askAI(text, system, provider))
    }
  })
}

cmd({
  name: 'imagine', alias: ['img', 'aiimage'], cat: 'ai', desc: 'Generate an image (Pollinations)',
  async run(ctx) {
    need(ctx.q, `Usage: ${ctx.prefix}imagine a tiger in neon city`)
    await ctx.react('🎨')
    const key = config.pollinationsKey
    const url = key
      ? `https://gen.pollinations.ai/image/${encodeURIComponent(ctx.q.slice(0, 500))}`
      : `https://image.pollinations.ai/prompt/${encodeURIComponent(ctx.q.slice(0, 500))}?width=1024&height=1024&safe=true`
    const image = await getBuffer(url, key ? { headers: { authorization: `Bearer ${key}` } } : {})
    await ctx.send({ image, caption: ctx.q })
  }
})
