#!/usr/bin/env node
/**
 * Builds the full airport index from the OurAirports open data set
 * (https://ourairports.com/data/, released into the public domain) and writes
 * it to src/data/airports.json, replacing the small seed list in the repo.
 *
 *   npm run airports:build
 *
 * Kept: large and medium airports that have a four-character ICAO code and
 * either scheduled service or "large_airport" status. Re-run it whenever you
 * want fresher data. Needs network access and Node 20+.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE_URL = 'https://davidmegginson.github.io/ourairports-data/airports.csv';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputPath = resolve(root, 'src/data/airports.json');
const cachePath = resolve(root, 'scripts/.cache/airports.csv');

const TYPE_CODES = { large_airport: 'L', medium_airport: 'M' };
const ICAO_PATTERN = /^[A-Z0-9]{4}$/;
const IATA_PATTERN = /^[A-Z0-9]{3}$/;

/** Minimal RFC 4180 CSV parser (quoted fields, escaped quotes, CRLF). */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field);
      field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else {
      field += char;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

async function loadCsv() {
  if (process.argv.includes('--cached')) {
    return readFile(cachePath, 'utf8');
  }
  console.log(`Downloading ${SOURCE_URL}`);
  const response = await fetch(SOURCE_URL, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`Download failed with HTTP ${response.status}`);
  const text = await response.text();
  await mkdir(dirname(cachePath), { recursive: true });
  await writeFile(cachePath, text);
  return text;
}

function build(csv) {
  const [header, ...rows] = parseCsv(csv);
  if (!header) throw new Error('The CSV is empty');
  const column = (name) => {
    const index = header.indexOf(name);
    return index === -1 ? null : index;
  };
  const required = ['ident', 'type', 'name', 'latitude_deg', 'longitude_deg', 'iso_country'];
  for (const name of required) {
    if (column(name) === null) throw new Error(`The CSV has no "${name}" column: the format may have changed`);
  }
  const at = (row, name) => {
    const index = column(name);
    return index === null ? '' : (row[index] ?? '').trim();
  };

  const seen = new Set();
  const airports = [];
  for (const row of rows) {
    const typeCode = TYPE_CODES[at(row, 'type')];
    if (!typeCode) continue;
    if (typeCode === 'M' && at(row, 'scheduled_service') !== 'yes') continue;

    // Newer files carry icao_code; older ones only gps_code / ident.
    const icao = [at(row, 'icao_code'), at(row, 'gps_code'), at(row, 'ident')]
      .map((code) => code.toUpperCase())
      .find((code) => ICAO_PATTERN.test(code));
    if (!icao || seen.has(icao)) continue;

    const latitude = Number(at(row, 'latitude_deg'));
    const longitude = Number(at(row, 'longitude_deg'));
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
    if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) continue;

    const name = at(row, 'name');
    if (!name) continue;
    const iata = at(row, 'iata_code').toUpperCase();
    const elevation = at(row, 'elevation_ft');
    const elevationFt = elevation === '' ? null : Number(elevation);

    seen.add(icao);
    airports.push([
      icao,
      IATA_PATTERN.test(iata) ? iata : null,
      name,
      at(row, 'municipality') || null,
      at(row, 'iso_country').toUpperCase(),
      Number(latitude.toFixed(5)),
      Number(longitude.toFixed(5)),
      Number.isFinite(elevationFt) ? Math.round(elevationFt) : null,
      typeCode,
    ]);
  }

  // Large airports first, then by name, so default lists lead with hubs.
  airports.sort((a, b) => (a[8] === b[8] ? String(a[2]).localeCompare(String(b[2])) : a[8] === 'L' ? -1 : 1));
  return airports;
}

try {
  const airports = build(await loadCsv());
  if (airports.length < 500) {
    throw new Error(`Only ${airports.length} airports passed the filters. Refusing to overwrite the index.`);
  }
  const output = {
    source: 'ourairports',
    generatedAt: new Date().toISOString(),
    columns: ['icao', 'iata', 'name', 'city', 'country', 'latitude', 'longitude', 'elevationFt', 'type'],
    airports,
  };
  // One airport per line keeps the file diff-friendly.
  const body = airports.map((airport) => `    ${JSON.stringify(airport)}`).join(',\n');
  const json = `{\n  "source": ${JSON.stringify(output.source)},\n  "generatedAt": ${JSON.stringify(output.generatedAt)},\n  "columns": ${JSON.stringify(output.columns)},\n  "airports": [\n${body}\n  ]\n}\n`;
  await writeFile(outputPath, json);
  const large = airports.filter((airport) => airport[8] === 'L').length;
  console.log(`Wrote ${airports.length} airports (${large} large) to src/data/airports.json`);
} catch (error) {
  console.error(`airports:build failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
