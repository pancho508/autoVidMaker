export interface Video {
  id: string;
  book_id: string;
  script_id: string;
  title: string;
  description: string;
  thumbnail_url?: string;
  video_url?: string;
  video_path?: string;
  youtube_video_id?: string;
  youtube_url?: string;
  duration_seconds: number;
  status: 'pending' | 'processing' | 'generated' | 'uploaded' | 'published' | 'failed';
  error_message?: string;
  published_at?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface VideoAssets {
  audio_path: string;
  images: string[];
  subtitle_path?: string;
  music_path?: string;
}
