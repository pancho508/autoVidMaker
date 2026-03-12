export interface Chapter {
  id: string;
  book_id: string;
  chapter_number: number;
  title?: string;
  raw_text: string;
  token_count: number;
  summary?: string;
  status: 'raw' | 'processed' | 'summarized' | 'failed';
  error_message?: string;
  created_at: Date;
  updated_at: Date;
}

export interface ChapterSummary {
  chapter_id: string;
  summary: string;
  key_points: string[];
  token_count: number;
}
