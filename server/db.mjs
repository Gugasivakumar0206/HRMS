import 'dotenv/config';
import mysql from 'mysql2/promise';

export const database = process.env.MYSQL_DATABASE || 'akshara_hrms_local';
if (!/^[a-zA-Z0-9_]+$/.test(database)) throw new Error('Invalid database name');
export const connectionOptions = {
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || 3316),
  user: process.env.MYSQL_USER || 'hrms_local',
  password: process.env.MYSQL_PASSWORD,
  charset: 'utf8mb4',
  timezone: 'Z',
  supportBigNumbers: true,
  bigNumberStrings: true,
};
export const pool = mysql.createPool({...connectionOptions, database, connectionLimit: 5});

export async function schema() {
  await pool.query(`CREATE TABLE IF NOT EXISTS source_rows (
    scope VARCHAR(80) NOT NULL, table_name VARCHAR(100) NOT NULL,
    row_key VARCHAR(500) NOT NULL, record_json LONGTEXT NOT NULL,
    record_hash CHAR(64) NOT NULL, source_order BIGINT NOT NULL,
    PRIMARY KEY(scope, table_name, row_key), INDEX source_order_idx(scope,table_name,source_order)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`);
  await pool.query(`CREATE TABLE IF NOT EXISTS source_tables (
    scope VARCHAR(80) NOT NULL, table_name VARCHAR(100) NOT NULL,
    definition_json LONGTEXT NOT NULL, PRIMARY KEY(scope,table_name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await pool.query(`CREATE TABLE IF NOT EXISTS migration_checks (
    scope VARCHAR(80) PRIMARY KEY, source_hash CHAR(64) NOT NULL,
    row_count BIGINT NOT NULL, verified_at DATETIME NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await pool.query(`CREATE TABLE IF NOT EXISTS app_sessions (
    token_hash CHAR(64) PRIMARY KEY, user_id BIGINT NOT NULL,
    expires_at DATETIME NOT NULL, INDEX user_idx(user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await pool.query(`CREATE TABLE IF NOT EXISTS app_events (
    id BIGINT AUTO_INCREMENT PRIMARY KEY, scope VARCHAR(80) NOT NULL,
    kind VARCHAR(80) NOT NULL, actor_id BIGINT NOT NULL,
    status VARCHAR(40) NOT NULL, payload LONGTEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX scope_kind(scope,kind,status)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
}

export async function rows(scope, table, executor = pool) {
  const [result] = await executor.execute(
    'SELECT record_json FROM source_rows WHERE scope=? AND table_name=? ORDER BY source_order',
    [scope, table],
  );
  return result.map(row => JSON.parse(row.record_json));
}

export async function rowById(scope, table, id, executor = pool) {
  const [result] = await executor.execute(
    'SELECT record_json FROM source_rows WHERE scope=? AND table_name=? AND row_key=?',
    [scope, table, JSON.stringify([Number(id)])],
  );
  return result[0] ? JSON.parse(result[0].record_json) : null;
}
