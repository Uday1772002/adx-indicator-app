const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { parse } = require("csv-parse/sync");
const { calculateADX, resultsToCSV } = require("./utils/adxCalculator");

const app = express();
const PORT = 3000;

// ejs for templating
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// static files
app.use(express.static(path.join(__dirname, "public")));

// create uploads dir if not there
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

// multer config
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + "-" + file.originalname;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (path.extname(file.originalname).toLowerCase() !== ".csv") {
      return cb(new Error("Only CSV files are allowed"));
    }
    cb(null, true);
  },
});

// keep computed result in memory for download
let lastResult = null;

// routes
app.get("/", (req, res) => {
  res.render("index");
});

// upload handler - parses csv, computes adx, renders chart
app.post("/upload", upload.single("csvfile"), (req, res) => {
  if (!req.file) {
    return res.status(400).send("No file uploaded. Please select a CSV file.");
  }

  try {
    // read csv
    let raw = fs.readFileSync(req.file.path, "utf-8");

    // normalize line endings (source file uses \r)
    raw = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

    // strip BOM
    if (raw.charCodeAt(0) === 0xfeff) {
      raw = raw.slice(1);
    }

    // figure out if there's a header row
    const firstLine = raw.split("\n")[0];
    const hasHeader = firstLine.toLowerCase().includes("open");

    const records = parse(raw, {
      columns: hasHeader ? true : ["date", "Open", "High", "Low", "Close"],
      skip_empty_lines: true,
      trim: true,
    });

    // map to candle objects
    const candles = records.map((row) => {
      // csv sometimes has empty first col header
      const dateKey = Object.keys(row).find(
        (k) => k === "date" || k === "" || k === "Date" || k === "\uFEFF",
      );
      return {
        date: row[dateKey] || row["date"],
        open: parseFloat(row["Open"] || row["open"]),
        high: parseFloat(row["High"] || row["high"]),
        low: parseFloat(row["Low"] || row["low"]),
        close: parseFloat(row["Close"] || row["close"]),
      };
    });

    // calculate
    const results = calculateADX(candles);
    lastResult = results;

    // prep data for chart.js - only rows with DI values
    const chartData = {
      labels: [],
      adx: [],
      plusDI: [],
      minusDI: [],
    };

    for (const r of results) {
      if (r.plusDI14 !== null) {
        chartData.labels.push(r.date);
        chartData.plusDI.push(parseFloat(r.plusDI14.toFixed(4)));
        chartData.minusDI.push(parseFloat(r.minusDI14.toFixed(4)));
        chartData.adx.push(
          r.adx !== null ? parseFloat(r.adx.toFixed(4)) : null,
        );
      }
    }

    // cleanup uploaded file
    fs.unlinkSync(req.file.path);

    res.render("results", { chartData: JSON.stringify(chartData) });
  } catch (err) {
    console.error("Error processing file:", err);
    res.status(500).send("Error processing file: " + err.message);
  }
});

// csv download
app.get("/download", (req, res) => {
  if (!lastResult) {
    return res
      .status(400)
      .send("No data available. Please upload a file first.");
  }

  const csv = resultsToCSV(lastResult);
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", 'attachment; filename="ADX-Output.csv"');
  res.send(csv);
});

// start
app.listen(PORT, () => {
  console.log(`ADX Calculator running at http://localhost:${PORT}`);
});
