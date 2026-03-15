import axios from 'axios';
import { BookMetadata } from '../models/book.js';
import logger from '../utils/logger.js';

const OPEN_LIBRARY_API = 'https://openlibrary.org/api/books';
const OPEN_LIBRARY_SEARCH = 'https://openlibrary.org/search.json';

interface OpenLibraryBook {
  key: string;
  title: string;
  author_name?: string[];
  first_publish_year?: number;
  isbn?: string[];
  cover_i?: number;
  ratings_average?: number;
  ratings_count?: number;
  first_edition_key?: string;
}

interface OpenLibrarySearchResponse {
  docs: OpenLibraryBook[];
  numFound: number;
}

export async function discoverBooksOpenLibrary(
  query: string = 'bestseller',
  maxResults: number = 10
): Promise<BookMetadata[]> {
  try {
    logger.info({ query, maxResults }, 'Discovering books from Open Library');
    
    const response = await axios.get<OpenLibrarySearchResponse>(OPEN_LIBRARY_SEARCH, {
      params: {
        title: query,
        limit: maxResults,
        sort: 'rating',
      },
      timeout: 10000,
    });
    
    if (!response.data.docs || response.data.docs.length === 0) {
      logger.warn({ query }, 'No books found from Open Library');
      return [];
    }
    
    const books: BookMetadata[] = response.data.docs
      .map((book: OpenLibraryBook) => {
        const coverId = book.cover_i;
        const coverUrl = coverId ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg` : undefined;
        
        return {
          title: book.title,
          author: book.author_name?.[0] || 'Unknown',
          description: `First published: ${book.first_publish_year || 'Unknown'}`,
          source: 'open_library',
          source_id: book.key.replace('/books/', ''),
          download_url: `https://openlibrary.org${book.key}`,
          cover_url: coverUrl,
          rating: book.ratings_average,
          publication_date: book.first_publish_year?.toString(),
        };
      })
      .filter((book: BookMetadata) => book.title);
    
    logger.info({ count: books.length }, 'Open Library books discovered');
    return books;
  } catch (err) {
    logger.error({ err, query }, 'Error discovering books from Open Library');
    throw err;
  }
}

export async function discoverPopularBooks(limit: number = 15): Promise<BookMetadata[]> {
  try {
    logger.info({ limit }, 'Discovering popular books from Open Library');
    
    const response = await axios.get<OpenLibrarySearchResponse>(OPEN_LIBRARY_SEARCH, {
      params: {
        has_fulltext: 'true',
        limit,
        sort: 'rating',
      },
      timeout: 10000,
    });
    
    return response.data.docs
      .map((book: OpenLibraryBook) => {
        const coverId = book.cover_i;
        const coverUrl = coverId ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg` : undefined;
        
        return {
          title: book.title,
          author: book.author_name?.[0] || 'Unknown',
          description: `Rating: ${book.ratings_average || 'N/A'} (${book.ratings_count || 0} reviews)`,
          source: 'open_library',
          source_id: book.key.replace('/books/', ''),
          download_url: `https://openlibrary.org${book.key}`,
          cover_url: coverUrl,
          rating: book.ratings_average,
          publication_date: book.first_publish_year?.toString(),
        };
      })
      .filter((book: BookMetadata) => book.title);
  } catch (err) {
    logger.error({ err }, 'Error discovering popular books from Open Library');
    throw err;
  }
}
