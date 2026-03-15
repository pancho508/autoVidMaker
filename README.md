# autoVidMaker

## Autonomous YouTube Book Summary Video Generation System

A fully automated pipeline that discovers books, summarizes them using AI, generates scripts, produces narration, creates visual content, assembles videos, and uploads to YouTube with minimal human intervention.

## Features

- **📚 Book Discovery**: Automatically discover trending books from Google Books and Open Library
- **🤖 AI Summarization**: Use OpenAI API to generate chapter summaries and book overviews
- **📝 Script Generation**: Create engaging YouTube scripts with hooks, lessons, and CTAs
- **🎤 Voice Narration**: Generate realistic narration using ElevenLabs API
- **🖼️ Visual Generation**: Create scene images using DALL-E or other image APIs
- **🎞️ Video Assembly**: Combine images, audio, and subtitles into final videos using FFmpeg
- **📸 Thumbnail Generation**: Auto-generate YouTube thumbnails
- **🔍 SEO Optimization**: Generate titles, descriptions, and tags for YouTube
- **📊 Analytics**: Track video performance and pipeline metrics
- **⏰ Scheduler**: Automated daily video generation via cron jobs

## Architecture

```
Book → Summary → Script → Voice → Visuals → Video → Thumbnail → SEO → Upload
```

## Technology Stack

- **Language**: Node.js + TypeScript
- **Database**: PostgreSQL
- **Job Queue**: BullMQ + Redis (for scaling)
- **APIs**: OpenAI, ElevenLabs, YouTube Data API, Google Books, Open Library
- **Video**: FFmpeg
- **Logging**: Pino
- **Scheduler**: node-cron

## Project Structure

```
src/
├── books/          # Book discovery and ingestion
├── summarizer/     # AI summarization and script generation
├── voice/          # Voice generation services
├── visuals/        # Scene planning and image generation
├── video/          # Video assembly and thumbnails
├── youtube/        # YouTube metadata and upload
├── analytics/      # Metrics collection
├── workflows/      # Pipeline orchestration and scheduler
├── config/         # Database and configuration
├── models/         # TypeScript data models
├── utils/          # Logger and utilities
└── scripts/        # Database initialization

storage/
├── books/          # Downloaded book files
├── audio/          # Generated narration files
├── images/         # Scene images
├── videos/         # Final video files
└── thumbnails/     # Generated thumbnails
```

## Setup

### Prerequisites

- Node.js 16+
- PostgreSQL 12+
- Redis 6+ (for scaling)
- API Keys:
  - `OPENAI_API_KEY` - For summarization and script generation
  - `ELEVENLABS_API_KEY` - For voice narration
  - `YOUTUBE_API_KEY` - For YouTube upload
  - Optional: `STABILITY_AI_KEY` - For alternative image generation

### Installation

1. Clone the repository:
```bash
git clone https://github.com/pancho508/autoVidMaker.git
cd autoVidMaker
```

2. Install dependencies:
```bash
npm install
```

3. Configure environment variables:
```bash
cp .env.example .env
# Edit .env with your API keys and database credentials
```

4. Initialize the database:
```bash
npm run init:db
```

5. Build the project:
```bash
npm run build
```

## Usage

### Start the Scheduler

Start the automated pipeline that runs according to schedule:

```bash
npm start
```

The scheduler will:
- Run daily video generation at 2 AM
- Update analytics every hour
- Perform cleanup weekly

### Run Single Pipeline

Process a specific book immediately:

```bash
npm run pipeline
```

### Development Mode

Run in development with hot reload:

```bash
npm run dev
```

## Configuration

Edit `.env` file to configure:

```env
# API Keys
OPENAI_API_KEY=your_key
ELEVENLABS_API_KEY=your_key
YOUTUBE_API_KEY=your_key

# Database
DATABASE_URL=postgresql://user:password@localhost:5432/auto_vid_maker

# Redis
REDIS_URL=redis://localhost:6379

# Logging
LOG_LEVEL=info
NODE_ENV=production
```

## Pipeline Stages

### 1. Book Discovery
- Queries Google Books and Open Library APIs
- Filters for popular titles
- Deduplicates and ranks by rating

### 2. Book Ingestion
- Downloads PDF/EPUB files
- Extracts raw text
- Splits into chapters

### 3. Summarization
- Summarizes each chapter using GPT-3.5
- Generates comprehensive book summary
- Extracts key lessons and takeaways

### 4. Script Generation
- Creates YouTube-ready script (1200-1800 words)
- Includes hook, introduction, key ideas, examples, lessons, conclusion, CTA
- Optimized for 10-15 minute videos

### 5. Voice Narration
- Converts script to speech using ElevenLabs
- Generates MP3 audio file
- Handles multiple language support

### 6. Visual Planning
- Splits script into scenes
- Generates visual prompts for each scene
- Suggests colors and mood based on content

### 7. Image Generation
- Creates images for each scene using DALL-E
- Falls back to Stability AI or mock images
- Saves to storage

### 8. Video Assembly
- Combines images into video sequence
- Merges with narration audio
- Adds background music (optional)
- Generates subtitles
- Outputs MP4 video

### 9. Thumbnail Generation
- Generates compelling YouTube thumbnail
- Uses DALL-E for high-quality images
- Falls back to programmatic SVG for testing

### 10. SEO Optimization
- Generates 10 high-CTR titles
- Creates engaging description
- Generates 30+ relevant tags
- Extracts keywords

### 11. YouTube Upload
- Uploads video file
- Attaches thumbnail
- Sets metadata (title, description, tags)
- Initial upload as private/unlisted

### 12. Analytics
- Tracks video performance
- Collects views, watch time, CTR
- Updates pipeline metrics

## Database Schema

### Tables

- **books** - Discovered books and metadata
- **chapters** - Book chapters and raw text
- **scripts** - Generated YouTube scripts
- **videos** - Video metadata and links
- **analytics** - Video performance metrics
- **jobs** - Pipeline job tracking

See [migrations.sql](src/config/migrations.sql) for full schema.

## Monitoring

View pipeline metrics:

```bash
curl http://localhost:3000/api/metrics
```

Available metrics:
- Total videos generated
- Average views per video
- Pipeline success rate
- Average processing time
- Books processed

## Scaling

For production scaling:

1. **Parallel Processing**: Use BullMQ + Redis for distributed job queue
2. **Multiple Workers**: Run multiple pipeline instances
3. **Cloud Storage**: Use S3 for book and video storage
4. **CDN**: Distribute videos via CDN
5. **Database Replication**: Master-slave PostgreSQL setup

## Error Handling

- Automatic retry with exponential backoff
- Detailed error logging with pino
- Fallback to mock data for development
- Email alerts on critical failures

## Future Enhancements

- [ ] YouTube Shorts generation
- [ ] Multi-language support
- [ ] TikTok distribution
- [ ] AI video generation (Runway, Pika)
- [ ] Custom branding/watermarks
- [ ] A/B testing for titles and thumbnails
- [ ] Advanced analytics dashboard
- [ ] Recommendation engine for book selection

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

MIT

## Support

For issues, questions, or suggestions, please open an issue on GitHub.

---

Built with ❤️ for content creators and book lovers

