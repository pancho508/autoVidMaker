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
    
    // EPUB is a ZIP file - extract it manually
    const { promisify } = await import('util');
    const { exec } = await import('child_process');
    const execAsync = promisify(exec);
    
    // Create temp directory for extraction
    const tempDir = path.join(__dirname, '..', '..', 'temp', 'epub-' + Date.now());
    fs.mkdirSync(tempDir, { recursive: true });
    
    try {
      // Unzip the EPUB file
      await execAsync(`unzip -q "${filePath}" -d "${tempDir}"`);
      
      // Look for content files - they're typically in a "Text" or "text" directory
      let contentDir = path.join(tempDir, 'OEBPS', 'Text');
      if (!fs.existsSync(contentDir)) {
        contentDir = path.join(tempDir, 'OEBPS', 'text');
      }
      if (!fs.existsSync(contentDir)) {
        contentDir = path.join(tempDir, 'OEBPS');
      }
      
      const contentArray: string[] = [];
      
      // Try to find and read HTML/XHTML files
      if (fs.existsSync(contentDir)) {
        const files = fs.readdirSync(contentDir);
        for (const file of files) {
          if (file.endsWith('.html') || file.endsWith('.xhtml')) {
            const filePath = path.join(contentDir, file);
            const content = fs.readFileSync(filePath, 'utf-8');
            // Simple HTML to text conversion
            const text = content
              .replace(/<[^>]*>/g, '')
              .replace(/&nbsp;/g, ' ')
              .replace(/&lt;/g, '<')
              .replace(/&gt;/g, '>')
              .replace(/&amp;/g, '&')
              .trim();
            if (text) contentArray.push(text);
          }
        }
      }
      
      // Cleanup temp directory
      fs.rmSync(tempDir, { recursive: true, force: true });
      
      if (contentArray.length === 0) {
        throw new Error('No content extracted from EPUB');
      }
      
      const fullText = contentArray.join('\n\n');
      logger.info({ filePath, textLength: fullText.length }, 'Text extracted from EPUB');
      return fullText;
    } catch (err) {
      // Cleanup on error
      if (fs.existsSync(tempDir)) {
        fs.rmSync(tempDir, { recursive: true, force: true });
      }
      throw err;
    }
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
