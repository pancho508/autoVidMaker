import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import logger from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(path.dirname(__filename));

const STORAGE_DIR = path.join(__dirname, '..', '..', 'storage', 'images');

export interface ImageGenerationResult {
  scene_number: number;
  prompt: string;
  image_path: string;
  image_url?: string;
  provider: string;
  file_size: number;
}

interface OpenAIImageResponse {
  data: Array<{
    url?: string;
    b64_json?: string;
  }>;
}

export type ImageProvider = 'openai' | 'stability' | 'mock';

export async function generateImageDALLE(
  prompt: string,
  sceneNumber: number,
  size: '256x256' | '512x512' | '1024x1024' = '1024x1024'
): Promise<ImageGenerationResult> {
  try {
    logger.info({ prompt, sceneNumber, size }, 'Generating image with DALL-E');
    
    const response = await axios.post<OpenAIImageResponse>(
      'https://api.openai.com/v1/images/generations',
      {
        prompt: prompt,
        n: 1,
        size: size,
        response_format: 'url',
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        timeout: 30000,
      }
    );
    
    const imageUrl = response.data.data[0].url;
    
    if (!imageUrl) {
      throw new Error('No image URL in response');
    }
    
    // Download and save the image
    const imagePath = await downloadAndSaveImage(imageUrl, sceneNumber);
    
    return {
      scene_number: sceneNumber,
      prompt,
      image_path: imagePath,
      image_url: imageUrl,
      provider: 'openai',
      file_size: fs.statSync(imagePath).size,
    };
  } catch (err) {
    logger.error({ err, prompt, sceneNumber }, 'Error generating image with DALL-E');
    throw err;
  }
}

export async function generateImageStabilityAI(
  prompt: string,
  sceneNumber: number
): Promise<ImageGenerationResult> {
  try {
    logger.info({ prompt, sceneNumber }, 'Generating image with Stability AI');
    
    // This requires Stability AI API key - placeholder implementation
    const apiKey = process.env.STABILITY_AI_KEY;
    
    if (!apiKey) {
      logger.warn('STABILITY_AI_KEY not configured, using mock image');
      return generateMockImage(prompt, sceneNumber);
    }
    
    const response = await axios.post(
      'https://api.stability.ai/v1/generation/stable-diffusion-v1-6/text-to-image',
      {
        text_prompts: [{ text: prompt }],
        cfg_scale: 7,
        height: 1024,
        width: 1024,
        samples: 1,
        steps: 30,
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        timeout: 60000,
      }
    );
    
    const imageData = response.data.artifacts[0].base64;
    const imagePath = await saveBase64Image(imageData, sceneNumber);
    
    return {
      scene_number: sceneNumber,
      prompt,
      image_path: imagePath,
      provider: 'stability',
      file_size: fs.statSync(imagePath).size,
    };
  } catch (err) {
    logger.error({ err, prompt, sceneNumber }, 'Error generating image with Stability AI');
    
    // Fallback to mock image
    return generateMockImage(prompt, sceneNumber);
  }
}

export async function generateMockImage(prompt: string, sceneNumber: number): Promise<ImageGenerationResult> {
  logger.info({ prompt, sceneNumber }, 'Generating mock image for development');
  
  // Create a simple placeholder SVG image
  const svg = `
    <svg width="1024" height="1024" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:#667eea;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#764ba2;stop-opacity:1" />
        </linearGradient>
      </defs>
      <rect width="1024" height="1024" fill="url(#grad)"/>
      <text x="512" y="400" font-size="48" font-family="Arial" fill="white" text-anchor="middle">
        Scene ${sceneNumber}
      </text>
      <text x="512" y="500" font-size="24" font-family="Arial" fill="white" text-anchor="middle" max-width="800">
        ${prompt.substring(0, 100)}
      </text>
    </svg>
  `;
  
  // Ensure storage directory exists
  if (!fs.existsSync(STORAGE_DIR)) {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
  }
  
  const imagePath = path.join(STORAGE_DIR, `scene_${sceneNumber.toString().padStart(3, '0')}.svg`);
  fs.writeFileSync(imagePath, svg);
  
  return {
    scene_number: sceneNumber,
    prompt,
    image_path: imagePath,
    provider: 'mock',
    file_size: Buffer.byteLength(svg),
  };
}

async function downloadAndSaveImage(imageUrl: string, sceneNumber: number): Promise<string> {
  try {
    // Ensure storage directory exists
    if (!fs.existsSync(STORAGE_DIR)) {
      fs.mkdirSync(STORAGE_DIR, { recursive: true });
    }
    
    const response = await axios.get(imageUrl, {
      responseType: 'arraybuffer',
      timeout: 30000,
    });
    
    const imagePath = path.join(STORAGE_DIR, `scene_${sceneNumber.toString().padStart(3, '0')}.png`);
    fs.writeFileSync(imagePath, response.data);
    
    logger.info({ imagePath }, 'Image saved');
    return imagePath;
  } catch (err) {
    logger.error({ err, imageUrl }, 'Error downloading image');
    throw err;
  }
}

async function saveBase64Image(base64Data: string, sceneNumber: number): Promise<string> {
  // Ensure storage directory exists
  if (!fs.existsSync(STORAGE_DIR)) {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
  }
  
  const imagePath = path.join(STORAGE_DIR, `scene_${sceneNumber.toString().padStart(3, '0')}.png`);
  const buffer = Buffer.from(base64Data, 'base64');
  fs.writeFileSync(imagePath, buffer);
  
  return imagePath;
}

export async function generateImagesForScenes(
  prompts: Array<{ scene_number: number; visual_description: string }>,
  provider: ImageProvider = 'openai'
): Promise<ImageGenerationResult[]> {
  const results: ImageGenerationResult[] = [];
  
  logger.info({ count: prompts.length, provider }, 'Generating images for scenes');
  
  for (const { scene_number, visual_description } of prompts) {
    try {
      let result: ImageGenerationResult;
      
      switch (provider) {
        case 'stability':
          result = await generateImageStabilityAI(visual_description, scene_number);
          break;
        case 'mock':
          result = await generateMockImage(visual_description, scene_number);
          break;
        case 'openai':
        default:
          result = await generateImageDALLE(visual_description, scene_number);
          break;
      }
      
      results.push(result);
    } catch (err) {
      logger.error({ err, scene_number }, 'Error generating image for scene');
      
      // Fallback to mock image
      try {
        const mockResult = await generateMockImage(visual_description, scene_number);
        results.push(mockResult);
      } catch (mockErr) {
        logger.error({ err: mockErr }, 'Error generating mock image');
      }
    }
  }
  
  return results;
}

export async function listGeneratedImages(): Promise<string[]> {
  if (!fs.existsSync(STORAGE_DIR)) {
    return [];
  }
  
  return fs.readdirSync(STORAGE_DIR).map(file => path.join(STORAGE_DIR, file));
}
