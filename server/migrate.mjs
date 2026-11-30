import fs from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createInterface} from 'node:readline';
import {createHash} from 'node:crypto';
import {pool, schema} from './db.mjs';

const directory = new URL('../migration/', import.meta.url);
const manifest = JSON.parse(await fs.readFile(new URL('manifest.json', directory), 'utf8'));
await schema();
const result = [];

for (const source of manifest) {
  const file = new URL(source.file, directory);
  const actualHash = createHash('sha256').update(await fs.readFile(file)).digest('hex');
  if (actualHash !== source.file_sha256) throw new Error('Snapshot file changed for ' + source.scope);
  const [checks] = await pool.execute('SELECT source_hash FROM migration_checks WHERE scope=?', [source.scope]);
  const existing = checks[0]?.source_hash;
  if (existing && existing !== actualHash) throw new Error('A different snapshot is already imported for ' + source.scope);

  const connection = await pool.getConnection();
  let count = 0;
  try {
    await connection.beginTransaction();
    let batch = [];
    const flush = async () => {
      if (!batch.length) return;
      const placeholders = batch.map(() => '(?,?,?,?,?,?)').join(',');
      await connection.query(
        'INSERT IGNORE INTO source_rows(scope,table_name,row_key,record_json,record_hash,source_order) VALUES ' + placeholders,
        batch.flat(),
      );
      batch = [];
    };
    for await (const line of createInterface({input: createReadStream(file), crlfDelay: Infinity})) {
      if (!line) continue;
      const row = JSON.parse(line);
      const hash = createHash('sha256').update(row.json).digest('hex');
      if (hash !== row.hash || row.scope !== source.scope) throw new Error('Invalid snapshot row');
      batch.push([row.scope, row.table, row.key, row.json, row.hash, count++]);
      if (batch.length === 200) await flush();
    }
    await flush();
    for (const table of source.tables) {
      await connection.execute('INSERT INTO source_tables(scope,table_name,definition_json) VALUES(?,?,?) ON DUPLICATE KEY UPDATE definition_json=VALUES(definition_json)', [source.scope, table.name, JSON.stringify(table)]);
      const [records] = await connection.execute('SELECT row_key,record_json,record_hash FROM source_rows WHERE scope=? AND table_name=? ORDER BY source_order', [source.scope, table.name]);
      if (records.length !== table.count) throw new Error('Count mismatch ' + source.scope + '/' + table.name);
      const digest = createHash('sha256');
      for (const row of records) {
        if (createHash('sha256').update(row.record_json).digest('hex') !== row.record_hash) throw new Error('Row value changed');
        digest.update(row.row_key + '|' + row.record_hash + '\n');
      }
      if (digest.digest('hex') !== table.sha256) throw new Error('Value checksum mismatch ' + table.name);
    }
    await connection.execute('INSERT INTO migration_checks(scope,source_hash,row_count,verified_at) VALUES(?,?,?,UTC_TIMESTAMP()) ON DUPLICATE KEY UPDATE verified_at=UTC_TIMESTAMP()', [source.scope, actualHash, count]);
    await connection.commit();
    result.push({scope: source.scope, rows: count, tables: source.tables.length, verified: true});
    console.log(source.scope + ': ' + count + ' rows verified');
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
await fs.writeFile(new URL('verified.json', directory), JSON.stringify({verifiedAt: new Date().toISOString(), databases: result}, null, 2));
await pool.end();
