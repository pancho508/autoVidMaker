import logger from '../utils/logger.js';
import { discoverBooks } from '../books/bookDiscoveryService.js';
import { getBooksByStatus, updateBookStatus } from '../books/bookRepository.js';
import { Book } from '../models/book.js';
import { fetchBookContent, extractText, cleanText } from '../books/fetchBookText.js';
import { processBook } from '../books/processBook.js';
import { saveChapters } from '../summarizer/chapterRepository.js';
import { summarizeChapter, summarizeBook } from '../summarizer/chapterSummarizer.js';
import { generateYouTubeScript } from '../summarizer/youtubeScriptGenerator.js';
import { saveScript } from '../summarizer/scriptRepository.js';
import { generateVoiceNarration } from '../voice/generateVoice.js';
import { splitScriptSegments, generateScenePrompts } from '../visuals/scenePlanner.js';
import { generateImagesForScenes } from '../visuals/imageGenerator.js';
import { assembleVideo, generateSubtitles } from '../video/videoAssembler.js';
import { generateThumbnail } from '../video/thumbnailGenerator.js';
import { saveVideo, updateVideoStatus } from '../video/videoRepository.js';
import { generateYouTubeMetadata } from '../youtube/youtubeMetadataGenerator.js';
import { uploadVideoToYouTube, uploadThumbnailToYouTube } from '../youtube/youtubeUploader.js';
import { createJob, updateJobStatus, updateJobStarted, updateJobCompleted, updateJobFailed } from './jobRepository.js';

export interface PipelineResult {
  book_id: string;
  status: 'success' | 'failed' | 'partial';
  video_id?: string;
  youtube_video_url?: string;
  errors: string[];
  duration_ms: number;
}

export async function runFullPipeline(book: Book): Promise<PipelineResult> {
  const startTime = Date.now();
  const errors: string[] = [];
  let videoId: string | undefined;
  let youtubeUrl: string | undefined;
  
  try {
    logger.info({ book_id: book.id, title: book.title }, '📽️ Starting video generation pipeline');
    
    // Create job
    const job = await createJob({
      book_id: book.id,
      job_type: 'video_generation',
      status: 'pending',
      progress: 0,
      retry_count: 0,
      max_retries: 3,
    });
    
    await updateJobStarted(job.id);
    await updateBookStatus(book.id, 'processing');
    
    // Step 1: Download book
    logger.info({ book_id: book.id }, '📥 Step 1: Downloading book content');
    if (!book.download_url) {
      throw new Error('No download URL available');
    }
    
    const bookContent = await fetchBookContent(book.download_url, book.id);
    await updateJobStatus(job.id, 'running', 10);
    
    // Step 2: Extract and process text
    logger.info({ book_id: book.id }, '📄 Step 2: Extracting and processing text');
    let rawText: string;
    
    try {
      rawText = await extractText(bookContent.fileName, 'pdf');
    } catch {
      // Fallback to treating as raw text
      rawText = bookContent.content;
    }
    
    const cleanedText = await cleanText(rawText);
    const chapters = await processBook(cleanedText, book.id);
    await saveChapters(
      chapters.map(ch => ({
        book_id: book.id,
        chapter_number: ch.chapter_number,
        title: ch.title,
        raw_text: ch.raw_text,
        token_count: ch.token_count,
        status: 'raw' as const,
      }))
    );
    await updateJobStatus(job.id, 'running', 20);
    
    // Step 3: Summarize
    logger.info({ book_id: book.id }, '🤖 Step 3: Generating summaries');
    const chapterSummaries: string[] = [];
    for (const chapter of chapters.slice(0, 5)) {
      // Limit to first 5 chapters for faster processing
      try {
        const result = await summarizeChapter(chapter.raw_text);
        chapterSummaries.push(result.summary);
      } catch (err) {
        logger.warn({ chapter: chapter.chapter_number }, 'Failed to summarize chapter');
        chapterSummaries.push(chapters[0].raw_text.substring(0, 200));
      }
    }
    
    const bookSummaryResult = await summarizeBook(chapterSummaries);
    await updateJobStatus(job.id, 'running', 30);
    
    // Step 4: Generate script
    logger.info({ book_id: book.id }, '📝 Step 4: Generating YouTube script');
    const scriptResult = await generateYouTubeScript(bookSummaryResult.summary, bookSummaryResult.keyPoints);
    
    const savedScript = await saveScript({
      book_id: book.id,
      content: scriptResult.fullScript,
      hook: scriptResult.hook,
      introduction: scriptResult.introduction,
      key_ideas: scriptResult.keyIdeas,
      examples: scriptResult.examples,
      lessons: scriptResult.lessons,
      conclusion: scriptResult.conclusion,
      call_to_action: scriptResult.callToAction,
      word_count: scriptResult.wordCount,
      estimated_duration_seconds: scriptResult.estimatedDuration,
      status: 'generated' as const,
    });
    await updateJobStatus(job.id, 'running', 40);
    
    // Step 5: Generate voice
    logger.info({ book_id: book.id }, '🎤 Step 5: Generating voice narration');
    const voiceResult = await generateVoiceNarration(scriptResult.fullScript, undefined, undefined, book.id);
    await updateJobStatus(job.id, 'running', 50);
    
    // Step 6: Plan scenes
    logger.info({ book_id: book.id }, '🎬 Step 6: Planning visual scenes');
    const scriptSegments = splitScriptSegments(scriptResult.fullScript, 10);
    const scenePrompts = await generateScenePrompts(scriptSegments);
    await updateJobStatus(job.id, 'running', 60);
    
    // Step 7: Generate images
    logger.info({ book_id: book.id }, '🖼️ Step 7: Generating scene images');
    const images = await generateImagesForScenes(scenePrompts, 'mock'); // Use mock for demo
    const imagePaths = images.map(img => img.image_path);
    await updateJobStatus(job.id, 'running', 70);
    
    // Step 8: Generate subtitles
    logger.info({ book_id: book.id }, '📼 Step 8: Generating subtitles');
    const subtitlePath = await generateSubtitles(scriptResult.fullScript, `/tmp/subtitles_${book.id}.srt`);
    
    // Step 9: Assemble video
    logger.info({ book_id: book.id }, '🎞️ Step 9: Assembling video');
    const videoResult = await assembleVideo(imagePaths, voiceResult.audioPath, `video_${book.id}.mp4`);
    
    const savedVideo = await saveVideo({
      book_id: book.id,
      script_id: savedScript.id,
      title: book.title,
      description: bookSummaryResult.summary.substring(0, 200),
      duration_seconds: videoResult.duration,
      video_path: videoResult.video_path,
      status: 'generated' as const,
    });
    videoId = savedVideo.id;
    await updateJobStatus(job.id, 'running', 80);
    
    // Step 10: Generate thumbnail
    logger.info({ book_id: book.id }, '📸 Step 10: Generating thumbnail');
    const thumbnailResult = await generateThumbnail(book.title, bookSummaryResult.summary, book.id, true);
    await updateJobStatus(job.id, 'running', 85);
    
    // Step 11: Generate SEO metadata
    logger.info({ book_id: book.id }, '🔍 Step 11: Generating SEO metadata');
    const metadata = await generateYouTubeMetadata(
      book.title,
      book.author || 'Unknown',
      bookSummaryResult.summary,
      bookSummaryResult.keyPoints
    );
    await updateJobStatus(job.id, 'running', 90);
    
    // Step 12: Upload to YouTube
    logger.info({ book_id: book.id }, '🚀 Step 12: Uploading to YouTube');
    const uploadResult = await uploadVideoToYouTube(videoResult.video_path, {
      title: metadata.titles[0],
      description: metadata.description,
      tags: metadata.tags,
      privacyStatus: 'private', // Start private
    });
    
    if (thumbnailResult.thumbnail_url) {
      await uploadThumbnailToYouTube(uploadResult.videoId, thumbnailResult.thumbnail_path);
    }
    
    youtubeUrl = uploadResult.videoUrl;
    
    await updateVideoStatus(
      savedVideo.id,
      'uploaded',
      uploadResult.videoId,
      uploadResult.videoUrl
    );
    
    await updateJobStatus(job.id, 'running', 95);
    
    // Mark as completed
    await updateJobCompleted(job.id);
    await updateBookStatus(book.id, 'completed');
    
    const duration = Date.now() - startTime;
    logger.info({ book_id: book.id, duration_ms: duration }, '✅ Pipeline completed successfully');
    
    return {
      book_id: book.id,
      status: 'success',
      video_id: videoId,
      youtube_video_url: youtubeUrl,
      errors,
      duration_ms: duration,
    };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown error';
    errors.push(errorMsg);
    
    logger.error({ err, book_id: book.id }, '❌ Pipeline failed');
    
    try {
      await updateBookStatus(book.id, 'failed', errorMsg);
    } catch (updateErr) {
      logger.error({ err: updateErr }, 'Error updating book status');
    }
    
    const duration = Date.now() - startTime;
    
    return {
      book_id: book.id,
      status: 'failed',
      errors,
      duration_ms: duration,
    };
  }
}

export async function runDailyPipeline(): Promise<PipelineResult[]> {
  try {
    logger.info('🌅 Starting daily video generation pipeline');
    
    // Discover new books
    const discoveryResult = await discoverBooks();
    logger.info({ discovered: discoveryResult.discovered, saved: discoveryResult.saved }, 'Book discovery complete');
    
    // Process pending books (limit to 1 per day for POC)
    const pendingBooks = await getBooksByStatus('pending');
    const booksToProcess = pendingBooks.slice(0, 1);
    
    logger.info({ count: booksToProcess.length }, 'Processing books');
    
    const results: PipelineResult[] = [];
    
    for (const book of booksToProcess) {
      try {
        const result = await runFullPipeline(book);
        results.push(result);
      } catch (err) {
        logger.error({ err, book_id: book.id }, 'Error in daily pipeline');
        results.push({
          book_id: book.id,
          status: 'failed',
          errors: [err instanceof Error ? err.message : 'Unknown error'],
          duration_ms: 0,
        });
      }
    }
    
    logger.info({ successful: results.filter(r => r.status === 'success').length }, 'Daily pipeline complete');
    
    return results;
  } catch (err) {
    logger.error({ err }, 'Fatal error in daily pipeline');
    throw err;
  }
}
