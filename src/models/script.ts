export interface Script {
  id: string;
  book_id: string;
  content: string;
  hook: string;
  introduction: string;
  key_ideas: string;
  examples: string;
  lessons: string;
  conclusion: string;
  call_to_action: string;
  word_count: number;
  estimated_duration_seconds: number;
  status: 'pending' | 'generated' | 'reviewed' | 'approved' | 'failed';
  error_message?: string;
  created_at: Date;
  updated_at: Date;
}

export interface YouTubeScript {
  hook: string;
  introduction: string;
  keyIdeas: string[];
  examples: string[];
  lessons: string[];
  conclusion: string;
  callToAction: string;
}
