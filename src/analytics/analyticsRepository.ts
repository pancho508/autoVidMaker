import { query } from '../config/db.js';
import { VideoAnalytics } from '../models/analytics.js';
import logger from '../utils/logger.js';

export async function saveAnalytics(analytics: Omit<VideoAnalytics, 'id' | 'created_at'>): Promise<VideoAnalytics> {
  const {
    video_id,
    youtube_video_id,
    views,
    watch_time_minutes,
    average_view_duration_percentage,
    click_through_rate,
    impressions,
    likes,
    comments,
    shares,
    fetched_at,
  } = analytics;
  
  try {
    const result = await query(
      `INSERT INTO analytics 
       (video_id, youtube_video_id, views, watch_time_minutes, average_view_duration_percentage, 
        click_through_rate, impressions, likes, comments, shares, fetched_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        video_id,
        youtube_video_id,
        views,
        watch_time_minutes,
        average_view_duration_percentage,
        click_through_rate,
        impressions,
        likes,
        comments,
        shares,
        fetched_at,
      ]
    );
    
    logger.info({ video_id, views }, 'Analytics saved');
    return result.rows[0] as VideoAnalytics;
  } catch (err) {
    logger.error({ err, video_id }, 'Error saving analytics');
    throw err;
  }
}

export async function getAnalyticsByVideoId(video_id: string): Promise<VideoAnalytics[]> {
  const result = await query(
    `SELECT * FROM analytics WHERE video_id = $1 ORDER BY fetched_at DESC`,
    [video_id]
  );
  return result.rows as VideoAnalytics[];
}

export async function getLatestAnalytics(video_id: string): Promise<VideoAnalytics | null> {
  const result = await query(
    `SELECT * FROM analytics WHERE video_id = $1 ORDER BY fetched_at DESC LIMIT 1`,
    [video_id]
  );
  return result.rows[0] || null;
}

export async function getAnalyticsByYoutubeId(youtube_video_id: string): Promise<VideoAnalytics[]> {
  const result = await query(
    `SELECT * FROM analytics WHERE youtube_video_id = $1 ORDER BY fetched_at DESC`,
    [youtube_video_id]
  );
  return result.rows as VideoAnalytics[];
}
