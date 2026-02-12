# ADX Indicator Calculator

A Node.js web app that computes the ADX (Average Directional Index) technical indicator from OHLC candle data.

You upload a CSV, the app crunches the numbers (TR, DM, DI, DX, ADX — all using Wilder's 14-period smoothing), shows a chart, and lets you download the results.

## How to run

You need Node.js installed (v12+).

```bash
npm install
npm start
```

Then go to http://localhost:3000

## How to use

1. Upload the CSV file (Assignment1-data.csv) — you can drag and drop it
2. The results page shows the ADX / +DI / -DI chart
3. Hit "Download Output CSV" to grab the computed data

## Input format

CSV with columns: datetime, Open, High, Low, Close

```
,Open,High,Low,Close
2017-09-01 10:00:00,3079,3079,3072,3074
2017-09-01 10:10:00,3074,3074,3073,3074
...
```

## Built with

- Express + EJS
- Chart.js for the graph
- Multer for file uploads
- csv-parse

## Notes on the ADX calc

I followed the standard Wilder's method from the solution spreadsheet:

- First 14-period values are a simple sum
- After that its smoothed: `prev - (prev/14) + current`
- First ADX = avg of first 14 DX values
- Then `((prevADX * 13) + currentDX) / 14` going forward
