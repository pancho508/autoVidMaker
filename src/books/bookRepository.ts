import { query } from '../config/db.js';
import { Book, BookMetadata } from '../models/book.js';
import logger from '../utils/logger.js';

export async function saveBook(book: BookMetadata): Promise<Book> {
  const { title, author, description, source, source_id, download_url, cover_url } = book;
  
  try {
    const result = await query(
      `INSERT INTO books (title, author, description, source, source_id, download_url, cover_url, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')
       ON CONFLICT (source, source_id) DO UPDATE 
       SET updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [title, author, description, source, source_id, download_url, cover_url]
    );
    
    logger.info({ book_id: result.rows[0].id }, 'Book saved');
    return result.rows[0] as Book;
  } catch (err) {
    logger.error({ err, book }, 'Error saving book');
    throw err;
  }
}

export async function saveBooks(books: BookMetadata[]): Promise<Book[]> {
  const results: Book[] = [];
  
  for (const book of books) {
    try {
      const saved = await saveBook(book);
      results.push(saved);
    } catch (err) {
      logger.warn({ err, book }, 'Error saving individual book');
    }
  }
  
  return results;
}

export async function getBookById(id: string): Promise<Book | null> {
  const result = await query('SELECT * FROM books WHERE id = $1', [id]);
  return result.rows[0] || null;
}

export async function getBooksByStatus(status: string): Promise<Book[]> {
  const result = await query('SELECT * FROM books WHERE status = $1 ORDER BY created_at DESC', [status]);
  return result.rows as Book[];
}

export async function updateBookStatus(id: string, status: string, error?: string): Promise<Book> {
  const result = await query(
    `UPDATE books SET status = $1, error_message = $2, updated_at = CURRENT_TIMESTAMP 
     WHERE id = $3 RETURNING *`,
    [status, error, id]
  );
  
  logger.info({ book_id: id, status }, 'Book status updated');
  return result.rows[0] as Book;
}

export async function getRecentBooks(limit: number = 10): Promise<Book[]> {
  const result = await query(
    'SELECT * FROM books ORDER BY created_at DESC LIMIT $1',
    [limit]
  );
  return result.rows as Book[];
}

export async function deleteBook(id: string): Promise<void> {
  await query('DELETE FROM books WHERE id = $1', [id]);
  logger.info({ book_id: id }, 'Book deleted');
}
