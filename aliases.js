// Other names people know these commands by
import { addAlias } from '#lib/registry.js'

const map = {
  menu: ['allmenu', 'fullmenu', 'mainmenu', 'commands', 'help2', 'menu2'], ping: ['speed', 'pong', 'latency'],
  alive: ['status'], botinfo: ['sysinfo', 'serverinfo', 'stats', 'system'], website: ['getpair', 'paircode', 'session'],
  channel: ['support'], mynumber: ['myid'],
  setprefix: ['prefix1'], mode: ['botmode', 'setmode'], settings: ['config', 'setting'], block: ['blockuser'], unblock: ['unblockuser'],
  setpp: ['setdp', 'fullpp'], setbio: ['updatebio'], setname: ['setmyname'], join: ['joingroup'], unlink: ['shutdown'],
  autostatus: ['autostatusview', 'autoviewstatus', 'autosw'], statusreact: ['autoreactstatus'], autoreact: ['areact', 'autoreaction'],
  antidelete: ['antidel'], alwaysonline: ['online'], autotyping: ['autotype'], autorecording: ['autorecord'], anticall: ['antillamada'],
  chatbot: ['autoreply', 'autoai'],
  kick: ['remove'], add: ['gcadd'], promote: ['makeadmin'], demote: ['removeadmin', 'dismiss'], mute: ['close', 'lockgroup', 'lockgc'],
  unmute: ['open', 'unlockgroup', 'unlockgc'], setgname: ['updategname', 'setsubject'], setgdesc: ['setdesc', 'updategdesc'],
  setgpp: ['setgrouppic', 'grouppp', 'setppgc'], linkgroup: ['link', 'linkgc', 'gclink', 'invite'], revoke: ['resetlink', 'revokelink'],
  groupinfo: ['gcinfo', 'infogroup', 'gcmetadata'], admins: ['listadmin', 'adminlist'], tagall: ['everyone', 'mentionall'], hidetag: ['htag', 'tag'],
  del: ['purge1'], warnings: ['checkwarn', 'warncount'], resetwarn: ['unwarn', 'delwarn'], requests: ['joinrequests', 'reqlist'],
  approveall: ['acceptall'], leave: ['leavegc', 'exitgroup'], antibadword: ['antiword', 'antibad'], poll: ['createpoll', 'newpoll'],
  play: ['music', 'mp3', 'ytplay'], video: ['mp4', 'ytvideo', 'playvideo'], ytmp3: ['yta', 'ytaudio'], ytmp4: ['ytv', 'ytdl'],
  tiktok: ['ttdl', 'tiktokdl'], instagram: ['igdl', 'insta'], facebook: ['fbdl', 'facebookdl'], twitter: ['twdl', 'twitterdl', 'tweetdl'],
  pinterest: ['pindl'], soundcloud: ['scdl'], yts: ['youtubesearch'], gitclone: ['githubdl'],
  ai: ['chatgpt', 'openai', 'bot'], imagine: ['aiimg', 'generate'], code: ['coding'], summarize: ['summary'],
  sticker: ['stick', 'stiker'], toimg: ['stoimg', 'toimage'], take: ['rename', 'swm'], ttp: ['attp', 'textsticker'],
  blur: ['blurimg'], grayscale: ['gray', 'grey'], enhance: ['hd'], tomp3: ['audio'], tovn: ['toptt', 'voicenote', 'vnote'],
  fast: ['speedup'], deep: ['fat'], bass: ['bassboost'], reverse: ['revaudio'], chipmunk: ['smurf'],
  url: ['catbox', 'uguu'], tts: ['texttospeech'], translate: ['trt'], tinyurl: ['shorten', 'shorturl'], calc: ['calculate'],
  fancy: ['styletext', 'textstyle'], password: ['gpass'], weather: ['climate'], wiki: ['google1'], define: ['dictionary'],
  github: ['githubstalk', 'ghprofile', 'gitinfo'], npm: ['npmstalk'], movie: ['imdb'], lyrics: ['lyric'], currency: ['exchange'],
  'c2f': ['celsius'], 'f2c': ['fahrenheit'], ayah: ['quranverse'], prayer: ['prayertime', 'salat'],
  truth: ['truthquestion'], quote: ['quotes'], coin: ['coinflip', 'flipcoin'], dice: ['dado'], '8ball': ['magic8ball', 'eightball'],
  ship: ['lovetest'], joke: ['jokes'], tictactoe: ['xo'], mathquiz: ['mathgame'], guess: ['guessnumber'],
  balance: ['money'], deposit: ['dep'], gamble: ['casino'], leaderboard: ['ranking'], transfer: ['pay'],
  channeljid: ['channelid', 'newsletterid'], mutechat: ['chatmute'], pinchat: ['pinthis'], save: ['forwardme'], approve: ['allow']
}
for (const [name, aliases] of Object.entries(map)) addAlias(name, aliases)
