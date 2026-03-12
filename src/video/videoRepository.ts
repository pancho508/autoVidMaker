import { query } from '../config/db.js';
import { Video } from '../models/video.js';
import logger from '../utils/logger.js';

export async function saveVideo(video: Omit<Video, 'id' | 'created_at' | 'updated_at'>): Promise<Video> {
  const {
    book_id,
    script_id,
    title,
    description,
    thumbnail_url,
    video_url,
    video_path,
    duration_seconds,
  } = video;
  
  try {
    const result = await query(
      `INSERT INTO videos 
       (book_id, script_id, title, description, thumbnail_url, video_url, video_path, duration_seconds, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending')
       RETURNING *`,
      [book_id, script_id, title, description, thumbnail_url, video_url, video_path, duration_seconds]
    );
    
    logger.info({ video_id: result.rows[0].id }, 'Video saved');
    return result.rows[0] as Video;
  } catch (err) {
    logger.error({ err, book_id }, 'Error saving video');
    throw err;
  }
}

export async function getVideoById(id: string): Promise<Video | null> {
  const result = await query('SELECT * FROM videos WHERE id = $1', [id]);
  return result.rows[0] || null;
}

export async function getVideosByBookId(book_id: string): Promise<Video[]> {
  const result = await query('SELECT * FROM videos WHERE book_id = $1 ORDER BY created_at DESC', [book_id]);
  return result.rows as Video[];
}

export async function getVideosByStatus(status: string): Promise<Video[]> {
  const result = await query(
    `SELECT * FROM videos WHERE status = $1 ORDER BY created_at DESC`,
    [status]
  );
  return result.rows as Video[];
}

export async function updateVideoStatus(
  id: string,
  status: string,
  youtube_video_id?: string,
  youtube_url?: string,
  error?: string
): Promise<Video> {
  const result = await query(
    `UPDATE videos SET status = $1, youtube_video_id = $2, youtube_url = $3, error_message = $4, updated_at = CURRENT_TIMESTAMP 
     WHERE id = $5 RETURNING *`,
    [status, youtube_video_id, youtube_url, error, id]
  );
  
  logger.info({ video_id: id, status }, 'Video status updated');
  return result.rows[0] as Video;
}

export async function updateVideoPublished(id: string, youtube_video_id: string): Promise<Video> {
  const result = await query(
    `UPDATE videos SET status = 'published', youtube_video_id = $1, published_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP 
     WHERE id = $2 RETURNING *`,
    [youtube_video_id, id]
  );
  
  logger.info({ video_id: id, youtube_video_id }, 'Video published');
  return result.rows[0] as Video;
}

export async function deleteVideo(id: string): Promise<void> {
  await query('DELETE FROM videos WHERE id = $1', [id]);
  logger.info({ video_id: id }, 'Video deleted');
}
