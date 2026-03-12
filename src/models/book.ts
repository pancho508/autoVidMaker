export interface Book {
  id: string;
  title: string;
  author: string;
  description: string;
  source: 'google_books' | 'open_library' | 'project_gutenberg';
  source_id: string;
  download_url?: string;
  cover_url?: string;
  status: 'pending' | 'downloaded' | 'processed' | 'summarized' | 'completed' | 'failed';
  error_message?: string;
  created_at: Date;
  updated_at: Date;
}

export interface BookMetadata {
  title: string;
  author: string;
  description: string;
  source: string;
  source_id: string;
  download_url?: string;
  cover_url?: string;
  rating?: number;
  publication_date?: string;
}
