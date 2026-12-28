// Unit converters and everyday calculators
import { cmd } from '#lib/registry.js'
import { need } from '#lib/util.js'

const add = def => cmd({ cat: 'convert', ...def })
const fmt = n => Number(n.toPrecision(8)).toLocaleString('en-US', { maximumFractionDigits: 6 })
const numbers = (ctx, count, usage) => {
  const v = ctx.args.slice(0, count).map(Number)
  need(v.length === count && v.every(Number.isFinite), `Usage: ${ctx.prefix}${usage}`)
  return v
}

const PAIRS = [
  ['km', 'mi', v => v * 0.621371, v => v / 0.621371], ['m', 'ft', v => v * 3.28084, v => v / 3.28084],
  ['cm', 'inch', v => v / 2.54, v => v * 2.54], ['m', 'yard', v => v * 1.09361, v => v / 1.09361],
  ['kg', 'lb', v => v * 2.20462, v => v / 2.20462], ['g', 'oz', v => v * 0.035274, v => v / 0.035274],
  ['c', 'f', v => v * 9 / 5 + 32, v => (v - 32) * 5 / 9], ['c', 'k', v => v + 273.15, v => v - 273.15],
  ['l', 'gal', v => v * 0.264172, v => v / 0.264172], ['ml', 'cup', v => v / 236.588, v => v * 236.588],
  ['kmh', 'mph', v => v * 0.621371, v => v / 0.621371], ['kmh', 'knot', v => v * 0.539957, v => v / 0.539957],
  ['acre', 'hectare', v => v * 0.404686, v => v / 0.404686], ['marla', 'sqft', v => v * 272.25, v => v / 272.25],
  ['kanal', 'marla', v => v * 20, v => v / 20], ['tola', 'g', v => v * 11.6638, v => v / 11.6638],
  ['maund', 'kg', v => v * 37.3242, v => v / 37.3242], ['mb', 'gb', v => v / 1024, v => v * 1024],
  ['gb', 'tb', v => v / 1024, v => v * 1024], ['min', 'hour', v => v / 60, v => v * 60],
  ['day', 'hour', v => v * 24, v => v / 24], ['deg', 'rad', v => v * Math.PI / 180, v => v * 180 / Math.PI],
  ['bar', 'psi', v => v * 14.5038, v => v / 14.5038], ['kcal', 'kj', v => v * 4.184, v => v / 4.184]
]
for (const [a, b, ab, ba] of PAIRS) {
  for (const [from, to, fn] of [[a, b, ab], [b, a, ba]]) {
    add({ name: `${from}2${to}`, desc: `${from} to ${to}`, run: ctx => { const [v] = numbers(ctx, 1, `${from}2${to} 10`); return ctx.reply(`📐 ${fmt(v)} ${from} = ${fmt(fn(v))} ${to}`) } })
  }
}

add({ name: 'percent', desc: '.percent 45 60 (45 of 60)', run: ctx => { const [a, b] = numbers(ctx, 2, 'percent 45 60'); need(b, 'Cannot divide by zero.'); return ctx.reply(`${fmt(a / b * 100)}%`) } })
add({ name: 'discount', desc: '.discount 2000 15', run: ctx => { const [p, d] = numbers(ctx, 2, 'discount 2000 15'); return ctx.reply(`Save ${fmt(p * d / 100)}\nPay ${fmt(p * (1 - d / 100))}`) } })
add({ name: 'tip', desc: '.tip 3000 10', run: ctx => { const [b, t] = numbers(ctx, 2, 'tip 3000 10'); return ctx.reply(`Tip ${fmt(b * t / 100)}\nTotal ${fmt(b * (1 + t / 100))}`) } })
add({ name: 'split', desc: 'Split a bill: .split 5000 4', run: ctx => { const [b, n] = numbers(ctx, 2, 'split 5000 4'); need(n >= 1, 'At least 1 person.'); return ctx.reply(`Each pays ${fmt(b / n)}`) } })
add({ name: 'emi', alias: ['loan'], desc: '.emi amount rate% months', run: ctx => { const [p, r, n] = numbers(ctx, 3, 'emi 500000 18 24'); need(n >= 1 && r >= 0, 'Invalid values.'); const i = r / 1200; const e = i ? p * i / (1 - (1 + i) ** -n) : p / n; return ctx.reply(`Monthly: ${fmt(e)}\nTotal: ${fmt(e * n)}`) } })
add({ name: 'zakat', desc: '2.5% of zakatable wealth', run: ctx => { const [v] = numbers(ctx, 1, 'zakat 500000'); return ctx.reply(`Zakat (2.5%): ${fmt(v * 0.025)}\n_Check nisab and your case with a scholar._`) } })
add({ name: 'bmi', desc: '.bmi weightKg heightCm', run: ctx => { const [w, h] = numbers(ctx, 2, 'bmi 70 175'); need(w > 0 && h > 0, 'Invalid values.'); return ctx.reply(`BMI: ${(w / (h / 100) ** 2).toFixed(1)}\n_A rough screening number, not a diagnosis._`) } })
add({ name: 'gpa', desc: 'Average of grade points', run: ctx => { const v = ctx.args.map(Number); need(v.length && v.every(x => x >= 0 && x <= 5), 'Usage: .gpa 3.5 4 3'); return ctx.reply(`Average: ${(v.reduce((a, b) => a + b) / v.length).toFixed(2)}`) } })
add({ name: 'average', alias: ['avg'], desc: 'Average of numbers', run: ctx => { const v = ctx.args.map(Number); need(v.length && v.every(Number.isFinite), 'Usage: .average 1 2 3'); return ctx.reply(fmt(v.reduce((a, b) => a + b) / v.length)) } })
add({ name: 'daysuntil', alias: ['countdown'], desc: 'Days until YYYY-MM-DD', run: ctx => { const d = new Date(need(ctx.args[0]?.match(/^\d{4}-\d{2}-\d{2}$/)?.[0], 'Usage: .daysuntil 2027-03-10')); need(!isNaN(d), 'Invalid date.'); return ctx.reply(`📅 ${Math.ceil((d - Date.now()) / 864e5)} days`) } })
add({ name: 'roman', desc: 'Number to Roman numeral', run: ctx => { let [n] = numbers(ctx, 1, 'roman 2026'); need(Number.isInteger(n) && n > 0 && n < 4000, '1-3999 only.'); let out = ''; for (const [s, v] of [['M', 1000], ['CM', 900], ['D', 500], ['CD', 400], ['C', 100], ['XC', 90], ['L', 50], ['XL', 40], ['X', 10], ['IX', 9], ['V', 5], ['IV', 4], ['I', 1]]) while (n >= v) { out += s; n -= v } return ctx.reply(out) } })
add({ name: 'base', desc: '.base 255 10 16', run: ctx => { const [value, from, to] = ctx.args; const f = Number(from), t = Number(to); need(value && f >= 2 && f <= 36 && t >= 2 && t <= 36, 'Usage: .base 255 10 16'); const n = parseInt(value, f); need(Number.isSafeInteger(n), 'Invalid number.'); return ctx.reply(n.toString(t).toUpperCase()) } })
add({ name: 'color', desc: 'Hex to RGB: .color #1ad6f0', run: ctx => { const h = need(ctx.args[0]?.match(/^#?([0-9a-f]{6})$/i)?.[1], 'Usage: .color #1ad6f0'); return ctx.reply(`#${h}\nrgb(${[0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)).join(', ')})`) } })
