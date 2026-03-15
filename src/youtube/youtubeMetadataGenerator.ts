import OpenAI from 'openai';
import logger from '../utils/logger.js';

// Lazy-load the OpenAI client to allow dotenv.config() to run first
let client: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (!client) {
    client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return client;
}

export interface YouTubeMetadata {
  titles: string[];
  description: string;
  tags: string[];
  keywords: string[];
}

const YOUTUBE_TITLE_PROMPT = `Generate 10 high-CTR YouTube video titles for a book summary video about:

Book: {BOOK_TITLE}
Summary: {SUMMARY}

Requirements:
- Under 60 characters each
- Use power words and emotional triggers
- Include numbers, questions, or curiosity gaps
- Make them B-roll/summary friendly
- Avoid clickbait but be attention-grabbing

Return only the titles, one per line.`;

const YOUTUBE_DESCRIPTION_PROMPT = `Write an engaging YouTube video description for a book summary video.

Book Title: {BOOK_TITLE}
Author: {AUTHOR}
Summary: {SUMMARY}

Include:
- Hook (1-2 sentences)
- What the viewer will learn (3-4 key takeaways)
- Timestamps for chapters
- CTA (subscribe, read the book, etc.)
- 3-5 hashtags

Keep it under 5000 characters.`;

const YOUTUBE_TAGS_PROMPT = `Generate 30 SEO-optimized YouTube tags for a book summary video about:

Book: {BOOK_TITLE}
Category: {CATEGORY}

Requirements:
- Mix of broad and niche tags
- Include variations and synonyms
- Focus on searchable terms
- Consider "book summary," "audiobook," etc.

Return only tags, one per line, without hashtags.`;

export async function generateYouTubeTitles(
  bookTitle: string,
  summary: string,
  count: number = 10
): Promise<string[]> {
  try {
    logger.info({ bookTitle, count }, 'Generating YouTube titles');
    
    const prompt = YOUTUBE_TITLE_PROMPT
      .replace('{BOOK_TITLE}', bookTitle)
      .replace('{SUMMARY}', summary.substring(0, 200));
    
    const response = await getOpenAIClient().chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.8,
      max_tokens: 600,
    });
    
    const content = response.choices[0].message.content || '';
    const titles = content
      .split('\n')
      .map(title => title.trim().replace(/^[\d.]\s+/, ''))
      .filter(title => title.length > 0 && title.length < 60)
      .slice(0, count);
    
    logger.info({ count: titles.length }, 'YouTube titles generated');
    return titles;
  } catch (err) {
    logger.error({ err }, 'Error generating YouTube titles');
    throw err;
  }
}

export async function generateYouTubeDescription(
  bookTitle: string,
  author: string,
  summary: string,
  keyLessons: string[]
): Promise<string> {
  try {
    logger.info({ bookTitle }, 'Generating YouTube description');
    
    const prompt = YOUTUBE_DESCRIPTION_PROMPT
      .replace('{BOOK_TITLE}', bookTitle)
      .replace('{AUTHOR}', author)
      .replace('{SUMMARY}', summary);
    
    const response = await getOpenAIClient().chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.7,
      max_tokens: 1500,
    });
    
    let description = response.choices[0].message.content || '';
    
    // Add timestamps if key lessons provided
    if (keyLessons.length > 0) {
      description += '\n\nKey Lessons:\n';
      keyLessons.forEach((lesson, index) => {
        description += `${index + 1}. ${lesson}\n`;
      });
    }
    
    logger.info({ length: description.length }, 'YouTube description generated');
    return description;
  } catch (err) {
    logger.error({ err }, 'Error generating YouTube description');
    throw err;
  }
}

export async function generateYouTubeTags(
  bookTitle: string,
  category: string = 'books',
  count: number = 30
): Promise<string[]> {
  try {
    logger.info({ bookTitle, count }, 'Generating YouTube tags');
    
    const prompt = YOUTUBE_TAGS_PROMPT
      .replace('{BOOK_TITLE}', bookTitle)
      .replace('{CATEGORY}', category);
    
    const response = await getOpenAIClient().chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.8,
      max_tokens: 800,
    });
    
    const content = response.choices[0].message.content || '';
    const tags = content
      .split('\n')
      .map(tag => tag.trim().replace(/^[#\s]+/, '').toLowerCase())
      .filter(tag => tag.length > 0)
      .slice(0, count);
    
    logger.info({ count: tags.length }, 'YouTube tags generated');
    return tags;
  } catch (err) {
    logger.error({ err }, 'Error generating YouTube tags');
    throw err;
  }
}

export async function generateYouTubeMetadata(
  bookTitle: string,
  author: string,
  summary: string,
  keyLessons: string[],
  category: string = 'books'
): Promise<YouTubeMetadata> {
  try {
    logger.info({ bookTitle }, 'Generating complete YouTube metadata');
    
    const [titles, description, tags] = await Promise.all([
      generateYouTubeTitles(bookTitle, summary),
      generateYouTubeDescription(bookTitle, author, summary, keyLessons),
      generateYouTubeTags(bookTitle, category),
    ]);
    
    // Extract keywords from titles and description
    const titleWords = titles.join(' ').toLowerCase().split(/\W+/);
    const descriptionWords = description.toLowerCase().split(/\W+/);
    
    const keywords = [...new Set([...titleWords, ...descriptionWords])]
      .filter(word => word.length > 3)
      .slice(0, 20);
    
    logger.info({ bookTitle }, 'YouTube metadata generated');
    
    return {
      titles,
      description,
      tags,
      keywords,
    };
  } catch (err) {
    logger.error({ err }, 'Error generating YouTube metadata');
    throw err;
  }
}

export function validateSEOMetadata(metadata: YouTubeMetadata): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  
  if (!metadata.titles || metadata.titles.length === 0) {
    errors.push('No titles generated');
  } else if (metadata.titles.some(t => t.length > 100)) {
    errors.push('Some titles exceed recommended length');
  }
  
  if (!metadata.description || metadata.description.length < 100) {
    errors.push('Description is too short');
  } else if (metadata.description.length > 5000) {
    errors.push('Description exceeds YouTube limit');
  }
  
  if (!metadata.tags || metadata.tags.length < 5) {
    errors.push('Insufficient tags (recommend at least 5)');
  } else if (metadata.tags.length > 50) {
    errors.push('Too many tags (max 50)');
  }
  
  return {
    valid: errors.length === 0,
    errors,
  };
}
