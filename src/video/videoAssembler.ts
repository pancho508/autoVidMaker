import ffmpeg from 'fluent-ffmpeg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import logger from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(path.dirname(__filename));

const STORAGE_DIR = path.join(__dirname, '..', '..', 'storage', 'videos');

export interface VideoAssemblyResult {
  video_path: string;
  duration: number;
  file_size: number;
  format: string;
  created_at: Date;
}

export async function assembleVideo(
  images: string[],
  audioPath: string,
  outputName: string = 'video.mp4',
  fps: number = 24,
  musicPath?: string
): Promise<VideoAssemblyResult> {
  return new Promise((resolve, reject) => {
    try {
      logger.info({ imageCount: images.length, audioPath, musicPath }, 'Starting video assembly');
      
      // Ensure storage directory exists
      if (!fs.existsSync(STORAGE_DIR)) {
        fs.mkdirSync(STORAGE_DIR, { recursive: true });
      }
      
      const outputPath = path.join(STORAGE_DIR, outputName);
      
      // Create a concat demux file for images
      const concatFile = path.join(STORAGE_DIR, `${Date.now()}_concat.txt`);
      const concatContent = images
        .map((img, index) => {
          const duration = audioPath ? 5 : 3; // Default 5 or 3 seconds per image
          return `file '${path.resolve(img)}'\nduration ${duration}`;
        })
        .join('\n');
      
      fs.writeFileSync(concatFile, concatContent);
      
      let command = ffmpeg()
        .input(`concat:${concatFile}`)
        .inputOption('-f', 'concat')
        .inputOption('-safe', '0');
      
      // Add audio if provided
      if (audioPath && fs.existsSync(audioPath)) {
        command = command.input(audioPath);
      }
      
      // Add background music if provided
      if (musicPath && fs.existsSync(musicPath)) {
        command = command.input(musicPath);
        command = command
          .complexFilter('[0:v][1:a][2:a]concat=n=1:v=1:a=1[v][a]')
          .map('[v]')
          .map('[a]');
      } else if (audioPath) {
        command = command.map('[0:v]').map('[1:a]');
      }
      
      command
        .videoCodec('libx264')
        .audioCodec('aac')
        .audioBitrate('128k')
        .fps(fps)
        .on('start', (cmdline) => {
          logger.info({ cmdline }, 'FFmpeg process started');
        })
        .on('progress', (progress) => {
          logger.debug({ progress }, 'FFmpeg progress');
        })
        .on('end', () => {
          // Clean up concat file
          try {
            fs.unlinkSync(concatFile);
          } catch (err) {
            logger.warn('Failed to delete concat file');
          }
          
          const stats = fs.statSync(outputPath);
          logger.info({ outputPath, fileSize: stats.size }, 'Video assembly complete');
          
          resolve({
            video_path: outputPath,
            duration: 0, // Would need ffprobe to get actual duration
            file_size: stats.size,
            format: 'mp4',
            created_at: new Date(),
          });
        })
        .on('error', (err) => {
          logger.error({ err }, 'FFmpeg error');
          reject(err);
        })
        .save(outputPath);
    } catch (err) {
      logger.error({ err }, 'Error assembling video');
      reject(err);
    }
  });
}

export async function addSubtitles(
  videoPath: string,
  subtitlePath: string,
  outputName: string = 'video_with_subs.mp4'
): Promise<VideoAssemblyResult> {
  return new Promise((resolve, reject) => {
    try {
      logger.info({ videoPath, subtitlePath }, 'Adding subtitles to video');
      
      const outputPath = path.join(STORAGE_DIR, outputName);
      
      ffmpeg(videoPath)
        .input(subtitlePath)
        .complexFilter(`[0:v]subtitles='${subtitlePath}'[subbed]`)
        .map('[subbed]')
        .map('[0:a]')
        .videoCodec('libx264')
        .audioCodec('aac')
        .on('end', () => {
          const stats = fs.statSync(outputPath);
          logger.info({ outputPath }, 'Subtitles added');
          
          resolve({
            video_path: outputPath,
            duration: 0,
            file_size: stats.size,
            format: 'mp4',
            created_at: new Date(),
          });
        })
        .on('error', reject)
        .save(outputPath);
    } catch (err) {
      logger.error({ err }, 'Error adding subtitles');
      reject(err);
    }
  });
}

export async function generateSubtitles(script: string, outputPath: string): Promise<string> {
  try {
    logger.info({ scriptLength: script.length }, 'Generating subtitles');
    
    // Simple subtitle generation - assumes 150 words per minute
    const sentences = script.split(/(?<=[.!?])\s+/);
    const subtitles: string[] = [];
    
    const wordsPerSecond = 150 / 60; // ~2.5 words per second
    let timeInSeconds = 0;
    let subtitleIndex = 1;
    
    for (const sentence of sentences) {
      const words = sentence.split(/\s+/).length;
      const durationSeconds = Math.ceil(words / wordsPerSecond);
      
      const startTime = formatTimestamp(timeInSeconds);
      const endTime = formatTimestamp(timeInSeconds + durationSeconds);
      
      subtitles.push(`${subtitleIndex}\n${startTime} --> ${endTime}\n${sentence}\n`);
      
      timeInSeconds += durationSeconds;
      subtitleIndex++;
    }
    
    const srtContent = subtitles.join('\n');
    
    // Ensure output directory exists
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    
    fs.writeFileSync(outputPath, srtContent);
    
    logger.info({ outputPath, subtitleCount: subtitles.length }, 'Subtitles generated');
    return outputPath;
  } catch (err) {
    logger.error({ err }, 'Error generating subtitles');
    throw err;
  }
}

function formatTimestamp(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const millis = Math.floor((seconds % 1) * 1000);
  
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(millis).padStart(3, '0')}`;
}

export async function getVideoStats(videoPath: string): Promise<{ duration: number; resolution: string; fileSize: number }> {
  return new Promise((resolve, reject) => {
    try {
      ffmpeg.ffprobe(videoPath, (err, metadata) => {
        if (err) {
          logger.error({ err }, 'Error probing video');
          reject(err);
          return;
        }
        
        const stream = metadata.streams.find(s => s.codec_type === 'video');
        
        resolve({
          duration: metadata.format.duration || 0,
          resolution: stream ? `${stream.width}x${stream.height}` : 'unknown',
          fileSize: fs.statSync(videoPath).size,
        });
      });
    } catch (err) {
      logger.error({ err }, 'Error getting video stats');
      reject(err);
    }
  });
}

export async function listGeneratedVideos(): Promise<string[]> {
  if (!fs.existsSync(STORAGE_DIR)) {
    return [];
  }
  
  return fs.readdirSync(STORAGE_DIR)
    .filter(file => file.endsWith('.mp4'))
    .map(file => path.join(STORAGE_DIR, file));
}
