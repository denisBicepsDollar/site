import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdir, readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('all migrations initialize an empty database without creating a test admin', async () => {
  const root = new URL('../../drizzle/', import.meta.url);
  const dirs = (await readdir(root, {withFileTypes: true}))
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  const db = new PGlite();
  try {
    for (const dir of dirs) {
      await db.exec(await readFile(new URL(`${dir}/migration.sql`, root), 'utf8'));
    }
    const users = await db.query<{count: number}>('SELECT count(*)::int AS count FROM users.users');
    assert.equal(users.rows[0]?.count, 0);
    const columns = await db.query<{column_name: string; is_nullable: string}>(
      "SELECT column_name, is_nullable FROM information_schema.columns WHERE table_schema = 'products' AND table_name = 'products' AND column_name IN ('subcategory', 'subtype_code')",
    );
    assert.ok(columns.rows.some(row => row.column_name === 'subcategory' && row.is_nullable === 'YES'));
    assert.ok(columns.rows.some(row => row.column_name === 'subtype_code'));
    assert.equal((await db.query("SELECT to_regclass('messages.messages') AS name")).rows[0]?.name, 'messages.messages');
  } finally { await db.close(); }
});
