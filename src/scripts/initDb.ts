import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pool from '../config/db.js';
import logger from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(path.dirname(__filename));

async function initializeDatabase() {
  const client = await pool.connect();
  
  try {
    logger.info('Starting database initialization...');
    
    // Read the migrations SQL file
    const migrationsPath = path.join(__dirname, 'config', 'migrations.sql');
    const migrationSQL = fs.readFileSync(migrationsPath, 'utf-8');
    
    // Execute migrations
    await client.query(migrationSQL);
    
    logger.info('✓ Database tables created successfully');
    
    // Verify tables exist
    const result = await client.query(`
      SELECT table_name FROM information_schema.tables 
      WHERE table_schema = 'public'
      ORDER BY table_name;
    `);
    
    logger.info({ tables: result.rows.map(r => r.table_name) }, 'Existing tables');
    
  } catch (err) {
    logger.error({ err }, 'Database initialization failed');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

initializeDatabase()
  .then(() => {
    logger.info('Database initialization complete');
    process.exit(0);
  })
  .catch((err) => {
    logger.error({ err }, 'Failed to initialize database');
    process.exit(1);
  });
