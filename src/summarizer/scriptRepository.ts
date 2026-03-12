import { query } from '../config/db.js';
import { Script, YouTubeScript } from '../models/script.js';
import logger from '../utils/logger.js';

export async function saveScript(script: Omit<Script, 'id' | 'created_at' | 'updated_at'>): Promise<Script> {
  const {
    book_id,
    content,
    hook,
    introduction,
    key_ideas,
    examples,
    lessons,
    conclusion,
    call_to_action,
    word_count,
    estimated_duration_seconds,
  } = script;
  
  try {
    const result = await query(
      `INSERT INTO scripts 
       (book_id, content, hook, introduction, key_ideas, examples, lessons, conclusion, call_to_action, word_count, estimated_duration_seconds, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'generated')
       RETURNING *`,
      [
        book_id,
        content,
        hook,
        introduction,
        key_ideas,
        examples,
        lessons,
        conclusion,
        call_to_action,
        word_count,
        estimated_duration_seconds,
      ]
    );
    
    logger.info({ script_id: result.rows[0].id }, 'Script saved');
    return result.rows[0] as Script;
  } catch (err) {
    logger.error({ err, book_id }, 'Error saving script');
    throw err;
  }
}

export async function getScriptById(id: string): Promise<Script | null> {
  const result = await query('SELECT * FROM scripts WHERE id = $1', [id]);
  return result.rows[0] || null;
}

export async function getScriptByBookId(book_id: string): Promise<Script | null> {
  const result = await query('SELECT * FROM scripts WHERE book_id = $1', [book_id]);
  return result.rows[0] || null;
}

export async function getScriptsByStatus(status: string): Promise<Script[]> {
  const result = await query(
    `SELECT * FROM scripts WHERE status = $1 ORDER BY created_at DESC`,
    [status]
  );
  return result.rows as Script[];
}

export async function updateScriptStatus(id: string, status: string, error?: string): Promise<Script> {
  const result = await query(
    `UPDATE scripts SET status = $1, error_message = $2, updated_at = CURRENT_TIMESTAMP 
     WHERE id = $3 RETURNING *`,
    [status, error, id]
  );
  
  logger.info({ script_id: id, status }, 'Script status updated');
  return result.rows[0] as Script;
}

export async function deleteScript(id: string): Promise<void> {
  await query('DELETE FROM scripts WHERE id = $1', [id]);
  logger.info({ script_id: id }, 'Script deleted');
}
