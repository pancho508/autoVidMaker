import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import logger from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(path.dirname(__filename));

const STORAGE_DIR = path.join(__dirname, '..', '..', 'storage', 'audio');
const ELEVENLABS_API = 'https://api.elevenlabs.io/v1';

interface VoiceGenerationResult {
  audioPath: string;
  duration: number; // in seconds
  fileSize: number;
  format: 'mp3' | 'wav';
}

interface VoiceSettings {
  stability: number; // 0-1
  similarity_boost: number; // 0-1
}

const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  stability: 0.5,
  similarity_boost: 0.75,
};

// Common ElevenLabs voice IDs
export const VOICE_IDS = {
  ADAM: 'pNInz6obpgDQGcFmaJqB', // American male
  BELLA: 'EXAVITQu4vr4xnSDxMaL', // American female
  CHRIS: 'iP3nJ0z0nHCn7gsJjGmT', // British male
  RACHEL: '21m00Tcm4ijWAziqIUPA', // American female (energetic)
};

export async function generateVoiceNarration(
  script: string,
  voiceId: string = VOICE_IDS.ADAM,
  voiceSettings: VoiceSettings = DEFAULT_VOICE_SETTINGS,
  videoId?: string
): Promise<VoiceGenerationResult> {
  try {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    
    if (!apiKey) {
      throw new Error('ELEVENLABS_API_KEY not configured');
    }
    
    logger.info({ scriptLength: script.length, voiceId }, 'Generating voice narration with ElevenLabs');
    
    // Ensure storage directory exists
    if (!fs.existsSync(STORAGE_DIR)) {
      fs.mkdirSync(STORAGE_DIR, { recursive: true });
    }
    
    // Call ElevenLabs API
    const response = await axios.post(
      `${ELEVENLABS_API}/text-to-speech/${voiceId}`,
      {
        text: script,
        model_id: 'eleven_monolingual_v1',
        voice_settings: voiceSettings,
      },
      {
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
        },
        responseType: 'arraybuffer',
        timeout: 60000,
      }
    );
    
    // Save audio file
    const fileName = `narration_${videoId || Date.now()}.mp3`;
    const audioPath = path.join(STORAGE_DIR, fileName);
    
    fs.writeFileSync(audioPath, response.data);
    
    // Estimate duration (roughly 150 words per minute, 3-4 characters per word, so ~150 chars per min = 2.5 chars/sec)
    const estimatedDuration = Math.ceil(script.length / 2.5);
    const fileSize = response.data.length;
    
    logger.info({ audioPath, duration: estimatedDuration, fileSize }, 'Voice narration generated');
    
    return {
      audioPath,
      duration: estimatedDuration,
      fileSize,
      format: 'mp3',
    };
  } catch (err) {
    logger.error({ err }, 'Error generating voice narration');
    throw err;
  }
}

export async function generateVoiceInBatches(
  scripts: string[],
  voiceId: string = VOICE_IDS.ADAM,
  concurrency: number = 2
): Promise<VoiceGenerationResult[]> {
  const results: VoiceGenerationResult[] = [];
  
  logger.info({ count: scripts.length, concurrency }, 'Generating voice narrations in batches');
  
  for (let i = 0; i < scripts.length; i += concurrency) {
    const batch = scripts.slice(i, i + concurrency);
    const batchPromises = batch.map((script, idx) =>
      generateVoiceNarration(script, voiceId, DEFAULT_VOICE_SETTINGS, `batch_${i}_${idx}`)
        .catch(err => {
          logger.error({ err, index: i + idx }, 'Error in batch voice generation');
          throw err;
        })
    );
    
    const batchResults = await Promise.all(batchPromises);
    results.push(...batchResults);
  }
  
  return results;
}

export async function getAudioMetadata(audioPath: string): Promise<{ duration: number; fileSize: number }> {
  try {
    if (!fs.existsSync(audioPath)) {
      throw new Error(`Audio file not found: ${audioPath}`);
    }
    
    const stats = fs.statSync(audioPath);
    
    return {
      fileSize: stats.size,
      duration: 0, // Would need ffprobe to get actual duration
    };
  } catch (err) {
    logger.error({ err, audioPath }, 'Error reading audio metadata');
    throw err;
  }
}

export function listAvailableVoices(): { id: string; name: string }[] {
  return Object.entries(VOICE_IDS).map(([name, id]) => ({
    id,
    name,
  }));
}
