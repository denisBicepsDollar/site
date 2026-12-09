// Local-only self-signed certificate in an isolated smoke environment.
import assert from 'node:assert/strict';
import https from 'node:https';
import http from 'node:http';
import {readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const [httpPort, httpsPort] = process.argv.slice(2).map(Number);
assert.ok(httpPort > 0 && httpsPort > 0, 'Expected HTTP and HTTPS port arguments');
const admin = 'admin.zelenyeusy.ru', web = 'zelenyeusy.ru';
const base = `https://127.0.0.1:${httpsPort}`;
const agent = new https.Agent({rejectUnauthorized: false}); // Test certificate only.
const jsonHeaders = {'content-type': 'application/json'};
async function req(host, path, {method = 'GET', headers = {}, body} = {}) {
  const data = typeof body === 'string' ? Buffer.from(body) : body;
  return new Promise((resolve, reject) => {
    const request = https.request(`${base}${path}`, {method, agent, headers: {host, ...headers, ...(data ? {'content-length': data.length} : {})}}, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => {
        const raw = Buffer.concat(chunks);
        const value = response.headers['content-type']?.includes('json') ? JSON.parse(raw.toString()) : raw;
        console.log(`${method} ${host}${path}: ${response.statusCode}`);
        resolve({status: response.statusCode, headers: response.headers, body: value});
      });
    });
    request.on('error', reject);
    if (data) request.write(data);
    request.end();
  });
}
const requestJson = (host, path, method, body, cookie) => req(host, path, {method, headers: {...jsonHeaders, ...(cookie ? {cookie} : {})}, body: JSON.stringify(body)});
const redirect = await new Promise((resolve, reject) => {
  const request = http.get({host: '127.0.0.1', port: httpPort, path: '/products', headers: {host: web}}, response => {response.resume(); resolve(response);});
  request.on('error', reject);
});
assert.equal(redirect.statusCode, 301);
assert.equal(redirect.headers.location, 'https://zelenyeusy.ru/products');
assert.equal((await req(web, '/privacy')).status, 200);
assert.equal((await req(admin, '/login')).status, 200);
assert.equal((await req(admin, '/api/v1/admin/products')).status, 401);
let res = await requestJson(admin, '/auth/v1/login', 'POST', {username: 'smoke-admin', password: 'smoke-test-password-123'});
assert.equal(res.status, 200);
const setCookie = res.headers['set-cookie']?.[0] ?? '';
assert.match(setCookie, /HttpOnly/i); assert.match(setCookie, /Secure/i); assert.match(setCookie, /SameSite=Lax/i);
const cookie = setCookie.split(';')[0];
assert.equal((await req(admin, '/auth/v1/validation', {headers: {cookie}})).status, 200);
const image = await readFile(fileURLToPath(new URL('../../apps/web/public/default-image.png', import.meta.url)));
const boundary = 'smoke-boundary-9f31';
const multipart = Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="image"; filename="test.png"\r\nContent-Type: image/png\r\n\r\n`), image, Buffer.from(`\r\n--${boundary}--\r\n`)]);
res = await req(admin, '/api/v1/admin/products/images', {method: 'POST', headers: {cookie, 'content-type': `multipart/form-data; boundary=${boundary}`}, body: multipart});
assert.equal(res.status, 201); const imageUrl = res.body.url;
assert.match(imageUrl, /^\/uploads\/admin-products\//);
if (process.env.SMOKE_RESULT_FILE) await writeFile(process.env.SMOKE_RESULT_FILE, imageUrl, {mode: 0o600});
res = await req(web, imageUrl); assert.equal(res.status, 200); assert.deepEqual(res.body, image);
res = await requestJson(admin, '/api/v1/admin/products', 'POST', {name:'Тестовый фикус', category:'indoor', type:'ficus', subtypeCode:'benjamin', status:'active', price:100, previewImage:imageUrl, variants:[{name:'D9', price:100, stock:5, images:[imageUrl], previewImage:imageUrl}]}, cookie);
assert.equal(res.status, 201, JSON.stringify(res.body)); const product = res.body.data;
assert.equal(product.sku, 'FIC-BEN-001');
res = await req(web, '/api/products'); assert.equal(res.status, 200); assert.ok(res.body.data.some(p => p.id === product.id));
res = await req(web, `/product/${product.slug}`); assert.equal(res.status, 200); assert.match(res.body.toString(), /Тестовый фикус/);
res = await req(admin, `/api/v1/admin/products/${product.id}`, {headers: {cookie}}); assert.equal(res.status, 200); const variant = res.body.data.productVariantsInProducts[0]; assert.ok(variant.id);
res = await requestJson(web, '/api/contacts', 'POST', {name:'Тест', email:'example@example.com', message:'Проверка nginx и API'}); assert.equal(res.status, 201);
res = await req(admin, '/api/v1/admin/messages', {headers:{cookie}}); assert.equal(res.status, 200); assert.ok(res.body.data.some(item => item.message === 'Проверка nginx и API'));
res = await requestJson(web, '/api/orders', 'POST', {customer:{firstName:'Иван',lastName:'Тестов',phone:'89991112233',email:'example@example.com'},delivery:{method:'pickup'},payment:{method:'email_confirmation'},items:[{variantId:variant.id,quantity:2}]});
assert.equal(res.status, 201, JSON.stringify(res.body)); assert.equal(res.body.productsTotal, 200);
res = await req(admin, '/api/v1/admin/orders', {headers:{cookie}}); assert.equal(res.status, 200); assert.ok(res.body.data.length);
res = await req(admin, '/auth/v1/logout', {method:'POST',headers:{cookie}}); assert.equal(res.status, 200);
console.log('HTTP routing smoke test passed.');
