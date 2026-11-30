/**
 * USO Search Image API — manual validation runner (not a Playwright test).
 *
 * Reads every image filename directly from IMAGE_DIR, calls
 * POST /api/v1/search/image for each one, and concatenates all responses
 * into a single output file (banner-per-file, same style as
 * custom-reporter.js) for quick eyeballing before these become real
 * Playwright test cases.
 *
 * Usage:
 *   node scripts/uso-search-image-validation.js
 *   env=uat node scripts/uso-search-image-validation.js
 * 
 * ***********************************************
 *  cd ~/qa-automate-core-service
env=uat node scripts/uso-search-image-validation.js
 * ***********************************************
 */
 

const fs = require('fs');
const path = require('path');

const env = process.env.env || 'dev';
const SEARCH_IMAGE_URL = `http://core-uso-api.${env}-ngw.amaze-x.com/api/v1/search/image`;
const IMAGE_PATH_PREFIX = 'core-uso-search/test/images/real/';
const LIMIT = 10;
const DELAY_MS = 200; // small gap between requests to be polite to the API

// Local folder to read image filenames from (does not need to exist on the
// API server — only the filename is sent, as `${IMAGE_PATH_PREFIX}${filename}`).
const IMAGE_DIR = '/Users/fuji.bun/Desktop/USO/auto_test_image/images';
const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getImageFilenames(dir) {
  return fs
    .readdirSync(dir)
    .filter((name) => IMAGE_EXTENSIONS.has(path.extname(name).toLowerCase()))
    .sort();
}

async function run() {
  const filenames = getImageFilenames(IMAGE_DIR);

  console.log(`Image folder: ${IMAGE_DIR}`);
  console.log(`Target: ${SEARCH_IMAGE_URL}`);
  console.log(`Images found: ${filenames.length}\n`);

  const outputChunks = [];

  for (let i = 0; i < filenames.length; i += 1) {
    const filename = filenames[i];
    const imagePath = `${IMAGE_PATH_PREFIX}${filename}`;

    let resultText;
    try {
      const response = await fetch(SEARCH_IMAGE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_path: imagePath, limit: LIMIT }),
      });
      const statusLine = `HTTP ${response.status}`;
      const json = await response.json();
      resultText = `${statusLine}\n${JSON.stringify(json, null, 4)}`;
    } catch (err) {
      resultText = `REQUEST FAILED: ${err.message}`;
    }

    outputChunks.push(`========== ${filename} ==========\nimage_path: ${imagePath}\n${resultText}\n`);
    console.log(`[${i + 1}/${filenames.length}] done: ${filename}`);

    if (i < filenames.length - 1) {
      await sleep(DELAY_MS);
    }
  }

  const outputPath = path.join(__dirname, '..', 'uso-search-image-validation-results.txt');
  fs.writeFileSync(outputPath, outputChunks.join('\n'), 'utf-8');
  console.log(`\nSaved all ${filenames.length} results to: ${outputPath}`);
}

run();
