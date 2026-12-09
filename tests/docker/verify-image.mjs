import assert from 'node:assert/strict';
import https from 'node:https';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const [port, resultFile] = process.argv.slice(2);
const imageUrl = (await readFile(resultFile, 'utf8')).trim();
assert.match(imageUrl, /^\/uploads\/admin-products\/[\w-]+\.png$/);
const expected = await readFile(fileURLToPath(new URL('../../apps/web/public/default-image.png', import.meta.url)));
const actual = await new Promise((resolve, reject) => {
  const request = https.get(`https://127.0.0.1:${Number(port)}${imageUrl}`, {headers: {host:'zelenyeusy.ru'}, rejectUnauthorized: false}, response => {
    const chunks = [];
    response.on('data', chunk => chunks.push(chunk));
    response.on('end', () => {
      if (response.statusCode !== 200) reject(new Error(`Image returned HTTP ${response.statusCode} after restart`));
      else resolve(Buffer.concat(chunks));
    });
  });
  request.on('error', reject);
});
assert.deepEqual(actual, expected);
console.log('Uploaded image survived API restart.');
