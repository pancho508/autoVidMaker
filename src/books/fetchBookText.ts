import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import logger from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(path.dirname(__filename));

const STORAGE_DIR = path.join(__dirname, '..', '..', 'storage', 'books');

interface BookContent {
  bookId: string;
  fileName: string;
  format: 'pdf' | 'epub' | 'txt';
  content: string;
  downloadedAt: Date;
}

export async function fetchBookContent(
  downloadUrl: string,
  bookId: string,
  format: 'pdf' | 'epub' | 'txt' = 'pdf'
): Promise<BookContent> {
  try {
    logger.info({ bookId, downloadUrl, format }, 'Fetching book content');
    
    // Ensure storage directory exists
    if (!fs.existsSync(STORAGE_DIR)) {
      fs.mkdirSync(STORAGE_DIR, { recursive: true });
    }
    
    const fileName = `${bookId}_${Date.now()}.${format}`;
    const filePath = path.join(STORAGE_DIR, fileName);
    
    // Download file
    const response = await axios.get(downloadUrl, {
      responseType: 'arraybuffer',
      timeout: 30000,
      maxRedirects: 5,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; AutoVidMaker/1.0)',
      },
    });
    
    // Save file to disk
    fs.writeFileSync(filePath, response.data);
    
    logger.info({ bookId, fileName, size: response.data.length }, 'Book content downloaded');
    
    return {
      bookId,
      fileName,
      format,
      content: response.data.toString('utf-8', 0, Math.min(100, response.data.length)),
      downloadedAt: new Date(),
    };
  } catch (err) {
    logger.error({ err, bookId, downloadUrl }, 'Error fetching book content');
    throw err;
  }
}

export async function extractTextFromPDF(filePath: string): Promise<string> {
  try {
    logger.info({ filePath }, 'Extracting text from PDF');
    
    // Dynamically import pdf-parse
    const pdfParse = (await import('pdf-parse/lib/pdf-parse.js')).default;
    const pdfContent = fs.readFileSync(filePath);
    
    const data = await pdfParse(pdfContent);
    const text = data.text || '';
    
    logger.info({ filePath, pages: data.numpages, textLength: text.length }, 'Text extracted from PDF');
    return text;
  } catch (err) {
    logger.error({ err, filePath }, 'Error extracting text from PDF');
    throw err;
  }
}

export async function extractTextFromEPUB(filePath: string): Promise<string> {
  try {
    logger.info({ filePath }, 'Extracting text from EPUB');
    
    // Dynamically import epub-parser
    const EPUBParser = (await import('epub-parser')).default;
    
    const epub = await EPUBParser.open(filePath);
    const chapters = await epub.getChapters();
    
    const contentArray: string[] = [];
    for (const chapter of chapters) {
      const html = chapter.getHtmlContent();
      // Simple HTML to text conversion
      const text = html.replace(/<[^>]*>/g, '').trim();
      if (text) contentArray.push(text);
    }
    
    const fullText = contentArray.join('\n\n');
    logger.info({ filePath, chapters: chapters.length, textLength: fullText.length }, 'Text extracted from EPUB');
    return fullText;
  } catch (err) {
    logger.error({ err, filePath }, 'Error extracting text from EPUB');
    throw err;
  }
}

export async function extractText(filePath: string, format: 'pdf' | 'epub' | 'txt' = 'pdf'): Promise<string> {
  try {
    switch (format) {
      case 'pdf':
        return await extractTextFromPDF(filePath);
      case 'epub':
        return await extractTextFromEPUB(filePath);
      case 'txt':
        return fs.readFileSync(filePath, 'utf-8');
      default:
        throw new Error(`Unsupported format: ${format}`);
    }
  } catch (err) {
    logger.error({ err, filePath, format }, 'Error extracting text');
    throw err;
  }
}

export async function cleanText(text: string): Promise<string> {
  // Remove extra whitespace and normalize line breaks
  let cleaned = text
    .replace(/\s+/g, ' ')
    .replace(/\n\s*\n/g, '\n');
  
  // Remove common artifacts
  cleaned = cleaned
    .replace(/\x00/g, '')  // Remove null characters
    .replace(/[\x80-\xFF]/g, (char) => {
      // Handle non-ASCII characters
      return char;
    });
  
  return cleaned.trim();
}

export async function getBookStorageStats(): Promise<{ totalSize: number; fileCount: number }> {
  if (!fs.existsSync(STORAGE_DIR)) {
    return { totalSize: 0, fileCount: 0 };
  }
  
  let totalSize = 0;
  const files = fs.readdirSync(STORAGE_DIR);
  
  for (const file of files) {
    const filePath = path.join(STORAGE_DIR, file);
    const stats = fs.statSync(filePath);
    totalSize += stats.size;
  }
  
  return { totalSize, fileCount: files.length };
}
