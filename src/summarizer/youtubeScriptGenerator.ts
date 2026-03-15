import OpenAI from 'openai';
import { YouTubeScript } from '../models/script.js';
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

const SCRIPT_GENERATION_PROMPT = `You are an expert YouTube video script writer. Create an engaging YouTube script for a book summary video based on this book summary:

BOOK SUMMARY:
{BOOK_SUMMARY}

KEY POINTS:
{KEY_POINTS}

Requirements:
- Target length: 1200-1800 words (10-15 minute video)
- Tone: Conversational, engaging, informative
- Include: Hook, Introduction, Key Ideas, Examples, Lessons, Conclusion, Call to Action
- Use pattern interrupts and story elements
- Include timestamps for content breaks

Format your response with clear sections:

HOOK:
[30-60 second opening that grabs attention]

INTRODUCTION:
[Introduce the book, author, and why it matters - 2-3 paragraphs]

KEY IDEAS:
[Main concepts from the book - bullet points with explanations]

EXAMPLES:
[Real-world applications or stories from the book]

LESSONS:
[Actionable takeaways for the audience]

CONCLUSION:
[Summarize main points - 2-3 paragraphs]

CALL TO ACTION:
[Encourage viewers to read the book, subscribe, etc.]`;

export interface ScriptGenerationResult {
  hook: string;
  introduction: string;
  keyIdeas: string;
  examples: string;
  lessons: string;
  conclusion: string;
  callToAction: string;
  fullScript: string;
  wordCount: number;
  estimatedDuration: number; // in seconds, assuming 150 words per minute
  tokens_used: number;
}

export async function generateYouTubeScript(
  bookSummary: string,
  keyPoints: string[]
): Promise<ScriptGenerationResult> {
  try {
    logger.info({ keyPoints: keyPoints.length }, 'Generating YouTube script');
    
    const keyPointsText = keyPoints.map((point, i) => `${i + 1}. ${point}`).join('\n');
    const prompt = SCRIPT_GENERATION_PROMPT
      .replace('{BOOK_SUMMARY}', bookSummary)
      .replace('{KEY_POINTS}', keyPointsText);
    
    const response = await getOpenAIClient().chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.8,
      max_tokens: 3000,
    });
    
    const content = response.choices[0].message.content || '';
    const tokensUsed = response.usage?.total_tokens || 0;
    
    // Parse sections
    const sections = {
      hook: extractSection(content, 'HOOK'),
      introduction: extractSection(content, 'INTRODUCTION'),
      keyIdeas: extractSection(content, 'KEY IDEAS'),
      examples: extractSection(content, 'EXAMPLES'),
      lessons: extractSection(content, 'LESSONS'),
      conclusion: extractSection(content, 'CONCLUSION'),
      callToAction: extractSection(content, 'CALL TO ACTION'),
    };
    
    const fullScript = Object.values(sections).join('\n\n');
    const wordCount = fullScript.split(/\s+/).length;
    const estimatedDuration = Math.round((wordCount / 150) * 60); // 150 words per minute
    
    logger.info({ wordCount, estimatedDuration }, 'YouTube script generated');
    
    return {
      ...sections,
      fullScript,
      wordCount,
      estimatedDuration,
      tokens_used: tokensUsed,
    };
  } catch (err) {
    logger.error({ err }, 'Error generating YouTube script');
    throw err;
  }
}

function extractSection(content: string, sectionName: string): string {
  const pattern = new RegExp(`${sectionName}:?\\s*([\\s\\S]*?)(?=^[A-Z\\s]+:|$)`, 'm');
  const match = content.match(pattern);
  
  if (match && match[1]) {
    return match[1].trim();
  }
  
  return '';
}

export async function generateScriptForBook(
  bookTitle: string,
  bookSummary: string,
  keyPoints: string[]
): Promise<ScriptGenerationResult & { bookTitle: string }> {
  const result = await generateYouTubeScript(bookSummary, keyPoints);
  
  return {
    ...result,
    bookTitle,
  };
}

export function calculateScriptMetrics(script: ScriptGenerationResult) {
  return {
    wordCount: script.wordCount,
    estimatedDuration: script.estimatedDuration,
    sections: {
      hook: script.hook.split(/\s+/).length,
      introduction: script.introduction.split(/\s+/).length,
      keyIdeas: script.keyIdeas.split(/\s+/).length,
      examples: script.examples.split(/\s+/).length,
      lessons: script.lessons.split(/\s+/).length,
      conclusion: script.conclusion.split(/\s+/).length,
      callToAction: script.callToAction.split(/\s+/).length,
    },
  };
}
