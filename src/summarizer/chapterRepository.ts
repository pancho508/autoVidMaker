import { query } from '../config/db.js';
import { Chapter } from '../models/chapter.js';
import logger from '../utils/logger.js';

export async function saveChapter(chapter: Omit<Chapter, 'id' | 'created_at' | 'updated_at'>): Promise<Chapter> {
  const { book_id, chapter_number, title, raw_text, token_count } = chapter;
  
  try {
    const result = await query(
      `INSERT INTO chapters (book_id, chapter_number, title, raw_text, token_count, status)
       VALUES ($1, $2, $3, $4, $5, 'raw')
       RETURNING *`,
      [book_id, chapter_number, title, raw_text, token_count]
    );
    
    logger.info({ chapter_id: result.rows[0].id }, 'Chapter saved');
    return result.rows[0] as Chapter;
  } catch (err) {
    logger.error({ err, book_id, chapter_number }, 'Error saving chapter');
    throw err;
  }
}

export async function saveChapters(chapters: Array<Omit<Chapter, 'id' | 'created_at' | 'updated_at'>>): Promise<Chapter[]> {
  const results: Chapter[] = [];
  
  for (const chapter of chapters) {
    try {
      const saved = await saveChapter(chapter);
      results.push(saved);
    } catch (err) {
      logger.warn({ err, chapter }, 'Error saving individual chapter');
    }
  }
  
  return results;
}

export async function getChapterById(id: string): Promise<Chapter | null> {
  const result = await query('SELECT * FROM chapters WHERE id = $1', [id]);
  return result.rows[0] || null;
}

export async function getChaptersByBookId(book_id: string): Promise<Chapter[]> {
  const result = await query(
    `SELECT * FROM chapters WHERE book_id = $1 ORDER BY chapter_number ASC`,
    [book_id]
  );
  return result.rows as Chapter[];
}

export async function getChaptersByStatus(status: string): Promise<Chapter[]> {
  const result = await query(
    `SELECT * FROM chapters WHERE status = $1 ORDER BY created_at DESC`,
    [status]
  );
  return result.rows as Chapter[];
}

export async function updateChapterStatus(id: string, status: string, summary?: string, error?: string): Promise<Chapter> {
  const result = await query(
    `UPDATE chapters SET status = $1, summary = $2, error_message = $3, updated_at = CURRENT_TIMESTAMP 
     WHERE id = $4 RETURNING *`,
    [status, summary, error, id]
  );
  
  logger.info({ chapter_id: id, status }, 'Chapter status updated');
  return result.rows[0] as Chapter;
}

export async function deleteChapter(id: string): Promise<void> {
  await query('DELETE FROM chapters WHERE id = $1', [id]);
  logger.info({ chapter_id: id }, 'Chapter deleted');
}
