import { cmd } from '#lib/registry.js'
import { ffmpeg, toSticker, tagSticker, need, getBuffer, UserError } from '#lib/util.js'
import config from '#config'

const pickMedia = (ctx, kinds, hint) => {
  const media = [ctx.quoted?.media, ctx.media].find(m => m && kinds.includes(m.kind))
  return need(media, hint || `Reply to ${kinds.join(' or ')} with ${ctx.prefix}${ctx.command}`)
}

for (const [name, alias, mode, desc] of [
  ['sticker', ['s'], 'fit', 'Image/video to sticker'],
  ['crop', null, 'crop', 'Square cropped sticker'],
  ['circle', null, 'circle', 'Round sticker']
]) {
  cmd({
    name, alias: alias || undefined, cat: 'sticker', desc,
    async run(ctx) {
      const media = pickMedia(ctx, ['image', 'video'])
      const video = media.kind === 'video' || media.mime.includes('gif')
      await ctx.send({ sticker: await toSticker(await media.download(), { video, mode }) })
    }
  })
}
cmd({
  name: 'take', alias: ['steal', 'wm'], cat: 'sticker', desc: 'Rename a sticker: .take pack|author',
  async run(ctx) {
    const media = pickMedia(ctx, ['sticker'])
    const [pack, author] = (ctx.q || ctx.pushName).split('|')
    await ctx.send({ sticker: await tagSticker(await media.download(), pack, author || config.ownerName) })
  }
})
cmd({
  name: 'toimg', alias: ['photo'], cat: 'sticker', desc: 'Sticker to image',
  async run(ctx) {
    const media = pickMedia(ctx, ['sticker'])
    if (media.animated) throw new UserError('Animated stickers cannot be converted yet.')
    await ctx.send({ image: await ffmpeg(await media.download(), ['-frames:v', '1'], 'png') })
  }
})
for (const [name, filter, desc] of [
  ['blur', 'boxblur=8:2', 'Blur image'],
  ['grayscale', 'hue=s=0', 'Black and white'],
  ['invert', 'negate', 'Invert colours'],
  ['sepia', 'colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131', 'Sepia tone'],
  ['flip', 'vflip', 'Flip vertically'],
  ['mirror', 'hflip', 'Mirror image'],
  ['rotate', 'transpose=1', 'Rotate 90°'],
  ['pixelate', 'scale=iw/12:-1,scale=iw*12:-1:flags=neighbor', 'Pixelate'],
  ['enhance', 'unsharp=5:5:0.8,eq=contrast=1.08:saturation=1.15', 'Sharpen and boost colours']
]) {
  cmd({
    name, cat: 'sticker', desc,
    async run(ctx) {
      const media = pickMedia(ctx, ['image'])
      await ctx.send({ image: await ffmpeg(await media.download(), ['-vf', filter, '-frames:v', '1'], 'jpg') })
    }
  })
}
cmd({
  name: 'getpp', cat: 'sticker', desc: 'Get a profile picture',
  async run(ctx) {
    const who = ctx.mentions[0] || ctx.quoted?.sender || (ctx.isGroup ? ctx.chat : ctx.sender)
    const url = await ctx.sock.profilePictureUrl(who, 'image').catch(() => null)
    if (!url) throw new UserError('No visible profile picture.')
    await ctx.send({ image: await getBuffer(url) })
  }
})

const audio = (name, filter, desc) => cmd({
  name, cat: 'audio', desc,
  async run(ctx) {
    const media = pickMedia(ctx, ['audio', 'video'])
    const out = await ffmpeg(await media.download(), ['-vn', '-af', filter, '-c:a', 'libmp3lame', '-b:a', '128k'], 'mp3')
    await ctx.send({ audio: out, mimetype: 'audio/mpeg' })
  }
})
audio('bass', 'bass=g=15', 'Bass boost')
audio('nightcore', 'asetrate=44100*1.25,aresample=44100', 'Nightcore')
audio('slow', 'atempo=0.8', 'Slow down')
audio('fast', 'atempo=1.3', 'Speed up')
audio('deep', 'asetrate=44100*0.75,aresample=44100,atempo=1.33', 'Deep voice')
audio('chipmunk', 'asetrate=44100*1.5,aresample=44100,atempo=0.75', 'Chipmunk voice')
audio('robot', "afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size=512:overlap=0.75", 'Robot voice')
audio('reverse', 'areverse', 'Reverse audio')
audio('echo', 'aecho=0.8:0.88:60:0.4', 'Echo')
audio('louder', 'volume=2', 'Louder')
audio('8d', 'apulsator=hz=0.09', '8D effect')

cmd({
  name: 'tomp3', alias: ['toaudio'], cat: 'audio', desc: 'Video to mp3',
  async run(ctx) {
    const media = pickMedia(ctx, ['video', 'audio'])
    await ctx.send({ audio: await ffmpeg(await media.download(), ['-vn', '-c:a', 'libmp3lame', '-b:a', '128k'], 'mp3'), mimetype: 'audio/mpeg' })
  }
})
cmd({
  name: 'tovn', alias: ['ptt'], cat: 'audio', desc: 'Audio to voice note',
  async run(ctx) {
    const media = pickMedia(ctx, ['audio', 'video'])
    await ctx.send({ audio: await ffmpeg(await media.download(), ['-vn', '-c:a', 'libopus', '-ac', '1', '-b:a', '64k'], 'ogg'), mimetype: 'audio/ogg; codecs=opus', ptt: true })
  }
})
cmd({
  name: 'tomp4', cat: 'audio', desc: 'GIF/video to mp4',
  async run(ctx) {
    const media = pickMedia(ctx, ['video'])
    await ctx.send({ video: await ffmpeg(await media.download(), ['-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-movflags', '+faststart'], 'mp4') })
  }
})
cmd({
  name: 'compress', cat: 'audio', desc: 'Make a video smaller',
  async run(ctx) {
    const media = pickMedia(ctx, ['video'])
    await ctx.send({ video: await ffmpeg(await media.download(), ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '32', '-vf', "scale='min(640,iw)':-2", '-c:a', 'aac', '-b:a', '96k'], 'mp4') })
  }
})
cmd({
  name: 'togif', cat: 'audio', desc: 'Video as looping GIF',
  async run(ctx) {
    const media = pickMedia(ctx, ['video'])
    await ctx.send({ video: await ffmpeg(await media.download(), ['-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2'], 'mp4'), gifPlayback: true })
  }
})
