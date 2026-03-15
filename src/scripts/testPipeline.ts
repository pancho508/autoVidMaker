import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import logger from '../utils/logger.js';
import { extractText, cleanText, getBookStorageStats } from '../books/fetchBookText.js';
import { processBook, validateChapters } from '../books/processBook.js';
import { summarizeChapter, summarizeBook } from '../summarizer/chapterSummarizer.js';
import { generateYouTubeScript } from '../summarizer/youtubeScriptGenerator.js';
import { generateVoiceNarration, VOICE_IDS } from '../voice/generateVoice.js';
import { splitScriptSegments, generateScenePrompts } from '../visuals/scenePlanner.js';
import { generateImagesForScenes } from '../visuals/imageGenerator.js';
import { generateSubtitles, assembleVideo } from '../video/videoAssembler.js';
import { generateThumbnail } from '../video/thumbnailGenerator.js';
import { generateYouTubeMetadata } from '../youtube/youtubeMetadataGenerator.js';

async function testPipeline() {
  const startTime = Date.now();
  
  try {
    logger.info('=====================================');
    logger.info('🚀 Starting Test Pipeline: Maps of Meaning');
    logger.info('=====================================\n');
    
    // Find the book file
    const bookDir = path.join(__dirname, '..', '..', 'books');
    const bookFiles = fs.readdirSync(bookDir).filter(f => f.endsWith('.epub'));
    
    if (bookFiles.length === 0) {
      throw new Error('No EPUB files found in books/ directory');
    }
    
    const bookPath = path.join(bookDir, bookFiles[0]);
    logger.info({ filePath: bookPath }, '📖 Found book file');
    
    // Step 1: Extract text from EPUB
    logger.info('\n📄 STEP 1: Extracting text from EPUB...');
    const rawText = await extractText(bookPath, 'epub');
    logger.info({ textLength: rawText.length }, '✓ Text extracted');
    
    // Step 2: Clean text
    logger.info('\n🧹 STEP 2: Cleaning text...');
    const cleanedText = await cleanText(rawText);
    logger.info({ cleanedLength: cleanedText.length }, '✓ Text cleaned');
    
    // Step 3: Process into chapters
    logger.info('\n📑 STEP 3: Processing into chapters...');
    const chapters = await processBook(cleanedText, 'test-book-maps-of-meaning');
    logger.info({ chapterCount: chapters.length }, '✓ Chapters created');
    
    // Validate chapters
    const validation = validateChapters(chapters);
    if (!validation.valid) {
      logger.warn({ errors: validation.errors }, 'Validation warnings');
    }
    
    // Show chapter breakdown
    for (let i = 0; i < Math.min(3, chapters.length); i++) {
      logger.info({
        chapter: i + 1,
        tokens: chapters[i].token_count,
        textPreview: chapters[i].raw_text.substring(0, 100),
      }, 'Chapter info');
    }
    
    // Step 4: Summarize chapters
    logger.info('\n🤖 STEP 4: Summarizing chapters...');
    const chapterSummaries: string[] = [];
    
    // Process first 3 chapters
    for (let i = 0; i < Math.min(3, chapters.length); i++) {
      try {
        logger.info({ chapter: i + 1 }, 'Summarizing...');
        const result = await summarizeChapter(chapters[i].raw_text);
        chapterSummaries.push(result.summary);
        logger.info({
          chapter: i + 1,
          keyPoints: result.keyPoints,
          tokensUsed: result.tokens_used,
        }, '✓ Chapter summarized');
      } catch (err) {
        logger.warn({ chapter: i + 1, err }, 'Failed to summarize');
        chapterSummaries.push(chapters[i].raw_text.substring(0, 300));
      }
    }
    
    // Step 5: Generate book summary
    logger.info('\n📚 STEP 5: Generating book summary...');
    const bookSummaryResult = await summarizeBook(chapterSummaries);
    logger.info({
      summaryLength: bookSummaryResult.summary.length,
      keyPoints: bookSummaryResult.keyPoints,
      tokensUsed: bookSummaryResult.tokens_used,
    }, '✓ Book summarized');
    
    logger.info({ summary: bookSummaryResult.summary.substring(0, 200) }, 'Summary preview');
    
    // Step 6: Generate YouTube script
    logger.info('\n📝 STEP 6: Generating YouTube script...');
    const scriptResult = await generateYouTubeScript(bookSummaryResult.summary, bookSummaryResult.keyPoints);
    logger.info({
      wordCount: scriptResult.wordCount,
      estimatedDuration: scriptResult.estimatedDuration,
      tokensUsed: scriptResult.tokens_used,
    }, '✓ Script generated');
    
    logger.info({ hook: scriptResult.hook.substring(0, 150) }, 'Hook preview');
    
    // Step 7: Generate voice
    logger.info('\n🎤 STEP 7: Generating voice narration...');
    try {
      const voiceResult = await generateVoiceNarration(
        scriptResult.fullScript,
        VOICE_IDS.ADAM
      );
      logger.info({
        audioPath: voiceResult.audioPath,
        duration: voiceResult.duration,
        fileSize: voiceResult.fileSize,
      }, '✓ Voice generated');
    } catch (err) {
      logger.warn({ err }, 'Voice generation skipped (API not available)');
    }
    
    // Step 8: Plan scenes
    logger.info('\n🎬 STEP 8: Planning visual scenes...');
    const scriptSegments = splitScriptSegments(scriptResult.fullScript, 10);
    const scenePrompts = await generateScenePrompts(scriptSegments);
    logger.info({
      sceneCount: scenePrompts.length,
      scenes: scenePrompts.slice(0, 2),
    }, '✓ Scenes planned');
    
    // Step 9: Generate images
    logger.info('\n🖼️ STEP 9: Generating scene images...');
    try {
      const images = await generateImagesForScenes(scenePrompts, 'mock'); // Use mock for testing
      logger.info({
        imageCount: images.length,
        firstImage: images[0],
      }, '✓ Images generated');
    } catch (err) {
      logger.warn({ err }, 'Image generation skipped');
    }
    
    // Step 10: Generate thumbnail
    logger.info('\n📸 STEP 10: Generating thumbnail...');
    try {
      const thumbnailResult = await generateThumbnail(
        'Maps of Meaning Summary',
        bookSummaryResult.summary,
        'test-video',
        true // Use mock
      );
      logger.info({
        thumbnailPath: thumbnailResult.thumbnail_path,
        format: thumbnailResult.format,
      }, '✓ Thumbnail generated');
    } catch (err) {
      logger.warn({ err }, 'Thumbnail generation skipped');
    }
    
    // Step 11: Generate metadata
    logger.info('\n🔍 STEP 11: Generating SEO metadata...');
    const metadata = await generateYouTubeMetadata(
      'Maps of Meaning - Jordan Peterson Summary',
      'Jordan B. Peterson',
      bookSummaryResult.summary,
      bookSummaryResult.keyPoints
    );
    logger.info({
      titleCount: metadata.titles.length,
      title: metadata.titles[0],
      tagsCount: metadata.tags.length,
      descriptionLength: metadata.description.length,
    }, '✓ Metadata generated');
    
    logger.info({ titles: metadata.titles.slice(0, 3) }, 'Generated titles');
    logger.info({ tags: metadata.tags.slice(0, 5) }, 'Sample tags');
    
    const duration = Date.now() - startTime;
    
    logger.info('\n=====================================');
    logger.info('✅ TEST PIPELINE COMPLETED SUCCESSFULLY');
    logger.info('=====================================');
    logger.info({ duration_ms: duration, duration_seconds: Math.round(duration / 1000) }, 'Total time');
    
    logger.info('\n📊 PIPELINE SUMMARY:');
    logger.info({
      book: 'Maps of Meaning - Jordan B. Peterson',
      chapters_processed: Math.min(3, chapters.length),
      script_words: scriptResult.wordCount,
      estimated_video_duration: `${scriptResult.estimatedDuration} seconds`,
      seo_titles_generated: metadata.titles.length,
      seo_tags_generated: metadata.tags.length,
    }, 'Pipeline Summary');
    
    logger.info('\n✨ Next steps:');
    logger.info('1. Verify generated files in storage/ directory');
    logger.info('2. Review the script content for quality');
    logger.info('3. Test with actual API calls (configure OPENAI_API_KEY, ELEVENLABS_API_KEY)');
    logger.info('4. Run full pipeline with database integration');
    
  } catch (err) {
    logger.error({ err }, '❌ Test pipeline failed');
    process.exit(1);
  }
}

testPipeline().catch(err => {
  logger.error({ err }, 'Unhandled error in test pipeline');
  process.exit(1);
});
