import { Pool } from 'pg';
import logger from '../utils/logger.js';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

pool.on('error', (err) => {
  logger.error({ err }, 'Unexpected error on idle client');
});

export async function query(text: string, params?: any[]) {
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    logger.debug({ text, params, duration }, 'Database query');
    return res;
  } catch (err) {
    logger.error({ text, params, err }, 'Database query error');
    throw err;
  }
}

export async function getClient() {
  return pool.connect();
}

export default pool;
