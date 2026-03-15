import OpenAI from 'openai';
import logger from '../utils/logger.js';

// Lazy-load the OpenAI client to allow dotenv.config() to run first
let client: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (!client) {
    client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }
  return client;
}

export interface SummaryResult {
  summary: string;
  keyPoints: string[];
  tokens_used: number;
}

const CHAPTER_SUMMARY_PROMPT = `You are an expert book summarizer. Summarize the following chapter into key insights useful for a YouTube audience. Focus on actionable insights and interesting takeaways.

Chapter:
{CHAPTER_TEXT}

Provide:
1. A 2-3 paragraph summary
2. 3-5 key points as bullet points

Format your response as:
SUMMARY:
[summary text here]

KEY POINTS:
- [point 1]
- [point 2]
- [point 3]`;

const BOOK_SUMMARY_PROMPT = `You are an expert book summarizer. Based on these chapter summaries, create a comprehensive yet concise summary of the entire book suitable for a YouTube video script outline.

Chapter Summaries:
{SUMMARIES}

Provide:
1. A 3-4 paragraph executive summary of the book
2. 5-7 key lessons from the book
3. The main theme or central idea

Format your response as:
EXECUTIVE SUMMARY:
[summary text here]

KEY LESSONS:
- [lesson 1]
- [lesson 2]
- [lesson 3]

CENTRAL THEME:
[theme description]`;

export async function summarizeChapter(chapterText: string): Promise<SummaryResult> {
  try {
    logger.info({ textLength: chapterText.length }, 'Summarizing chapter with OpenAI');
    
    const prompt = CHAPTER_SUMMARY_PROMPT.replace('{CHAPTER_TEXT}', chapterText);
    
    const response = await getOpenAIClient().chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.7,
      max_tokens: 1000,
    });
    
    const content = response.choices[0].message.content || '';
    const tokensUsed = response.usage?.total_tokens || 0;
    
    // Parse response
    const summaryMatch = content.match(/SUMMARY:\s*([\s\S]*?)(?=KEY POINTS:|$)/);
    const summary = summaryMatch ? summaryMatch[1].trim() : content;
    
    const keyPointsMatch = content.match(/KEY POINTS:\s*([\s\S]*?)$/);
    const keyPointsText = keyPointsMatch ? keyPointsMatch[1] : '';
    const keyPoints = keyPointsText
      .split('-')
      .map(point => point.trim())
      .filter(point => point.length > 0);
    
    logger.info({ tokensUsed, keyPoints: keyPoints.length }, 'Chapter summarized');
    
    return {
      summary,
      keyPoints,
      tokens_used: tokensUsed,
    };
  } catch (err) {
    logger.error({ err }, 'Error summarizing chapter');
    throw err;
  }
}

export async function summarizeBook(summaries: string[]): Promise<SummaryResult> {
  try {
    logger.info({ chapters: summaries.length }, 'Summarizing book with OpenAI');
    
    const summariesText = summaries.map((s, i) => `Chapter ${i + 1}:\n${s}`).join('\n\n');
    const prompt = BOOK_SUMMARY_PROMPT.replace('{SUMMARIES}', summariesText);
    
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
    
    const content = response.choices[0].message.content || '';
    const tokensUsed = response.usage?.total_tokens || 0;
    
    // Parse response
    const executiveSummaryMatch = content.match(/EXECUTIVE SUMMARY:\s*([\s\S]*?)(?=KEY LESSONS:|$)/);
    const summary = executiveSummaryMatch ? executiveSummaryMatch[1].trim() : content;
    
    const keyLessonsMatch = content.match(/KEY LESSONS:\s*([\s\S]*?)(?=CENTRAL THEME:|$)/);
    const keyLessonsText = keyLessonsMatch ? keyLessonsMatch[1] : '';
    const keyPoints = keyLessonsText
      .split('-')
      .map(lesson => lesson.trim())
      .filter(lesson => lesson.length > 0);
    
    logger.info({ tokensUsed, keyPoints: keyPoints.length }, 'Book summarized');
    
    return {
      summary,
      keyPoints,
      tokens_used: tokensUsed,
    };
  } catch (err) {
    logger.error({ err }, 'Error summarizing book');
    throw err;
  }
}

export async function generateTitles(bookSummary: string, count: number = 5): Promise<string[]> {
  try {
    logger.info({ count }, 'Generating YouTube titles');
    
    const prompt = `Generate ${count} catchy YouTube video titles for a summary of a book with this summary:

${bookSummary}

Requirements:
- Each title should be under 60 characters
- Use power words that attract clicks
- Include numbers or questions where relevant

Return only the titles, one per line, without numbering.`;
    
    const response = await getOpenAIClient().chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.8,
      max_tokens: 500,
    });
    
    const content = response.choices[0].message.content || '';
    const titles = content
      .split('\n')
      .map(title => title.trim())
      .filter(title => title.length > 0)
      .slice(0, count);
    
    logger.info({ count: titles.length }, 'Titles generated');
    return titles;
  } catch (err) {
    logger.error({ err }, 'Error generating titles');
    throw err;
  }
}
