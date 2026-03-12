 
Project

Autonomous YouTube Book Summary System

Goal

Build a fully automated pipeline that converts books into YouTube summary videos and uploads them automatically.

⸻

Phase 0 — Project Setup

Task 0.1

Initialize project repository.

Deliverables

Node.js
TypeScript
pnpm

Commands

pnpm init
pnpm add typescript ts-node


⸻

Task 0.2

Configure TypeScript.

Create

tsconfig.json

Enable

strict mode
moduleResolution node


⸻

Task 0.3

Create project directory structure.

src
books
summarizer
script
voice
visuals
video
thumbnail
seo
youtube
analytics
workflows
config
storage
utils


⸻

Task 0.4

Install core dependencies.

axios
openai
zod
dotenv
pino
ffmpeg-static
fluent-ffmpeg
pg


⸻

Task 0.5

Create environment configuration.

Create

.env
.env.example

Variables

OPENAI_API_KEY
ELEVENLABS_API_KEY
YOUTUBE_API_KEY
DATABASE_URL
S3_BUCKET


⸻

Phase 1 — Database Layer

Task 1.1

Initialize PostgreSQL connection module.

File

src/config/db.ts

Use

pg library


⸻

Task 1.2

Create database migrations.

Tables

books
chapters
scripts
videos
analytics
jobs


⸻

Task 1.3

Create ORM models.

Files

models/book.ts
models/chapter.ts
models/script.ts
models/video.ts


⸻

Task 1.4

Create repository layer.

Files

bookRepository.ts
videoRepository.ts
scriptRepository.ts

Responsibilities

CRUD operations
status updates
job tracking


⸻

Phase 2 — Book Discovery System

Task 2.1

Implement Google Books discovery service.

File

discoverBooks.ts

Function

discoverBooks()

Returns

BookMetadata[]


⸻

Task 2.2

Implement Open Library discovery service.

File

discoverOpenLibraryBooks.ts


⸻

Task 2.3

Create book discovery aggregator.

File

bookDiscoveryService.ts

Responsibilities

merge sources
remove duplicates
rank popularity


⸻

Task 2.4

Save discovered books to database.

Function

saveBooks()


⸻

Phase 3 — Book Ingestion

Task 3.1

Download book content.

File

fetchBookText.ts

Support formats

PDF
EPUB
TXT

Libraries

pdf-parse
epub-parser


⸻

Task 3.2

Convert book to raw text.

Function

extractText()

Output

rawBookText


⸻

Task 3.3

Split book into chapters.

File

processBook.ts

Function

splitIntoChapters()

Output

Chapter[]


⸻

Task 3.4

Store chapters in database.

Function

saveChapters()


⸻

Phase 4 — AI Summarization Engine

Task 4.1

Implement chapter summarizer.

File

chapterSummarizer.ts

Function

summarizeChapter(chapterText)


⸻

Task 4.2

Create prompt templates.

Folder

prompts

Files

chapterSummaryPrompt.txt
bookSummaryPrompt.txt


⸻

Task 4.3

Generate chapter summaries.

Loop

chapters → summaries


⸻

Task 4.4

Generate full book summary.

File

bookSummarizer.ts


⸻

Phase 5 — YouTube Script Generation

Task 5.1

Create script generator.

File

youtubeScriptGenerator.ts

Function

generateScript(bookSummary)


⸻

Task 5.2

Implement script structure.

Sections

Hook
Introduction
Key Ideas
Examples
Lessons
Conclusion


⸻

Task 5.3

Save script to database.

⸻

Phase 6 — Voice Generation

Task 6.1

Create ElevenLabs integration.

File

generateVoice.ts


⸻

Task 6.2

Send script text to ElevenLabs API.

Return

narration.mp3


⸻

Task 6.3

Store audio file.

Directory

storage/audio


⸻

Phase 7 — Scene Planning

Task 7.1

Split script into segments.

Function

splitScriptSegments()


⸻

Task 7.2

Generate visual prompts.

File

scenePlanner.ts

Output

ScenePrompt[]


⸻

Phase 8 — Image Generation

Task 8.1

Create image generation service.

File

imageGenerator.ts


⸻

Task 8.2

Call image API.

Inputs

scene prompts

Outputs

scene images


⸻

Task 8.3

Store generated images.

Directory

storage/images


⸻

Phase 9 — Video Assembly

Task 9.1

Create FFmpeg wrapper.

File

videoAssembler.ts


⸻

Task 9.2

Merge scenes with narration.

Pipeline

images
+
audio
+
music


⸻

Task 9.3

Generate subtitles.

File

subtitleGenerator.ts

Output

captions.srt


⸻

Task 9.4

Render final video.

Output

video.mp4

Directory

storage/videos


⸻

Phase 10 — Thumbnail Generation

Task 10.1

Create thumbnail generator.

File

thumbnailGenerator.ts


⸻

Task 10.2

Generate thumbnail prompt.

Include

book title
visual concept
bold text


⸻

Task 10.3

Save thumbnail.

storage/thumbnails


⸻

Phase 11 — SEO Metadata

Task 11.1

Generate titles.

File

titleGenerator.ts


⸻

Task 11.2

Generate descriptions.

File

descriptionGenerator.ts


⸻

Task 11.3

Generate tags.

⸻

Phase 12 — YouTube Upload

Task 12.1

Implement YouTube uploader.

File

uploader.ts


⸻

Task 12.2

Upload video.

Inputs

video
thumbnail
title
description
tags


⸻

Task 12.3

Store YouTube video ID.

⸻

Phase 13 — Automation Workflow

Task 13.1

Create pipeline runner.

File

dailyPipeline.ts


⸻

Task 13.2

Implement pipeline order.

discoverBooks
downloadBook
summarizeBook
generateScript
generateVoice
generateImages
assembleVideo
generateThumbnail
uploadVideo


⸻

Task 13.3

Add job tracking.

Table

jobs

Fields

status
progress
error


⸻

Phase 14 — Scheduler

Task 14.1

Add cron scheduler.

Library

node-cron

Schedule

1 video per day


⸻

Phase 15 — Analytics

Task 15.1

Fetch YouTube analytics.

File

metricsCollector.ts

Collect

views
watch time
CTR


⸻

Task 15.2

Store analytics.

⸻

Phase 16 — Logging

Task 16.1

Integrate logger.

Library

pino


⸻

Task 16.2

Log pipeline steps.

⸻

Phase 17 — Error Handling

Task 17.1

Implement retry logic.

Use

exponential backoff


⸻

Task 17.2

Create failure alerts.

⸻

Phase 18 — Scaling

Task 18.1

Parallelize video generation.

⸻

Task 18.2

Add job queue.

Libraries

bullmq
redis


⸻

Phase 19 — Future Features

Task 19.1

Generate YouTube Shorts.

Task 19.2

Multi-language summaries.

Task 19.3

AI video generation.

Tools

Runway
Pika
Luma


⸻

Final Goal

Autonomous pipeline:

book
→ summary
→ script
→ voice
→ visuals
→ video
→ thumbnail
→ SEO
→ upload

No manual intervention required.
