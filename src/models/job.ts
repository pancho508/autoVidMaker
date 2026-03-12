export interface Job {
  id: string;
  book_id: string;
  job_type: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'retrying';
  progress: number;
  error_message?: string;
  retry_count: number;
  max_retries: number;
  started_at?: Date;
  completed_at?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface JobResult {
  jobId: string;
  status: string;
  data?: any;
  error?: string;
}
