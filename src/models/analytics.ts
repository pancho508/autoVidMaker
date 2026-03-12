export interface VideoAnalytics {
  id: string;
  video_id: string;
  youtube_video_id: string;
  views: number;
  watch_time_minutes: number;
  average_view_duration_percentage: number;
  click_through_rate: number;
  impressions: number;
  likes: number;
  comments: number;
  shares: number;
  fetched_at: Date;
  created_at: Date;
}

export interface AnalyticsMetrics {
  total_views: number;
  total_watch_time: number;
  average_retention: number;
  top_videos: string[];
}
