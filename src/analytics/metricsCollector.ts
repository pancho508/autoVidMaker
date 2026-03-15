import { query } from '../config/db.js';
import { saveAnalytics } from './analyticsRepository.js';
import logger from '../utils/logger.js';

export interface AnalyticsSnapshot {
  totalVideos: number;
  totalViews: number;
  averageViews: number;
  totalWatchTime: number;
  averageRetention: number;
  topVideos: Array<{
    videoId: string;
    title: string;
    views: number;
    watchTime: number;
  }>;
}

export interface PerformanceMetrics {
  pipelineSuccessRate: number;
  averagePipelineDuration: number;
  videosPerDay: number;
  totalProcessedBooks: number;
}

export async function getAnalyticsSnapshot(): Promise<AnalyticsSnapshot> {
  try {
    logger.info('Fetching analytics snapshot');

    // Get total videos and views
    const videosResult = await query(
      `SELECT 
        COUNT(*) as total_videos,
        COALESCE(SUM(a.views), 0) as total_views,
        COALESCE(AVG(a.views), 0) as average_views
       FROM videos v
       LEFT JOIN analytics a ON v.id = a.video_id
       WHERE v.status = 'published'`
    );

    const videoStats = videosResult.rows[0] || {
      total_videos: 0,
      total_views: 0,
      average_views: 0,
    };

    // Get watch time stats
    const watchTimeResult = await query(
      `SELECT 
        COALESCE(SUM(watch_time_minutes), 0) as total_watch_time,
        COALESCE(AVG(average_view_duration_percentage), 0) as average_retention
       FROM analytics`
    );

    const watchTimeStats = watchTimeResult.rows[0] || {
      total_watch_time: 0,
      average_retention: 0,
    };

    // Get top videos
    const topVideosResult = await query(
      `SELECT 
        v.id as video_id,
        v.title,
        COALESCE(a.views, 0) as views,
        COALESCE(a.watch_time_minutes, 0) as watch_time
       FROM videos v
       LEFT JOIN analytics a ON v.id = a.video_id
       WHERE v.status = 'published'
       ORDER BY COALESCE(a.views, 0) DESC
       LIMIT 10`
    );

    logger.info(
      {
        total_videos: videoStats.total_videos,
        total_views: videoStats.total_views,
      },
      'Analytics snapshot generated'
    );

    return {
      totalVideos: videoStats.total_videos,
      totalViews: videoStats.total_views,
      averageViews: videoStats.average_views,
      totalWatchTime: watchTimeStats.total_watch_time,
      averageRetention: watchTimeStats.average_retention,
      topVideos: topVideosResult.rows.map((row: any) => ({
        videoId: row.video_id,
        title: row.title,
        views: row.views,
        watchTime: row.watch_time,
      })),
    };
  } catch (err) {
    logger.error({ err }, 'Error fetching analytics snapshot');
    throw err;
  }
}

export async function getPipelinePerformanceMetrics(): Promise<PerformanceMetrics> {
  try {
    logger.info('Computing pipeline performance metrics');

    // Get job statistics
    const jobStats = await query(
      `SELECT 
        COUNT(*) as total_jobs,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_jobs,
        AVG(EXTRACT(EPOCH FROM (completed_at - started_at))) as average_duration_seconds
       FROM jobs
       WHERE started_at IS NOT NULL`
    );

    const jobs = jobStats.rows[0] || {
      total_jobs: 0,
      completed_jobs: 0,
      average_duration_seconds: 0,
    };

    const successRate =
      jobs.total_jobs > 0 ? (jobs.completed_jobs / jobs.total_jobs) * 100 : 0;

    // Get books processed
    const booksResult = await query(
      `SELECT COUNT(*) as total_books FROM books WHERE status = 'completed'`
    );

    const totalBooks = booksResult.rows[0]?.total_books || 0;

    // Get videos generated in last 24 hours
    const videosResult = await query(
      `SELECT COUNT(*) as videos_24h FROM videos 
       WHERE created_at > NOW() - INTERVAL '24 hours'`
    );

    const videosPerDay = videosResult.rows[0]?.videos_24h || 0;

    logger.info(
      {
        success_rate: successRate,
        average_duration: jobs.average_duration_seconds,
      },
      'Pipeline performance metrics computed'
    );

    return {
      pipelineSuccessRate: successRate,
      averagePipelineDuration: jobs.average_duration_seconds || 0,
      videosPerDay,
      totalProcessedBooks: totalBooks,
    };
  } catch (err) {
    logger.error({ err }, 'Error computing pipeline metrics');
    throw err;
  }
}

export async function getBookRecommendations(): Promise<Array<{
  bookId: string;
  title: string;
  reason: string;
}>> {
  try {
    logger.info('Generating book recommendations');

    // Get books with highest potential (long description, recent, trending)
    const recommendations = await query(
      `SELECT 
        id, title,
        CASE 
          WHEN status = 'pending' THEN 'Not yet processed'
          WHEN status = 'processing' THEN 'Being processed'
          ELSE 'Ready for reprocessing'
        END as reason
       FROM books
       WHERE status IN ('pending', 'processing')
       ORDER BY created_at DESC
       LIMIT 10`
    );

    return recommendations.rows.map((row: any) => ({
      bookId: row.id,
      title: row.title,
      reason: row.reason,
    }));
  } catch (err) {
    logger.error({ err }, 'Error generating recommendations');
    throw err;
  }
}

export async function trackJobMetrics(jobId: string): Promise<{
  startTime: Date;
  endTime: Date;
  duration: number;
  status: string;
}> {
  try {
    const result = await query(
      `SELECT 
        started_at, completed_at, status,
        EXTRACT(EPOCH FROM (completed_at - started_at)) as duration_seconds
       FROM jobs
       WHERE id = $1`,
      [jobId]
    );

    if (result.rows.length === 0) {
      throw new Error(`Job ${jobId} not found`);
    }

    const job = result.rows[0];

    logger.info(
      {
        jobId,
        status: job.status,
        duration: job.duration_seconds,
      },
      'Job metrics tracked'
    );

    return {
      startTime: job.started_at,
      endTime: job.completed_at,
      duration: job.duration_seconds,
      status: job.status,
    };
  } catch (err) {
    logger.error({ err, jobId }, 'Error tracking job metrics');
    throw err;
  }
}
