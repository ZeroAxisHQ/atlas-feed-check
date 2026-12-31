import { pathToFileURL } from 'node:url'

// Fictional data. ID, parent ID, event time, arrival A, arrival B.
// Example 13 is on time at A and late at B for a 5050 ms threshold.
// Row 19 has a missing parent. Never treat a missing link as a slow update.
export const sample = [
  ['11', '10',     0,    10,    20],
  ['12', '11',  1000,  1110,  1120],
  ['13', '12',  5900,  6030,  6070],
  ['14', '13', 12100, 12200, 12210],
  ['15', '14', 16900, 17100, 17100],
  ['16', '15', 18900, 19000, 19030],
  ['17', '16', 26700, 26800, 26840],
  ['19', '18', 33100, 33250, 33250],
  ['20', '19', 34100, 34200, 34220],
]

/** One order book seen by two collectors. All times are milliseconds on a common scale. */
export function check(rows, limit = 5000) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 3600000) throw Error('Invalid threshold')
  if (!Array.isArray(rows) || rows.length < 2 || rows.length > 100000) throw Error('Expected 2 to 100000 observations')
  const seen = new Set(), skew = [], crossings = []
  let previous, intervals = 0, breaks = 0, maxSource = null
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 5) throw Error('Invalid row')
    const [id, parent, source, a, b] = row
    if (![id, parent].every(k => typeof k === 'string' && /^(0|[1-9][0-9]{0,24})$/.test(k)) || id === parent || seen.has(id)) throw Error('Invalid or duplicate ID')
    if (![source,a,b].every(t => Number.isSafeInteger(t) && t >= 0) || a < source || b < source) throw Error('Invalid clock')
    seen.add(id)
    skew.push(Math.abs(a-b))
    if (previous) {
      if (source < previous[2] || a < previous[3] || b < previous[4]) throw Error('Clock reversed')
      if (parent !== previous[0]) {
        breaks++
      } else {
        intervals++
        const gap = source - previous[2]
        maxSource = Math.max(maxSource ?? 0, gap)
        const da = a - previous[2] - limit, db = b - previous[2] - limit
        if (da > 0 || db > 0) {
          const kind = gap > limit ? 'source' : da > 0 && db > 0 ? 'receipt-both' : 'receipt-one'
          crossings.push({id, kind, sourceMs:gap, lateA:Math.max(0,da), lateB:Math.max(0,db)})
        }
      }
    }
    previous = row
  }
  skew.sort((a,b) => a-b)
  return {
    thresholdMs:limit, matched:rows.length, intervals, breaks,
    receiptBoth:crossings.filter(x => x.kind === 'receipt-both').length,
    skewP95Ms:skew[Math.ceil(skew.length*0.95)-1], maxSourceMs:maxSource,
    shared:crossings.filter(x => x.lateA && x.lateB).length,
    longSource:crossings.filter(x => x.kind === 'source').length,
    oneSided:crossings.filter(x => x.kind === 'receipt-one').length, crossings
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const args = process.argv.slice(2)
    if (args.length > 1 || (args.length && !/^[1-9][0-9]{0,6}$/.test(args[0]))) throw Error('Usage: node check.mjs [threshold-ms]')
    console.log(JSON.stringify(check(sample,args.length ? Number(args[0]) : 5000),null,2))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
