import { query } from '../config/db.js';
import { Job } from '../models/job.js';
import logger from '../utils/logger.js';

export async function createJob(job: Omit<Job, 'id' | 'created_at' | 'updated_at'>): Promise<Job> {
  try {
    const result = await query(
      `INSERT INTO jobs (book_id, job_type, status, progress, retry_count, max_retries)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [job.book_id, job.job_type, 'pending', 0, 0, job.max_retries || 3]
    );
    
    logger.info({ job_id: result.rows[0].id }, 'Job created');
    return result.rows[0] as Job;
  } catch (err) {
    logger.error({ err }, 'Error creating job');
    throw err;
  }
}

export async function getJobById(id: string): Promise<Job | null> {
  const result = await query('SELECT * FROM jobs WHERE id = $1', [id]);
  return result.rows[0] || null;
}

export async function getJobsByBookId(book_id: string): Promise<Job[]> {
  const result = await query(
    `SELECT * FROM jobs WHERE book_id = $1 ORDER BY created_at DESC`,
    [book_id]
  );
  return result.rows as Job[];
}

export async function getJobsByStatus(status: string): Promise<Job[]> {
  const result = await query(
    `SELECT * FROM jobs WHERE status = $1 ORDER BY created_at DESC`,
    [status]
  );
  return result.rows as Job[];
}

export async function updateJobStatus(id: string, status: string, progress?: number, error?: string): Promise<Job> {
  const result = await query(
    `UPDATE jobs SET status = $1, progress = $2, error_message = $3, updated_at = CURRENT_TIMESTAMP 
     WHERE id = $4 RETURNING *`,
    [status, progress, error, id]
  );
  
  logger.info({ job_id: id, status }, 'Job status updated');
  return result.rows[0] as Job;
}

export async function updateJobStarted(id: string): Promise<Job> {
  const result = await query(
    `UPDATE jobs SET status = 'running', started_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP 
     WHERE id = $1 RETURNING *`,
    [id]
  );
  
  return result.rows[0] as Job;
}

export async function updateJobCompleted(id: string): Promise<Job> {
  const result = await query(
    `UPDATE jobs SET status = 'completed', completed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP 
     WHERE id = $1 RETURNING *`,
    [id]
  );
  
  logger.info({ job_id: id }, 'Job completed');
  return result.rows[0] as Job;
}

export async function updateJobFailed(id: string, error: string, retry: boolean = false): Promise<Job> {
  const newStatus = retry ? 'retrying' : 'failed';
  const result = await query(
    `UPDATE jobs SET status = $1, error_message = $2, retry_count = retry_count + 1, updated_at = CURRENT_TIMESTAMP 
     WHERE id = $3 RETURNING *`,
    [newStatus, error, id]
  );
  
  logger.info({ job_id: id, status: newStatus }, 'Job status updated');
  return result.rows[0] as Job;
}

export async function deleteJob(id: string): Promise<void> {
  await query('DELETE FROM jobs WHERE id = $1', [id]);
  logger.info({ job_id: id }, 'Job deleted');
}
