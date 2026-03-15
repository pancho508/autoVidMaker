import { BookMetadata } from '../models/book.js';
import { saveBooks } from './bookRepository.js';
import { discoverBestsellerBooks, discoverNonfictionBooks } from './discoverBooksGoogle.js';
import { discoverPopularBooks } from './discoverBooksOpenLibrary.js';
import logger from '../utils/logger.js';

export interface DiscoveryResult {
  discovered: number;
  saved: number;
  errors: string[];
}

async function deduplicateBooks(books: BookMetadata[]): Promise<BookMetadata[]> {
  const seen = new Set<string>();
  const unique: BookMetadata[] = [];
  
  for (const book of books) {
    // Create a unique key based on title and author
    const key = `${book.title.toLowerCase()}_${book.author.toLowerCase()}`;
    
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(book);
    }
  }
  
  return unique;
}

function rankBooks(books: BookMetadata[]): BookMetadata[] {
  return books.sort((a, b) => {
    const ratingA = a.rating || 0;
    const ratingB = b.rating || 0;
    return ratingB - ratingA;
  });
}

export async function discoverBooks(): Promise<DiscoveryResult> {
  const errors: string[] = [];
  let allBooks: BookMetadata[] = [];
  
  logger.info('Starting book discovery from multiple sources...');
  
  // Discover from Google Books
  try {
    const googleBooks = await Promise.all([
      discoverBestsellerBooks(),
      discoverNonfictionBooks(),
    ]).then(results => results.flat());
    
    allBooks.push(...googleBooks);
    logger.info({ count: googleBooks.length }, 'Discovered books from Google Books');
  } catch (err) {
    const msg = `Google Books discovery failed: ${err instanceof Error ? err.message : 'Unknown error'}`;
    logger.warn(msg);
    errors.push(msg);
  }
  
  // Discover from Open Library
  try {
    const openLibraryBooks = await discoverPopularBooks(20);
    allBooks.push(...openLibraryBooks);
    logger.info({ count: openLibraryBooks.length }, 'Discovered books from Open Library');
  } catch (err) {
    const msg = `Open Library discovery failed: ${err instanceof Error ? err.message : 'Unknown error'}`;
    logger.warn(msg);
    errors.push(msg);
  }
  
  // Deduplicate and rank
  const uniqueBooks = await deduplicateBooks(allBooks);
  const rankedBooks = rankBooks(uniqueBooks);
  
  logger.info({ total: rankedBooks.length, unique: uniqueBooks.length }, 'Books after deduplication and ranking');
  
  // Save to database
  let savedCount = 0;
  try {
    const saved = await saveBooks(rankedBooks);
    savedCount = saved.length;
    logger.info({ count: savedCount }, 'Books saved to database');
  } catch (err) {
    const msg = `Failed to save books: ${err instanceof Error ? err.message : 'Unknown error'}`;
    logger.error(msg);
    errors.push(msg);
  }
  
  return {
    discovered: allBooks.length,
    saved: savedCount,
    errors,
  };
}

export async function discoverBooksForCategories(categories: string[]): Promise<DiscoveryResult> {
  const results: BookMetadata[] = [];
  const errors: string[] = [];
  
  logger.info({ categories }, 'Discovering books for categories');
  
  for (const category of categories) {
    try {
      const books = await discoverBestsellerBooks();
      results.push(...books);
    } catch (err) {
      const msg = `Failed to discover books for category ${category}`;
      logger.warn(msg);
      errors.push(msg);
    }
  }
  
  const uniqueBooks = await deduplicateBooks(results);
  const rankedBooks = rankBooks(uniqueBooks);
  
  let savedCount = 0;
  try {
    const saved = await saveBooks(rankedBooks);
    savedCount = saved.length;
  } catch (err) {
    errors.push(`Failed to save books: ${err instanceof Error ? err.message : 'Unknown error'}`);
  }
  
  return {
    discovered: results.length,
    saved: savedCount,
    errors,
  };
}
