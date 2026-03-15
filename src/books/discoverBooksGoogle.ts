import axios from 'axios';
import { BookMetadata } from '../models/book.js';
import logger from '../utils/logger.js';

const GOOGLE_BOOKS_API = 'https://www.googleapis.com/books/v1/volumes';

interface GoogleBooksResponse {
  items?: GoogleBookItem[];
  totalItems: number;
}

interface GoogleBookItem {
  id: string;
  volumeInfo: {
    title: string;
    authors?: string[];
    description?: string;
    publishedDate?: string;
    imageLinks?: {
      thumbnail?: string;
      small?: string;
      medium?: string;
      large?: string;
    };
    averageRating?: number;
    ratingsCount?: number;
    accessInfo: {
      epub?: {
        isAvailable: boolean;
        downloadLink?: string;
      };
      pdf?: {
        isAvailable: boolean;
        downloadLink?: string;
      };
      webReaderLink?: string;
    };
  };
}

export async function discoverBooksGoogle(
  query: string = 'bestseller',
  maxResults: number = 10
): Promise<BookMetadata[]> {
  try {
    logger.info({ query, maxResults }, 'Discovering books from Google Books');
    
    const response = await axios.get<GoogleBooksResponse>(GOOGLE_BOOKS_API, {
      params: {
        q: query,
        maxResults,
        orderBy: 'relevance',
        printType: 'BOOKS',
      },
      timeout: 10000,
    });
    
    if (!response.data.items || response.data.items.length === 0) {
      logger.warn({ query }, 'No books found from Google Books');
      return [];
    }
    
    const books: BookMetadata[] = response.data.items
      .map((item: GoogleBookItem) => ({
        title: item.volumeInfo.title,
        author: item.volumeInfo.authors?.[0] || 'Unknown',
        description: item.volumeInfo.description || '',
        source: 'google_books',
        source_id: item.id,
        download_url: item.volumeInfo.accessInfo.epub?.downloadLink || 
                     item.volumeInfo.accessInfo.pdf?.downloadLink ||
                     item.volumeInfo.accessInfo.webReaderLink,
        cover_url: item.volumeInfo.imageLinks?.large || 
                  item.volumeInfo.imageLinks?.medium ||
                  item.volumeInfo.imageLinks?.thumbnail,
        rating: item.volumeInfo.averageRating,
        publication_date: item.volumeInfo.publishedDate,
      }))
      .filter((book: BookMetadata) => book.title && book.download_url);
    
    logger.info({ count: books.length }, 'Google Books discovered');
    return books;
  } catch (err) {
    logger.error({ err, query }, 'Error discovering books from Google Books');
    throw err;
  }
}

export async function discoverBestsellerBooks(): Promise<BookMetadata[]> {
  return discoverBooksGoogle('bestseller fiction', 15);
}

export async function discoverNonfictionBooks(): Promise<BookMetadata[]> {
  return discoverBooksGoogle('bestseller nonfiction', 15);
}
