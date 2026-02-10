// adxCalculator.js
// handles the ADX computation using Wilder's smoothing (14 period)
// ref: https://www.investopedia.com/terms/a/adx.asp

const PERIOD = 14;

// true range = max of (H-L), |H-prevClose|, |L-prevClose|
function trueRange(high, low, prevClose) {
  return Math.max(
    high - low,
    Math.abs(high - prevClose),
    Math.abs(low - prevClose),
  );
}

// +DM1 calc
function plusDM(high, prevHigh, low, prevLow) {
  const upMove = high - prevHigh;
  const downMove = prevLow - low;
  if (upMove > downMove && upMove > 0) {
    return upMove;
  }
  return 0;
}

// -DM1 calc
function minusDM(high, prevHigh, low, prevLow) {
  const upMove = high - prevHigh;
  const downMove = prevLow - low;
  if (downMove > upMove && downMove > 0) {
    return downMove;
  }
  return 0;
}

// main fn - takes array of {date, open, high, low, close} candles
// and returns all the intermediate cols + final ADX
function calculateADX(candles) {
  const results = [];

  // first pass: get TR, +DM1, -DM1 for each row
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const row = {
      date: c.date,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      tr: null,
      plusDM1: null,
      minusDM1: null,
      tr14: null,
      plusDM14: null,
      minusDM14: null,
      plusDI14: null,
      minusDI14: null,
      di14Diff: null,
      di14Sum: null,
      dx: null,
      adx: null,
    };

    if (i > 0) {
      const prev = candles[i - 1];
      row.tr = trueRange(c.high, c.low, prev.close);
      row.plusDM1 = plusDM(c.high, prev.high, c.low, prev.low);
      row.minusDM1 = minusDM(c.high, prev.high, c.low, prev.low);
    }

    results.push(row);
  }

  // smoothed 14-period values
  // first one is just a simple sum of the first 14 TR/DM values

  if (results.length <= PERIOD) return results;

  let sumTR = 0,
    sumPlusDM = 0,
    sumMinusDM = 0;
  for (let i = 1; i <= PERIOD; i++) {
    sumTR += results[i].tr;
    sumPlusDM += results[i].plusDM1;
    sumMinusDM += results[i].minusDM1;
  }

  results[PERIOD].tr14 = sumTR;
  results[PERIOD].plusDM14 = sumPlusDM;
  results[PERIOD].minusDM14 = sumMinusDM;

  // after that, wilder's smoothing: prev - (prev/14) + current
  for (let i = PERIOD + 1; i < results.length; i++) {
    const prev = results[i - 1];
    results[i].tr14 = prev.tr14 - prev.tr14 / PERIOD + results[i].tr;
    results[i].plusDM14 =
      prev.plusDM14 - prev.plusDM14 / PERIOD + results[i].plusDM1;
    results[i].minusDM14 =
      prev.minusDM14 - prev.minusDM14 / PERIOD + results[i].minusDM1;
  }

  // now get +DI14, -DI14 and DX from the smoothed values
  for (let i = PERIOD; i < results.length; i++) {
    const r = results[i];
    r.plusDI14 = 100 * (r.plusDM14 / r.tr14);
    r.minusDI14 = 100 * (r.minusDM14 / r.tr14);
    r.di14Diff = Math.abs(r.plusDI14 - r.minusDI14);
    r.di14Sum = r.plusDI14 + r.minusDI14;
    r.dx = 100 * (r.di14Diff / r.di14Sum);
  }

  // ADX - first value is avg of first 14 DX values
  // starts at index 2*PERIOD - 1 (row 29 in the spreadsheet)

  const adxStart = 2 * PERIOD - 1;
  if (results.length <= adxStart) return results;

  let sumDX = 0;
  for (let i = PERIOD; i <= adxStart; i++) {
    sumDX += results[i].dx;
  }
  results[adxStart].adx = sumDX / PERIOD;

  // rest of ADX uses smoothing: ((prevADX * 13) + currentDX) / 14
  for (let i = adxStart + 1; i < results.length; i++) {
    results[i].adx =
      (results[i - 1].adx * (PERIOD - 1) + results[i].dx) / PERIOD;
  }

  return results;
}

// converts the results array to a downloadable CSV string
function resultsToCSV(results) {
  const headers = [
    "Date",
    "Open",
    "High",
    "Low",
    "Close",
    "TR",
    "+DM 1",
    "-DM 1",
    "TR14",
    "+DM14",
    "-DM14",
    "+DI14",
    "-DI14",
    "DI 14 Diff",
    "DI 14 Sum",
    "DX",
    "ADX",
  ];

  let csv = headers.join(",") + "\n";

  for (const r of results) {
    const row = [
      r.date,
      r.open,
      r.high,
      r.low,
      r.close,
      r.tr !== null ? r.tr : "",
      r.plusDM1 !== null ? r.plusDM1 : "",
      r.minusDM1 !== null ? r.minusDM1 : "",
      r.tr14 !== null ? r.tr14 : "",
      r.plusDM14 !== null ? r.plusDM14 : "",
      r.minusDM14 !== null ? r.minusDM14 : "",
      r.plusDI14 !== null ? r.plusDI14 : "",
      r.minusDI14 !== null ? r.minusDI14 : "",
      r.di14Diff !== null ? r.di14Diff : "",
      r.di14Sum !== null ? r.di14Sum : "",
      r.dx !== null ? r.dx : "",
      r.adx !== null ? r.adx : "",
    ];
    csv += row.join(",") + "\n";
  }

  return csv;
}

module.exports = { calculateADX, resultsToCSV };
