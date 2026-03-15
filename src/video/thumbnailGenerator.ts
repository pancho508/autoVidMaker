import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import OpenAI from 'openai';
import logger from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(path.dirname(__filename));

const STORAGE_DIR = path.join(__dirname, '..', '..', 'storage', 'thumbnails');

// Lazy-load the OpenAI client to allow dotenv.config() to run first
let client: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (!client) {
    client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return client;
}

export interface ThumbnailResult {
  thumbnail_path: string;
  thumbnail_url?: string;
  file_size: number;
  format: string;
  created_at: Date;
}

const THUMBNAIL_PROMPT = `Generate a high-contrast, eye-catching YouTube thumbnail image prompt for a book summary video.

Book Title: {BOOK_TITLE}
Main Concept: {CONCEPT}

Requirements:
- Bold, readable typography
- High contrast colors
- Relevant visual elements
- Professional but attention-grabbing
- Suitable for YouTube (1280x720 minimum)

Create a detailed image generation prompt (for DALL-E) that would produce an effective YouTube thumbnail.`;

export async function generateThumbnailPrompt(
  bookTitle: string,
  mainConcept: string
): Promise<string> {
  try {
    logger.info({ bookTitle }, 'Generating thumbnail prompt');
    
    const prompt = THUMBNAIL_PROMPT
      .replace('{BOOK_TITLE}', bookTitle)
      .replace('{CONCEPT}', mainConcept);
    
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
    
    const thumbnailPrompt = response.choices[0].message.content || '';
    logger.info({ thumbnailPrompt }, 'Thumbnail prompt generated');
    
    return thumbnailPrompt;
  } catch (err) {
    logger.error({ err }, 'Error generating thumbnail prompt');
    throw err;
  }
}

export async function generateThumbnailDALLE(
  prompt: string,
  videoId: string
): Promise<ThumbnailResult> {
  try {
    logger.info({ prompt }, 'Generating thumbnail with DALL-E');
    
    const response = await getOpenAIClient().images.generate({
      prompt: prompt,
      n: 1,
      size: '1024x1024',
      quality: 'hd',
    });
    
    if (!response.data || !response.data[0] || !response.data[0].url) {
      throw new Error('No image URL in response');
    }
    
    const imageUrl = response.data[0].url;
    
    // Download and save the thumbnail
    const thumbnailPath = await downloadAndSaveThumbnail(imageUrl, videoId);
    
    return {
      thumbnail_path: thumbnailPath,
      thumbnail_url: imageUrl,
      file_size: fs.statSync(thumbnailPath).size,
      format: 'png',
      created_at: new Date(),
    };
  } catch (err) {
    logger.error({ err }, 'Error generating thumbnail');
    throw err;
  }
}

export async function generateThumbnailMock(
  bookTitle: string,
  videoId: string
): Promise<ThumbnailResult> {
  try {
    logger.info({ bookTitle }, 'Generating mock thumbnail');
    
    // Create SVG thumbnail (1280x720)
    const svg = `
      <svg width="1280" height="720" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:#FF6B6B;stop-opacity:1" />
            <stop offset="100%" style="stop-color:#4ECDC4;stop-opacity:1" />
          </linearGradient>
        </defs>
        <rect width="1280" height="720" fill="url(#grad)"/>
        <rect width="1280" height="720" fill="rgba(0,0,0,0.3)"/>
        
        <!-- Title -->
        <text x="640" y="300" font-size="72" font-weight="bold" font-family="Arial" fill="white" text-anchor="middle">
          ${bookTitle.substring(0, 20)}
        </text>
        
        <!-- Subtitle -->
        <text x="640" y="400" font-size="48" font-family="Arial" fill="white" text-anchor="middle" opacity="0.9">
          Summary
        </text>
        
        <!-- Play button for emphasis -->
        <circle cx="640" cy="550" r="50" fill="white" opacity="0.9"/>
        <polygon points="620,530 620,570 670,550" fill="#FF6B6B"/>
      </svg>
    `;
    
    // Ensure storage directory exists
    if (!fs.existsSync(STORAGE_DIR)) {
      fs.mkdirSync(STORAGE_DIR, { recursive: true });
    }
    
    const thumbnailPath = path.join(STORAGE_DIR, `thumbnail_${videoId}.svg`);
    fs.writeFileSync(thumbnailPath, svg);
    
    logger.info({ thumbnailPath }, 'Mock thumbnail generated');
    
    return {
      thumbnail_path: thumbnailPath,
      file_size: Buffer.byteLength(svg),
      format: 'svg',
      created_at: new Date(),
    };
  } catch (err) {
    logger.error({ err }, 'Error generating mock thumbnail');
    throw err;
  }
}

async function downloadAndSaveThumbnail(imageUrl: string, videoId: string): Promise<string> {
  try {
    // Ensure storage directory exists
    if (!fs.existsSync(STORAGE_DIR)) {
      fs.mkdirSync(STORAGE_DIR, { recursive: true });
    }
    
    const response = await axios.get(imageUrl, {
      responseType: 'arraybuffer',
      timeout: 30000,
    });
    
    const thumbnailPath = path.join(STORAGE_DIR, `thumbnail_${videoId}.png`);
    fs.writeFileSync(thumbnailPath, response.data);
    
    logger.info({ thumbnailPath }, 'Thumbnail downloaded and saved');
    return thumbnailPath;
  } catch (err) {
    logger.error({ err }, 'Error downloading thumbnail');
    throw err;
  }
}

export async function generateThumbnail(
  bookTitle: string,
  bookSummary: string,
  videoId: string,
  useMock: boolean = false
): Promise<ThumbnailResult> {
  try {
    let thumbnailPrompt: string;
    
    if (!useMock) {
      // Generate prompt first
      thumbnailPrompt = await generateThumbnailPrompt(bookTitle, bookSummary.substring(0, 100));
      
      // Generate thumbnail from prompt
      return await generateThumbnailDALLE(thumbnailPrompt, videoId);
    } else {
      // Use mock thumbnail
      return await generateThumbnailMock(bookTitle, videoId);
    }
  } catch (err) {
    logger.warn({ err }, 'Falling back to mock thumbnail');
    return await generateThumbnailMock(bookTitle, videoId);
  }
}

export async function listGeneratedThumbnails(): Promise<string[]> {
  if (!fs.existsSync(STORAGE_DIR)) {
    return [];
  }
  
  return fs.readdirSync(STORAGE_DIR).map(file => path.join(STORAGE_DIR, file));
}
