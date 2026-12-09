// Password is read from stdin, not arguments or environment. Refuses to change an existing user.
import bcrypt from 'bcrypt';
import pg from 'pg';

const username = process.argv[2]?.trim();
if (!username || username.length > 100 || !process.env.CONNECTION_STRING) {
  console.error('Usage: provide a username argument and password on stdin; CONNECTION_STRING is required.');
  process.exit(1);
}
let password = '';
for await (const chunk of process.stdin) {
  password += chunk;
  if (password.length > 1024) throw new Error('Input is too long');
}
password = password.replace(/\r?\n$/, '');
if (password.length < 12 || Buffer.byteLength(password, 'utf8') > 72 || /[\r\n]/.test(password)) {
  console.error('Password must be at least 12 characters and at most 72 UTF-8 bytes, without newlines.');
  process.exit(1);
}
const pool = new pg.Pool({connectionString: process.env.CONNECTION_STRING});
try {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Serializes this script; production should have a unique username constraint too.
    await client.query("SELECT pg_advisory_xact_lock(hashtext('create-admin'))");
    const existing = await client.query('SELECT 1 FROM users.users WHERE username = $1', [username]);
    if (existing.rowCount) throw new Error('User already exists; no changes made.');
    const hash = await bcrypt.hash(password, 12);
    await client.query('INSERT INTO users.users (username, password_hash) VALUES ($1, $2)', [username, hash]);
    await client.query('COMMIT');
    console.log('Administrator created.');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
} finally { await pool.end(); }
