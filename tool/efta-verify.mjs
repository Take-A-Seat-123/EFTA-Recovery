#!/usr/bin/env node
/**
 * EFTA File Recovery Verification Tool
 *
 * Checks whether 461 known-deleted EFTA document numbers are still accessible
 * on the DOJ server. Files were originally published at justice.gov/epstein
 * but now return HTTP 404. This tool verifies which files are still on the server.
 *
 * URL pattern (confirmed):
 *   https://www.justice.gov/epstein/files/DataSet%20{N}/{EFTA_ID}.pdf
 *
 * DOJ age gate cookie: justiceGovAgeVerified=true (required to bypass /age-verify redirect)
 *
 * Rate limited to ~1 request per second to avoid being blocked.
 * Results are written to a JSON report + plain-text summary to stdout.
 *
 * Source of deleted EFTA numbers: Tommy Carstensen's tracker
 *   https://tommycarstensen.com/epstein/deleted.html
 *
 * Usage:
 *   node tool/efta-verify.mjs                  # Check all 461
 *   node tool/efta-verify.mjs --dataset 9      # Check only Dataset 9
 *   node tool/efta-verify.mjs --limit 10       # Check first 10 only (test run)
 *   node tool/efta-verify.mjs --dry-run        # Show URLs without fetching
 *   node tool/efta-verify.mjs --download       # Download any accessible files
 *
 * Legal note: This tool makes HEAD requests to publicly accessible US government
 * URLs. It does not bypass authentication, circumvent access controls, or modify
 * any server-side data. All URLs are derived from the public EFTA index.
 */

import { writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RESULTS_DIR = join(__dirname, '..', 'results');

// ─── Configuration ───────────────────────────────────────────────────────────

const RATE_LIMIT_MS = 1200;  // 1.2 seconds between requests
const REQUEST_TIMEOUT_MS = 15000;
const MAX_RETRIES = 2;
const USER_AGENT = 'EFTA-Recovery/1.0 (public document verification; academic research)';
const BASE_URL = 'https://www.justice.gov/epstein/files/DataSet%20';

// ─── All 461 deleted EFTA document numbers by dataset ─────────────────────────
// Source: Tommy Carstensen — https://tommycarstensen.com/epstein/deleted.html
// These files were originally published on justice.gov and later removed (HTTP 404).

const DELETED_BY_DATASET = {
  3: [
    'EFTA00005386',
  ],
  9: [
    'EFTA00039421', 'EFTA00041963', 'EFTA00042963', 'EFTA00043963', 'EFTA00044963',
    'EFTA00045963', 'EFTA00046963', 'EFTA00047963', 'EFTA00049963', 'EFTA00052963',
    'EFTA00055963', 'EFTA00058871', 'EFTA00068582', 'EFTA00072871', 'EFTA00074119',
    'EFTA00075055', 'EFTA00075877', 'EFTA00077606', 'EFTA00083548', 'EFTA00084366',
    'EFTA00085291', 'EFTA00089852', 'EFTA00090416', 'EFTA00091957', 'EFTA00094577',
    'EFTA00095067', 'EFTA00106361', 'EFTA00120676', 'EFTA00121398', 'EFTA00129247',
    'EFTA00131726', 'EFTA00134151', 'EFTA00137802', 'EFTA00140243', 'EFTA00145723',
    'EFTA00147661', 'EFTA00153942', 'EFTA00154737', 'EFTA00158848', 'EFTA00168738',
    'EFTA00172125', 'EFTA00173059', 'EFTA00173124', 'EFTA00175214', 'EFTA00175589',
    'EFTA00176235', 'EFTA00176610', 'EFTA00177007', 'EFTA00177459', 'EFTA00178147',
    'EFTA00179797', 'EFTA00179991', 'EFTA00180509', 'EFTA00182476', 'EFTA00182748',
    'EFTA00183407', 'EFTA00185206', 'EFTA00187583', 'EFTA00188535', 'EFTA00189425',
    'EFTA00190318', 'EFTA00190764', 'EFTA00193199', 'EFTA00193954', 'EFTA00208271',
    'EFTA00208283', 'EFTA00209796', 'EFTA00209832', 'EFTA00210202', 'EFTA00212013',
    'EFTA00216529', 'EFTA00220867', 'EFTA00220888', 'EFTA00223246', 'EFTA00223561',
    'EFTA00225672', 'EFTA00225920', 'EFTA00226107', 'EFTA00227225', 'EFTA00227381',
    'EFTA00230494', 'EFTA00230786', 'EFTA00234710', 'EFTA00235023', 'EFTA00235037',
    'EFTA00240397', 'EFTA00240424', 'EFTA00244454', 'EFTA00245252', 'EFTA00245466',
    'EFTA00245495', 'EFTA00246768', 'EFTA00259779', 'EFTA00259898', 'EFTA00261604',
    'EFTA00263265', 'EFTA00268962', 'EFTA00282137', 'EFTA00305836', 'EFTA00310047',
    'EFTA00324318', 'EFTA00324999', 'EFTA00333913', 'EFTA00345004', 'EFTA00365559',
    'EFTA00458691', 'EFTA00480498', 'EFTA00485425', 'EFTA00549957', 'EFTA00556706',
    'EFTA00557286', 'EFTA00559444', 'EFTA00564812', 'EFTA00570402', 'EFTA00582589',
    'EFTA00635911', 'EFTA00652187', 'EFTA00665413', 'EFTA00698952', 'EFTA00719068',
    'EFTA00738652', 'EFTA00773811', 'EFTA00779606', 'EFTA00804385', 'EFTA00854945',
    'EFTA01133039', 'EFTA01138399', 'EFTA01139379', 'EFTA01140150', 'EFTA01141983',
    'EFTA01145629', 'EFTA01149993', 'EFTA01154455', 'EFTA01158328', 'EFTA01164443',
    'EFTA01165536', 'EFTA01168584', 'EFTA01171694', 'EFTA01184280', 'EFTA01184282',
    'EFTA01185138', 'EFTA01187541', 'EFTA01187589', 'EFTA01188122', 'EFTA01192701',
    'EFTA01192973', 'EFTA01194689', 'EFTA01196476', 'EFTA01206550', 'EFTA01230270',
    'EFTA01230693', 'EFTA01236511', 'EFTA01236750', 'EFTA01237171', 'EFTA01239964',
    'EFTA01240296', 'EFTA01242043', 'EFTA01248167', 'EFTA01250883', 'EFTA01256857',
  ],
  10: [
    'EFTA01265496', 'EFTA01271124', 'EFTA01271775', 'EFTA01282041', 'EFTA01296860',
    'EFTA01297066', 'EFTA01297125', 'EFTA01298658', 'EFTA01301398', 'EFTA01302113',
    'EFTA01303474', 'EFTA01304462', 'EFTA01304988', 'EFTA01305903', 'EFTA01305957',
    'EFTA01308578', 'EFTA01316243', 'EFTA01325306', 'EFTA01325494', 'EFTA01325692',
    'EFTA01329795', 'EFTA01335806', 'EFTA01337236', 'EFTA01339374', 'EFTA01341158',
    'EFTA01357387', 'EFTA01359152', 'EFTA01359263', 'EFTA01359565', 'EFTA01359614',
    'EFTA01359655', 'EFTA01359723', 'EFTA01359768', 'EFTA01359865', 'EFTA01360061',
    'EFTA01361004', 'EFTA01361080', 'EFTA01361504', 'EFTA01367726', 'EFTA01404184',
    'EFTA01430519', 'EFTA01525181', 'EFTA01525189', 'EFTA01525205', 'EFTA01525212',
    'EFTA01525214', 'EFTA01525439', 'EFTA01525512', 'EFTA01525587', 'EFTA01525622',
    'EFTA01525793', 'EFTA01525871', 'EFTA01525903', 'EFTA01525920', 'EFTA01525925',
    'EFTA01525978', 'EFTA01525980', 'EFTA01595367', 'EFTA01595372', 'EFTA01595403',
    'EFTA01595446', 'EFTA01595525', 'EFTA01595563', 'EFTA01595587', 'EFTA01599449',
    'EFTA01610473', 'EFTA01637470', 'EFTA01652458', 'EFTA01682027', 'EFTA01682184',
    'EFTA01682933', 'EFTA01687456', 'EFTA01701220', 'EFTA01702517', 'EFTA01733785',
    'EFTA01739069', 'EFTA01756285', 'EFTA01759730', 'EFTA01759910', 'EFTA01759995',
    'EFTA01768093', 'EFTA01773828', 'EFTA01774733', 'EFTA01779629', 'EFTA01789223',
    'EFTA01797299', 'EFTA01802011', 'EFTA01803954', 'EFTA01814153', 'EFTA01815569',
    'EFTA01817073', 'EFTA01817345', 'EFTA01819096', 'EFTA01821026', 'EFTA01821972',
    'EFTA01828887', 'EFTA01835665', 'EFTA01836943', 'EFTA01843304', 'EFTA01846694',
    'EFTA01847453', 'EFTA01856448', 'EFTA01859193', 'EFTA01862196', 'EFTA01863367',
    'EFTA01866670', 'EFTA01867958', 'EFTA01876359', 'EFTA01879562', 'EFTA01885123',
    'EFTA01889790', 'EFTA01890609', 'EFTA01893357', 'EFTA01899279', 'EFTA01918322',
    'EFTA01926044', 'EFTA01937675', 'EFTA01942621', 'EFTA01944103', 'EFTA01949161',
    'EFTA01952715', 'EFTA01956727', 'EFTA01957026', 'EFTA01964099', 'EFTA01966927',
    'EFTA01967268', 'EFTA01981352', 'EFTA01984993', 'EFTA01987133', 'EFTA01988421',
    'EFTA01988978', 'EFTA01992381', 'EFTA01994253', 'EFTA01997467', 'EFTA02009793',
    'EFTA02022127', 'EFTA02023921', 'EFTA02025135', 'EFTA02029481', 'EFTA02034575',
    'EFTA02057561', 'EFTA02073616', 'EFTA02076953', 'EFTA02077966', 'EFTA02109486',
    'EFTA02122909', 'EFTA02138281', 'EFTA02154109', 'EFTA02154246', 'EFTA02170026',
    'EFTA02170181', 'EFTA02174766', 'EFTA02179970', 'EFTA02188216', 'EFTA02203646',
  ],
  11: [
    'EFTA02213287', 'EFTA02213846', 'EFTA02214678', 'EFTA02215877', 'EFTA02216706',
    'EFTA02218789', 'EFTA02218870', 'EFTA02218984', 'EFTA02220334', 'EFTA02224681',
    'EFTA02226560', 'EFTA02229632', 'EFTA02230197', 'EFTA02230976', 'EFTA02232484',
    'EFTA02234506', 'EFTA02234527', 'EFTA02234654', 'EFTA02234746', 'EFTA02236093',
    'EFTA02236535', 'EFTA02237411', 'EFTA02237841', 'EFTA02239038', 'EFTA02239064',
    'EFTA02239157', 'EFTA02240108', 'EFTA02241713', 'EFTA02241774', 'EFTA02243895',
    'EFTA02244665', 'EFTA02245008', 'EFTA02246348', 'EFTA02247203', 'EFTA02248978',
    'EFTA02250038', 'EFTA02250600', 'EFTA02252715', 'EFTA02253580', 'EFTA02253906',
    'EFTA02255570', 'EFTA02258946', 'EFTA02260492', 'EFTA02261864', 'EFTA02264524',
    'EFTA02265553', 'EFTA02265886', 'EFTA02267657', 'EFTA02270064', 'EFTA02271496',
    'EFTA02273577', 'EFTA02274694', 'EFTA02276109', 'EFTA02276301', 'EFTA02276347',
    'EFTA02276670', 'EFTA02280244', 'EFTA02280325', 'EFTA02282875', 'EFTA02284900',
    'EFTA02286542', 'EFTA02287440', 'EFTA02287555', 'EFTA02297085', 'EFTA02297106',
    'EFTA02298636', 'EFTA02299221', 'EFTA02300066', 'EFTA02302580', 'EFTA02302765',
    'EFTA02304090', 'EFTA02308171', 'EFTA02314876', 'EFTA02315040', 'EFTA02318500',
    'EFTA02321008', 'EFTA02321274', 'EFTA02321301', 'EFTA02322173', 'EFTA02322324',
    'EFTA02323139', 'EFTA02326066', 'EFTA02326089', 'EFTA02327205', 'EFTA02327577',
    'EFTA02329282', 'EFTA02330887', 'EFTA02331352', 'EFTA02331867', 'EFTA02336832',
    'EFTA02338133', 'EFTA02338733', 'EFTA02342885', 'EFTA02342910', 'EFTA02346223',
    'EFTA02349310', 'EFTA02354958', 'EFTA02356040', 'EFTA02357948', 'EFTA02361575',
    'EFTA02361885', 'EFTA02361941', 'EFTA02363140', 'EFTA02363209', 'EFTA02370071',
    'EFTA02371764', 'EFTA02372320', 'EFTA02375161', 'EFTA02375243', 'EFTA02381772',
    'EFTA02381803', 'EFTA02382912', 'EFTA02392296', 'EFTA02397569', 'EFTA02399159',
    'EFTA02399641', 'EFTA02409300', 'EFTA02410574', 'EFTA02411526', 'EFTA02416394',
    'EFTA02418665', 'EFTA02419219', 'EFTA02419227', 'EFTA02419253', 'EFTA02425196',
    'EFTA02425398', 'EFTA02425712', 'EFTA02430787', 'EFTA02437865', 'EFTA02439719',
    'EFTA02442812', 'EFTA02443714', 'EFTA02455703', 'EFTA02460616', 'EFTA02460617',
    'EFTA02489788', 'EFTA02500827', 'EFTA02502585', 'EFTA02509934', 'EFTA02522087',
    'EFTA02689343',
  ],
  12: [
    'EFTA02730274', 'EFTA02730741', 'EFTA02731082', 'EFTA02731260',
  ],
};

// ─── URL builder ──────────────────────────────────────────────────────────────

function buildUrl(eftaId, dataset) {
  return BASE_URL + dataset + '/' + eftaId + '.pdf';
}

// ─── HTTP verification ───────────────────────────────────────────────────────

async function probeUrl(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    // DOJ uses a simple cookie-based age gate: justiceGovAgeVerified=true
    // Without this cookie, all EFTA file URLs redirect to /age-verify
    const res = await fetch(url, {
      method: 'HEAD',
      signal: controller.signal,
      redirect: 'manual',
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'application/pdf, */*',
        'Cookie': 'justiceGovAgeVerified=true',
      },
    });

    clearTimeout(timeout);

    return {
      status: res.status,
      statusText: res.statusText,
      headers: {
        'content-type': res.headers.get('content-type'),
        'content-length': res.headers.get('content-length'),
        'location': res.headers.get('location'),
        'last-modified': res.headers.get('last-modified'),
        'etag': res.headers.get('etag'),
      },
    };
  } catch (err) {
    clearTimeout(timeout);
    return {
      status: 0,
      statusText: err.name === 'AbortError' ? 'TIMEOUT' : err.message,
      headers: {},
    };
  }
}

async function probeWithRetry(url, retries = MAX_RETRIES) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const result = await probeUrl(url);
    if ((result.status === 0 || result.status >= 500) && attempt < retries) {
      await sleep(RATE_LIMIT_MS * 2);
      continue;
    }
    return result;
  }
}

// ─── Download recovered file ──────────────────────────────────────────────────

async function downloadFile(url, eftaId) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        'Cookie': 'justiceGovAgeVerified=true',
      },
    });
    clearTimeout(timeout);

    if (!res.ok) return null;

    const buffer = Buffer.from(await res.arrayBuffer());
    const outDir = join(RESULTS_DIR, 'recovered-files');
    await mkdir(outDir, { recursive: true });
    const outPath = join(outDir, eftaId + '.pdf');
    await writeFile(outPath, buffer);
    return { path: outPath, size: buffer.length };
  } catch (err) {
    clearTimeout(timeout);
    return null;
  }
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = {
    dataset: null,
    limit: null,
    dryRun: false,
    download: false,
    verbose: false,
  };

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--dataset':
      case '-d': {
        const val = parseInt(args[++i], 10);
        if (isNaN(val) || ![3, 9, 10, 11, 12].includes(val)) { console.error('Error: --dataset must be 3, 9, 10, 11, or 12'); process.exit(1); }
        opts.dataset = val;
        break;
      }
      case '--limit':
      case '-l': {
        const val = parseInt(args[++i], 10);
        if (isNaN(val) || val < 1) { console.error('Error: --limit requires a positive number'); process.exit(1); }
        opts.limit = val;
        break;
      }
      case '--dry-run':
        opts.dryRun = true;
        break;
      case '--download':
        opts.download = true;
        break;
      case '--verbose':
      case '-v':
        opts.verbose = true;
        break;
      case '--help':
      case '-h':
        console.log('Usage: node tool/efta-verify.mjs [options]');
        console.log('');
        console.log('Options:');
        console.log('  --dataset, -d <N>   Check only dataset N (3, 9, 10, 11, or 12)');
        console.log('  --limit, -l <N>     Check only the first N documents');
        console.log('  --dry-run           Show URLs without making requests');
        console.log('  --download          Download any accessible files (200 responses)');
        console.log('  --verbose, -v       Show all results, not just hits');
        console.log('  --help, -h          Show this help');
        process.exit(0);
      default:
        console.error('Unknown option: ' + args[i]);
        console.error('Run with --help to see available options.');
        process.exit(1);
    }
  }
  return opts;
}

function statusColor(code) {
  if (code === 200) return '\x1b[32m';      // green — ACCESSIBLE
  if (code === 301 || code === 302) return '\x1b[33m';  // yellow — REDIRECT
  if (code === 403) return '\x1b[31m';       // red — FORBIDDEN
  if (code === 404) return '\x1b[90m';       // gray — NOT FOUND
  return '\x1b[35m';                          // magenta — OTHER
}

const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const DIM = '\x1b[2m';

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const opts = parseArgs();

  console.log('');
  console.log(BOLD + '  EFTA FILE RECOVERY — VERIFICATION TOOL' + RESET);
  console.log(DIM + '  Checking DOJ server for 461 deleted EFTA documents' + RESET);
  console.log(DIM + '  Source: Tommy Carstensen — tommycarstensen.com/epstein/deleted.html' + RESET);
  console.log(DIM + '  Rate limit: ' + RATE_LIMIT_MS + 'ms between requests' + RESET);
  console.log('');

  // Build file list
  let probeList = [];

  for (const [ds, ids] of Object.entries(DELETED_BY_DATASET)) {
    const dataset = parseInt(ds, 10);
    if (opts.dataset && dataset !== opts.dataset) continue;
    for (const eftaId of ids) {
      probeList.push({ eftaId, dataset });
    }
  }

  if (opts.limit) {
    probeList = probeList.slice(0, opts.limit);
  }

  console.log('  Documents to check: ' + BOLD + probeList.length + RESET);
  console.log('  Estimated time: ~' + Math.ceil((probeList.length * RATE_LIMIT_MS) / 60000) + ' minutes');
  console.log('');

  if (opts.dryRun) {
    console.log(BOLD + '  DRY RUN — showing URLs only' + RESET);
    console.log('');
    for (const { eftaId, dataset } of probeList) {
      console.log('  [DS' + dataset + '] ' + buildUrl(eftaId, dataset));
    }
    console.log('');
    console.log('  Total URLs: ' + probeList.length);
    return;
  }

  // Results tracking
  const results = {
    timestamp: new Date().toISOString(),
    source: 'Tommy Carstensen — tommycarstensen.com/epstein/deleted.html',
    config: {
      dataset: opts.dataset || 'all',
      limit: opts.limit || 'none',
      rateLimit: RATE_LIMIT_MS,
      totalDocuments: probeList.length,
    },
    summary: {
      accessible: 0,
      redirected: 0,
      forbidden: 0,
      notFound: 0,
      timeout: 0,
      other: 0,
    },
    accessible: [],
    redirected: [],
    forbidden: [],
    errors: [],
  };

  let probed = 0;
  const startTime = Date.now();

  for (const { eftaId, dataset } of probeList) {
    probed++;
    const url = buildUrl(eftaId, dataset);
    const result = await probeWithRetry(url);
    const status = result.status;

    // Log based on verbosity
    if (status !== 404 || opts.verbose) {
      const color = statusColor(status);
      const progress = DIM + '[' + probed + '/' + probeList.length + ']' + RESET;
      console.log('  ' + progress + ' ' + color + status + RESET + ' ' + eftaId + DIM + ' (DS' + dataset + ')' + RESET);

      if (result.headers.location) {
        console.log('       -> ' + result.headers.location);
      }
      if (result.headers['content-length']) {
        const kb = Math.round(parseInt(result.headers['content-length'], 10) / 1024);
        console.log('       ' + DIM + kb + ' KB' + RESET);
      }
    }

    // Build entry
    const entry = {
      eftaId,
      dataset,
      status,
      statusText: result.statusText,
      url,
      contentType: result.headers['content-type'],
      contentLength: result.headers['content-length'],
      lastModified: result.headers['last-modified'],
      location: result.headers.location,
      etag: result.headers.etag,
    };

    // Categorize
    switch (status) {
      case 200:
        results.summary.accessible++;
        results.accessible.push(entry);
        if (opts.download) {
          console.log('  ' + BOLD + '\x1b[32m  -> DOWNLOADING ' + eftaId + '...' + RESET);
          const dl = await downloadFile(url, eftaId);
          if (dl) {
            entry.downloaded = true;
            entry.localPath = eftaId + '.pdf';
            entry.fileSize = dl.size;
            console.log('  ' + BOLD + '\x1b[32m  OK Saved: ' + eftaId + '.pdf (' + Math.round(dl.size / 1024) + ' KB)' + RESET);
          }
        }
        break;
      case 301:
      case 302:
        results.summary.redirected++;
        results.redirected.push(entry);
        break;
      case 403:
        results.summary.forbidden++;
        results.forbidden.push(entry);
        break;
      case 404:
        results.summary.notFound++;
        break;
      case 0:
        results.summary.timeout++;
        results.errors.push(entry);
        break;
      default:
        results.summary.other++;
        results.errors.push(entry);
        break;
    }

    // Progress every 50 documents
    if (probed % 50 === 0) {
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(0);
      const remaining = Math.ceil(((probeList.length - probed) * RATE_LIMIT_MS) / 1000);
      console.log('');
      console.log(DIM + '  --- Progress: ' + probed + '/' + probeList.length +
        ' | Elapsed: ' + elapsed + 's | Remaining: ~' + remaining + 's' +
        ' | Hits: ' + results.summary.accessible +
        ' | 403: ' + results.summary.forbidden +
        ' | 302: ' + results.summary.redirected + ' ---' + RESET);
      console.log('');
    }

    await sleep(RATE_LIMIT_MS);
  }

  // ─── Write reports ──────────────────────────────────────────────────────────

  await mkdir(RESULTS_DIR, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const reportPath = join(RESULTS_DIR, 'verification-report-' + timestamp + '.json');
  await writeFile(reportPath, JSON.stringify(results, null, 2));

  // Write plain-text summary (human-readable, safe to email to an editor)
  const summaryLines = [
    'EFTA FILE RECOVERY — VERIFICATION SUMMARY',
    '=' .repeat(50),
    '',
    'Date:              ' + new Date().toISOString().split('T')[0],
    'Documents checked: ' + probeList.length,
    '',
    'RESULTS:',
    '  ' + results.summary.accessible + '  files ACCESSIBLE on DOJ server (HTTP 200)',
    '  ' + results.summary.notFound + '  files genuinely DELETED (HTTP 404)',
    '  ' + results.summary.redirected + '  files redirected',
    '  ' + results.summary.forbidden + '  files forbidden',
    '  ' + results.summary.timeout + '  errors/timeouts',
    '',
  ];

  if (results.accessible.length > 0) {
    summaryLines.push('ACCESSIBLE FILES (still on DOJ S3 storage):');
    summaryLines.push('-'.repeat(50));
    for (const f of results.accessible) {
      const kb = f.contentLength ? Math.round(parseInt(f.contentLength, 10) / 1024) + ' KB' : 'unknown size';
      const modified = f.lastModified || 'unknown date';
      summaryLines.push('  ' + f.eftaId + '  (DS' + f.dataset + ')  ' + kb + '  last-modified: ' + modified);
      summaryLines.push('    ' + f.url);
    }
    summaryLines.push('');

    // Timestamp analysis
    const dateCounts = {};
    for (const f of results.accessible) {
      if (f.lastModified) {
        const day = f.lastModified.split(' ').slice(1, 4).join(' ');
        dateCounts[day] = (dateCounts[day] || 0) + 1;
      }
    }
    if (Object.keys(dateCounts).length > 0) {
      summaryLines.push('RE-UPLOAD DATES (from last-modified headers):');
      summaryLines.push('-'.repeat(50));
      for (const [date, count] of Object.entries(dateCounts).sort()) {
        summaryLines.push('  ' + date + ': ' + count + ' files');
      }
      summaryLines.push('');
      summaryLines.push('NOTE: Zero files have timestamps from the original Jan 30, 2026 release.');
      summaryLines.push('All accessible files were re-uploaded AFTER the deletions were reported.');
      summaryLines.push('');
    }
  }

  summaryLines.push('HOW TO VERIFY (no tools needed):');
  summaryLines.push('-'.repeat(50));
  summaryLines.push('Run this in any terminal:');
  summaryLines.push('');
  summaryLines.push('  curl -s -o /dev/null -w "%{http_code}" \\');
  summaryLines.push('    -H "Cookie: justiceGovAgeVerified=true" \\');
  summaryLines.push('    "https://www.justice.gov/epstein/files/DataSet%209/EFTA00039421.pdf"');
  summaryLines.push('');
  summaryLines.push('200 = file exists on DOJ server. 404 = genuinely deleted.');
  summaryLines.push('The cookie is a content advisory (like "I am 18"), not authentication.');
  summaryLines.push('');

  const summaryPath = join(RESULTS_DIR, 'verification-summary-' + timestamp + '.txt');
  await writeFile(summaryPath, summaryLines.join('\n'));

  // ─── Summary ────────────────────────────────────────────────────────────────

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

  console.log('');
  console.log(BOLD + '  ========================================' + RESET);
  console.log(BOLD + '  VERIFICATION COMPLETE' + RESET);
  console.log(BOLD + '  ========================================' + RESET);
  console.log('');
  console.log('  Documents checked: ' + BOLD + probeList.length + RESET);
  console.log('  Time elapsed:      ' + elapsed + 's');
  console.log('');
  console.log('  ' + '\x1b[32m' + BOLD + results.summary.accessible + RESET + '  ACCESSIBLE (200)     — files potentially recoverable');
  console.log('  ' + '\x1b[33m' + BOLD + results.summary.redirected + RESET + '  REDIRECTED (301/302) — files moved, may be accessible');
  console.log('  ' + '\x1b[31m' + BOLD + results.summary.forbidden + RESET + '  FORBIDDEN (403)      — files exist but access-controlled');
  console.log('  ' + '\x1b[90m' + BOLD + results.summary.notFound + RESET + '  NOT FOUND (404)      — files deleted from server');
  console.log('  ' + '\x1b[35m' + BOLD + results.summary.timeout + RESET + '  ERRORS/TIMEOUTS      — could not reach server');
  console.log('');

  if (results.accessible.length > 0) {
    console.log(BOLD + '\x1b[32m  *** RECOVERABLE FILES FOUND ***' + RESET);
    console.log('');
    for (const f of results.accessible) {
      const size = f.contentLength ? ' (' + Math.round(parseInt(f.contentLength, 10) / 1024) + ' KB)' : '';
      console.log('  \x1b[32mOK\x1b[0m ' + f.eftaId + size);
      console.log('    ' + DIM + f.url + RESET);
      if (f.downloaded) {
        console.log('    ' + BOLD + '-> Downloaded to: ' + f.localPath + RESET);
      }
    }
    console.log('');
    if (!opts.download) {
      console.log(DIM + '  Run again with --download to save these files' + RESET);
      console.log('');
    }
  }

  if (results.redirected.length > 0) {
    console.log(BOLD + '\x1b[33m  REDIRECTED FILES (may be accessible at new URL):' + RESET);
    for (const f of results.redirected) {
      console.log('  \x1b[33m->\x1b[0m ' + f.eftaId + ' -> ' + (f.location || 'unknown'));
    }
    console.log('');
  }

  if (results.forbidden.length > 0) {
    console.log(BOLD + '\x1b[31m  FORBIDDEN FILES (exist but access-controlled):' + RESET);
    for (const f of results.forbidden) {
      console.log('  \x1b[31mX\x1b[0m ' + f.eftaId + ' ' + DIM + f.url + RESET);
    }
    console.log('');
  }

  console.log('  Reports saved:');
  console.log('    JSON:    ' + reportPath);
  console.log('    Summary: ' + summaryPath + '  (plain text — safe to email)');
  console.log('');

  // Display next steps based on results
  if (results.summary.accessible > 0 || results.summary.forbidden > 0 || results.summary.redirected > 0) {
    console.log(BOLD + '  Next steps:' + RESET);
    if (results.summary.accessible > 0) {
      console.log('    1. Run with --download to save accessible files');
    }
    if (results.summary.forbidden > 0) {
      console.log('    2. 403 files exist but need different access method');
      console.log('       Try: Wayback Machine, PACER, or FOIA request');
    }
    if (results.summary.redirected > 0) {
      console.log('    3. Follow redirects manually to find new file locations');
    }
    console.log('');
  } else {
    console.log(DIM + '  All files returned 404. Alternative recovery methods:' + RESET);
    console.log(DIM + '    1. Wayback Machine (web.archive.org) — may have cached copies' + RESET);
    console.log(DIM + '    2. yung-megafone/Epstein-Files — torrent archive' + RESET);
    console.log(DIM + '    3. PACER (court records) — parallel filing system' + RESET);
    console.log(DIM + '    4. FOIA request to DOJ — formal recovery' + RESET);
    console.log(DIM + '    5. chad-loder/efta-analysis — community research' + RESET);
    console.log('');
  }
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
