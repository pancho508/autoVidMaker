import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(path.dirname(__filename));

// Load environment variables
dotenv.config();

import logger from './utils/logger.js';

logger.info('🚀 Auto Vid Maker - Autonomous YouTube Book Summary System');
logger.info('Initializing...');

// TODO: Implement pipeline runner
async function main() {
  try {
    logger.info('System initialized successfully');
  } catch (err) {
    logger.error({ err }, 'Failed to initialize system');
    process.exit(1);
  }
}

main().catch((err) => {
  logger.error({ err }, 'Unhandled error');
  process.exit(1);
});
