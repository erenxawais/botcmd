import { cmd } from '#lib/registry.js'
import { ffmpeg, need } from '#lib/util.js'

const find = (ctx, kinds) => need([ctx.quoted?.media, ctx.media].find(m => m && kinds.includes(m.kind)), `Reply to ${kinds.join(' or ')}.`)

for (const [name, filter, desc] of [
  ['brighten', 'eq=brightness=0.12', 'Brighter image'], ['darken', 'eq=brightness=-0.15', 'Darker image'],
  ['contrast', 'eq=contrast=1.5', 'More contrast'], ['saturate', 'eq=saturation=2', 'Vivid colours'],
  ['vignette', 'vignette', 'Vignette'], ['sketch', 'edgedetect=low=0.1:high=0.3,negate', 'Pencil sketch'],
  ['edges', 'edgedetect', 'Edge detection'], ['emboss', 'convolution=-2 -1 0 -1 1 1 0 1 2:-2 -1 0 -1 1 1 0 1 2:-2 -1 0 -1 1 1 0 1 2:-2 -1 0 -1 1 1 0 1 2', 'Emboss'],
  ['noise', 'noise=alls=25:allf=t', 'Film grain'], ['warm', 'colorbalance=rm=0.2:bm=-0.2', 'Warm tone'],
  ['cool', 'colorbalance=rm=-0.2:bm=0.2', 'Cool tone'], ['vintage', 'curves=preset=vintage', 'Vintage'],
  ['posterize', 'lutrgb=r=bitand(val\\,192):g=bitand(val\\,192):b=bitand(val\\,192)', 'Poster colours'],
  ['mirrorjoin', 'crop=iw/2:ih:0:0,split[a][b];[b]hflip[c];[a][c]hstack', 'Mirror halves'],
  ['upscale', 'scale=iw*2:ih*2:flags=lanczos,unsharp', 'Enlarge 2x'],
  ['square', 'crop=min(iw\\,ih):min(iw\\,ih)', 'Crop to square'],
  ['wasted', 'hue=s=0,eq=brightness=-0.1:contrast=1.2', 'Washed-out game-over look']
]) {
  cmd({
    name, cat: 'sticker', desc,
    async run(ctx) {
      const media = find(ctx, ['image'])
      const safe = "scale='min(1600,iw)':-2,"
      await ctx.send({ image: await ffmpeg(await media.download(), ['-vf', safe + filter, '-frames:v', '1'], 'jpg') })
    }
  })
}
for (const [name, filter, desc] of [
  ['earrape', 'acrusher=level_in=4:level_out=1:bits=8:mode=log,alimiter=limit=0.5', 'Distorted'],
  ['blown', 'acrusher=.1:1:64:0:log', 'Blown speaker'], ['smooth', 'lowpass=f=3000', 'Soft sound'],
  ['treble', 'treble=g=10', 'Treble boost'], ['squirrel', 'atempo=0.5,asetrate=65100', 'Squirrel voice'],
  ['demon', 'asetrate=44100*0.6,aresample=44100,atempo=1.4,aecho=0.8:0.9:40:0.3', 'Demon voice'],
  ['underwater', 'lowpass=f=500,volume=2', 'Underwater'], ['telephone', 'highpass=f=400,lowpass=f=3000', 'Phone call'],
  ['vibrato', 'vibrato=f=7:d=0.6', 'Vibrato'], ['tremolo', 'tremolo=f=6:d=0.8', 'Tremolo'],
  ['chorus', 'chorus=0.6:0.9:50:0.4:0.25:2', 'Chorus'], ['flanger', 'flanger', 'Flanger'],
  ['lofi', 'asetrate=44100*0.9,aresample=44100,lowpass=f=3500', 'Lo-fi'], ['slowreverb', 'atempo=0.85,aecho=0.8:0.9:80:0.35', 'Slowed + reverb'],
  ['normalize', 'loudnorm', 'Even loudness'], ['denoise', 'afftdn', 'Reduce noise'],
  ['fadein', 'afade=t=in:d=3', 'Fade in'], ['mono', 'pan=mono|c0=c0', 'Mono']
]) {
  cmd({
    name, cat: 'audio', desc,
    async run(ctx) {
      const media = find(ctx, ['audio', 'video'])
      await ctx.send({ audio: await ffmpeg(await media.download(), ['-t', '600', '-vn', '-af', filter, '-c:a', 'libmp3lame', '-b:a', '128k'], 'mp3'), mimetype: 'audio/mpeg' })
    }
  })
}
const video = (name, desc, args, extra = {}) => cmd({
  name, cat: 'audio', desc,
  async run(ctx) {
    const media = find(ctx, ['video'])
    await ctx.send({ video: await ffmpeg(await media.download(), ['-t', '180', ...args, '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p'], 'mp4'), ...extra })
  }
})
video('mutevideo', 'Remove sound from video', ['-an', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2'])
video('slowmo', 'Slow motion video', ['-an', '-vf', 'setpts=2*PTS,scale=trunc(iw/2)*2:trunc(ih/2)*2'])
video('speedvideo', 'Faster video', ['-an', '-vf', 'setpts=0.5*PTS,scale=trunc(iw/2)*2:trunc(ih/2)*2'])
video('reversevideo', 'Reverse a short video', ['-t', '15', '-an', '-vf', "scale='min(480,iw)':-2,reverse"])
cmd({
  name: 'trim', alias: ['cut'], cat: 'audio', desc: 'Cut audio: .trim start seconds',
  async run(ctx) {
    const media = find(ctx, ['audio', 'video'])
    const [start, length] = ctx.args.map(Number)
    need(start >= 0 && length > 0 && length <= 600, `Usage: ${ctx.prefix}trim 10 30`)
    await ctx.send({ audio: await ffmpeg(await media.download(), ['-ss', String(start), '-t', String(length), '-vn', '-c:a', 'libmp3lame'], 'mp3'), mimetype: 'audio/mpeg' })
  }
})
