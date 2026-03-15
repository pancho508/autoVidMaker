import { Chapter } from '../models/chapter.js';
import { cleanText } from './fetchBookText.js';
import logger from '../utils/logger.js';

interface TextChunk {
  chapter_number: number;
  title?: string;
  raw_text: string;
  token_count: number;
}

// Rough estimate: 1 token ≈ 4 characters
const CHARS_PER_TOKEN = 4;
const MAX_TOKENS_PER_CHAPTER = 2000; // ~8000 characters
const MAX_CHARS_PER_CHAPTER = MAX_TOKENS_PER_CHAPTER * CHARS_PER_TOKEN;

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / CHARS_PER_TOKEN);
}

export function splitIntoChapters(fullText: string, minChapterSize: number = 1000): TextChunk[] {
  try {
    logger.info({ textLength: fullText.length }, 'Splitting book into chapters');
    
    const chapters: TextChunk[] = [];
    
    // Try to identify chapter breaks by common patterns
    const chapterPattern = /^(chapter\s+\d+|part\s+\d+|section\s+\d+|\d+\.)\s*/im;
    let currentChapter = '';
    let chapterNumber = 0;
    let chapterTitle = '';
    
    const lines = fullText.split('\n');
    
    for (const line of lines) {
      const trimmedLine = line.trim();
      
      // Detect chapter marker
      if (chapterPattern.test(trimmedLine)) {
        // Save previous chapter if it's large enough
        if (currentChapter.length > minChapterSize) {
          const chapter: TextChunk = {
            chapter_number: chapterNumber,
            title: chapterTitle || undefined,
            raw_text: currentChapter.trim(),
            token_count: estimateTokens(currentChapter),
          };
          chapters.push(chapter);
          chapterNumber++;
        }
        
        // Start new chapter
        chapterTitle = trimmedLine;
        currentChapter = '';
      } else {
        currentChapter += line + '\n';
        
        // If chapter is too large, split it
        if (currentChapter.length > MAX_CHARS_PER_CHAPTER) {
          const chapter: TextChunk = {
            chapter_number: chapterNumber,
            title: chapterTitle || undefined,
            raw_text: currentChapter.trim(),
            token_count: estimateTokens(currentChapter),
          };
          chapters.push(chapter);
          chapterNumber++;
          currentChapter = '';
          chapterTitle = '';
        }
      }
    }
    
    // Add final chapter
    if (currentChapter.length > minChapterSize) {
      chapters.push({
        chapter_number: chapterNumber,
        title: chapterTitle || undefined,
        raw_text: currentChapter.trim(),
        token_count: estimateTokens(currentChapter),
      });
    }
    
    // If no chapters detected, split by size
    if (chapters.length === 0) {
      logger.info('No chapter markers found, splitting by size');
      
      let offset = 0;
      chapterNumber = 0;
      
      while (offset < fullText.length) {
        const chunk = fullText.substring(offset, offset + MAX_CHARS_PER_CHAPTER);
        
        chapters.push({
          chapter_number: chapterNumber,
          raw_text: chunk.trim(),
          token_count: estimateTokens(chunk),
        });
        
        offset += MAX_CHARS_PER_CHAPTER;
        chapterNumber++;
      }
    }
    
    logger.info({ count: chapters.length, totalTokens: chapters.reduce((sum, c) => sum + c.token_count, 0) }, 'Book split into chapters');
    
    return chapters;
  } catch (err) {
    logger.error({ err }, 'Error splitting book into chapters');
    throw err;
  }
}

export function validateChapters(chapters: TextChunk[]): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  // Check for empty chapters
  for (const chapter of chapters) {
    if (!chapter.raw_text || chapter.raw_text.trim().length === 0) {
      errors.push(`Chapter ${chapter.chapter_number} is empty`);
    }
    
    if (chapter.token_count > 4000) {
      errors.push(`Chapter ${chapter.chapter_number} exceeds recommended size (${chapter.token_count} tokens)`);
    }
  }
  
  return {
    valid: errors.length === 0,
    errors,
  };
}

export async function processBook(fullText: string, bookId: string): Promise<TextChunk[]> {
  try {
    logger.info({ bookId, textLength: fullText.length }, 'Processing book');
    
    // Clean text
    const cleanedText = await cleanText(fullText);
    
    // Split into chapters
    const chapters = splitIntoChapters(cleanedText);
    
    // Validate chapters
    const validation = validateChapters(chapters);
    if (!validation.valid) {
      logger.warn({ bookId, errors: validation.errors }, 'Chapter validation warnings');
    }
    
    logger.info({ bookId, chapters: chapters.length }, 'Book processing complete');
    
    return chapters;
  } catch (err) {
    logger.error({ err, bookId }, 'Error processing book');
    throw err;
  }
}

export async function mergeChapters(chapters: TextChunk[], groupSize: number = 3): Promise<TextChunk[]> {
  const merged: TextChunk[] = [];
  
  for (let i = 0; i < chapters.length; i += groupSize) {
    const group = chapters.slice(i, i + groupSize);
    const mergedText = group.map(c => c.raw_text).join('\n\n');
    
    merged.push({
      chapter_number: Math.floor(i / groupSize),
      title: group[0].title,
      raw_text: mergedText,
      token_count: estimateTokens(mergedText),
    });
  }
  
  return merged;
}
