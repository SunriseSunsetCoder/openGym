#!/usr/bin/env node
// Fork: turn NYC Health's MenuStat download (chain restaurant menus, 2008 to 2018) into the CSV
// openNutrition imports (npm run import:csv, --per=serving). Plain Node, no packages.
//
//   node scripts/menustat-to-csv.mjs menustat.csv menustat-opennutrition.csv
//
// Keeps each restaurant's item once, from its newest year; skips rows without calories. Columns are
// found by name, loosely, so a renamed header still works. Nutrients are per serving as MenuStat
// lists them; sodium stays in mg.
import fs from 'node:fs'
import readline from 'node:readline'

const [, , inFile, outFile] = process.argv
if (!inFile || !outFile) {
  console.error('usage: node menustat-to-csv.mjs <menustat.csv> <out.csv>')
  process.exit(1)
}

/** One CSV line into fields (quotes, doubled quotes). Returns null while a quoted field spans lines. */
export function splitCsv(line) {
  const out = []; let cur = ''; let q = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (q) {
      if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++ } else q = false }
      else cur += c
    } else if (c === '"') q = true
    else if (c === ',') { out.push(cur); cur = '' }
    else cur += c
  }
  if (q) return null
  out.push(cur)
  return out
}

const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
// Our column → the MenuStat headers it may go by, most likely first.
const WANT = {
  year: ['year', 'menu_year'],
  restaurant: ['restaurant', 'restaurant_name', 'chain'],
  item: ['item_name', 'menu_item', 'item', 'name'],
  description: ['item_description', 'description'],
  category: ['food_category', 'category'],
  servingText: ['serving_size_text', 'serving_size_household', 'serving_text'],
  serving: ['serving_size', 'serving'],
  servingUnit: ['serving_size_unit', 'serving_unit'],
  kcal: ['calories', 'energy', 'kcal'],
  fat: ['total_fat', 'fat'],
  sat: ['saturated_fat', 'sat_fat'],
  carbs: ['carbohydrates', 'total_carbohydrates', 'carbohydrate', 'carbs'],
  protein: ['protein'],
  sugar: ['sugar', 'sugars', 'total_sugars'],
  fiber: ['dietary_fiber', 'fiber', 'fibre'],
  sodium: ['sodium'],
}

export function mapColumns(header) {
  const h = header.map(norm)
  const at = {}
  for (const [k, names] of Object.entries(WANT)) {
    const i = names.map(n => h.indexOf(n)).find(i => i >= 0)
    if (i != null && i >= 0) at[k] = i
  }
  return at
}

const num = v => { const n = Number(String(v ?? '').replace(/[^0-9.\-]/g, '')); return String(v ?? '').trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null }
const title = s => String(s || '').trim().replace(/\s+/g, ' ')
const csvCell = v => (v == null ? '' : /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v))

async function main() {
  const rl = readline.createInterface({ input: fs.createReadStream(inFile), crlfDelay: Infinity })
  let header = null, at = null, pending = '', rows = 0, skipped = 0
  const best = new Map()
  for await (const raw of rl) {
    const line = pending ? pending + '\n' + raw : raw
    const f = splitCsv(line)
    if (!f) { pending = line; continue }
    pending = ''
    if (!header) {
      header = f; at = mapColumns(f)
      for (const need of ['restaurant', 'item', 'kcal']) if (at[need] == null) { console.error(`No "${need}" column in ${inFile}. Header: ${header.join(', ')}`); process.exit(1) }
      continue
    }
    rows++
    const get = k => (at[k] == null ? '' : f[at[k]] ?? '')
    const restaurant = title(get('restaurant')), item = title(get('item')), kcal = num(get('kcal'))
    if (!restaurant || !item || kcal == null) { skipped++; continue }
    const year = num(get('year')) ?? 0
    const key = norm(restaurant) + '|' + norm(item)
    const prev = best.get(key)
    if (prev && prev.year >= year) continue
    const sText = title(get('servingText'))
    const sNum = num(get('serving')), sUnit = title(get('servingUnit'))
    best.set(key, {
      year, restaurant, item,
      category: title(get('category')),
      servingName: sText || (sNum != null ? `${sNum} ${sUnit || 'g'}` : '1 item'),
      kcal, protein: num(get('protein')), carbs: num(get('carbs')), fat: num(get('fat')),
      sat: num(get('sat')), sugar: num(get('sugar')), fiber: num(get('fiber')), sodium: num(get('sodium')),
    })
  }
  const out = fs.createWriteStream(outFile)
  out.write('id,name,brand,category,serving_name,energy,protein,carbs,fat,saturated_fat,sugars,fibre,sodium\n')
  for (const [key, r] of best) {
    out.write([key.replace(/[^a-z0-9|]+/g, '-').replace(/\|/g, '--').slice(0, 120), r.item, r.restaurant, r.category, r.servingName,
      r.kcal, r.protein, r.carbs, r.fat, r.sat, r.sugar, r.fiber, r.sodium].map(csvCell).join(',') + '\n')
  }
  await new Promise(res => out.end(res))
  const chains = new Set([...best.values()].map(r => r.restaurant)).size
  console.log(`Read ${rows} rows: ${best.size} menu items from ${chains} restaurants written to ${outFile} (${skipped} rows without a name or calories skipped; older years of the same item dropped).`)
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) main()
