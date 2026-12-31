# ATLAS feed check

**When is a quote late?** Two WebSocket clients can receive the same book update and disagree about whether the quote expired. This small, offline ZeroAxis example lets you change the deadline and see why.

[Explore the recorded BTC example in ZeroAxis](https://zeroaxis.arcane-petal-0222.chatgpt.site/timing#btc-20261231-5050-03) · [Open the dashboard](https://zeroaxis.arcane-petal-0222.chatgpt.site/)

The nine observations in this repository are synthetic. The web replay shows a separate historical study. Neither supplies a trading signal or measures the current health of ATLAS.

## Run locally

Use Node.js 22 or later. No installation, account, wallet or network request is needed after download.

```sh
node check.mjs 5050
node --test check.test.mjs
```

## Read the result

For update `13`, the prior book timestamp is 1,000 ms. With a 5,050 ms lifetime, the previous quote expires at 6,050 ms.

| Event | Clock (ms) | Age of the previous quote (ms) | Result |
| --- | ---: | ---: | --- |
| New book update | 5,900 | 4,900 | Inside the deadline |
| Client A receives it | 6,030 | 5,030 | 20 ms early |
| Client B receives it | 6,070 | 5,070 | 20 ms late |

Try `node check.mjs 5000` and `node check.mjs 5100`. The update stays the same. Both clients miss the first deadline and both meet the second.

## Use your own observations locally

Import `check(rows, thresholdMs)` from [check.mjs](./check.mjs). Match the same market and update IDs across collectors before calling it. Each row has five fields in this order.

```js
import { check } from './check.mjs'

const rows = [
  ['11', '10',    0,   10,   20],
  ['12', '11', 1000, 1110, 1120],
  ['13', '12', 5900, 6030, 6070],
]
console.log(check(rows, 5050).crossings)
```

Use decimal strings for update ID and parent ID, followed by integer milliseconds for source time, receipt A and receipt B. All clocks must share a time base. Supply 2 to 100,000 rows, in order. A parent mismatch increments `breaks` and excludes that pair. An exact tie meets the deadline.

- `source` means the next recorded book time itself passed the deadline.
- `receipt-both` means the book time was within the limit and both receipts arrived late.
- `receipt-one` means only one client missed the deadline.
- `shared` includes the first two categories. `skewP95Ms` is the nearest-rank 95th percentile of absolute receipt differences over matched rows.

A long book interval can reflect a quiet market. Clock error, network transit and local scheduling can each affect receipt times. This comparison alone cannot establish packet loss, a specific cause or an exchange outage. Keep private captures out of commits and issues.

ZeroAxis is an independent developer project. It is not affiliated with or endorsed by LayerZero.
