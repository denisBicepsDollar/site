import {test, after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pageMetadata} from '../src/shared/lib/seo/page-metadata';
import robots from '../src/app/robots';
import {getProductBySlug} from '../src/shared/api/api';
import {sortVariants} from '../src/entities/product/lib/sort-variants';

const originalFetch = globalThis.fetch;
after(() => {globalThis.fetch = originalFetch;});

test('static metadata has canonical, social metadata and intentional noindex option', () => {
  const metadata = pageMetadata({title:'О магазине', description:'Описание', path:'/about'});
  assert.deepEqual(metadata.alternates, {canonical:'/about'});
  assert.deepEqual(metadata.robots, {index:true, follow:true});
  assert.equal(metadata.openGraph?.url, '/about');
  assert.deepEqual(pageMetadata({title:'Корзина', description:'Описание', path:'/cart', index:false}).robots, {index:false, follow:true});
});

test('robots allows crawling cart noindex while disallowing API, and advertises sitemap', () => {
  const config = robots();
  const rules = Array.isArray(config.rules) ? config.rules[0] : config.rules;
  assert.deepEqual(rules.disallow, ['/api/']);
  assert.match(String(config.sitemap), /\/sitemap\.xml$/);
});

test('product API distinguishes missing item from upstream failures', async () => {
  globalThis.fetch = async () => new Response(null, {status:404});
  assert.deepEqual(await getProductBySlug('missing'), {data:null, isError:false});
  globalThis.fetch = async () => new Response(null, {status:500});
  assert.deepEqual(await getProductBySlug('error'), {data:null, isError:true});
  globalThis.fetch = async () => {throw new Error('offline');};
  assert.deepEqual(await getProductBySlug('error'), {data:null, isError:true});
  globalThis.fetch = async () => Response.json({name:'Монстера'});
  assert.deepEqual(await getProductBySlug('test'), {data:{name:'Монстера'}, isError:false});
});

test('the structured data default variant uses the same order as the product page', () => {
  const variants = [
    {id:'1',name:'L',price:100,stock:1},
    {id:'2',name:'S',price:250,stock:1},
    {id:'3',name:'XS',price:50,stock:0},
  ];
  assert.equal(sortVariants(variants)[0].id, '2');
});

test('sitemap excludes noindex pages and does not silently publish a partial sitemap on API errors', async () => {
  const sitemap = await readFile(new URL('../src/app/sitemap.ts', import.meta.url), 'utf8');
  for (const path of ['/about','/contact','/products']) assert.ok(sitemap.includes('`${siteUrl}' + path + '`'));
  for (const path of ['/privacy','/terms','/consent','/blog','/cart']) assert.ok(!sitemap.includes('`${siteUrl}' + path + '`'));
  assert.match(sitemap, /if \(firstPage\.isError\) throw/);
  assert.match(sitemap, /if \(nextPage\?\.isError\) throw/);
});
