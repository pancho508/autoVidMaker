
Autonomous YouTube Book Summary System

Purpose

Define the architecture for a system that automatically converts books into YouTube summary videos.

The platform runs a fully automated content pipeline:

Book → AI Summary → Script → Voice → Visuals → Video → Thumbnail → SEO → YouTube Upload

The system should support fully autonomous operation with minimal human intervention.

⸻

1. System Goals

Primary objectives:
	1.	Discover books automatically
	2.	Summarize book content using LLMs
	3.	Generate engaging YouTube scripts
	4.	Convert scripts to narration audio
	5.	Generate visual scenes
	6.	Assemble full videos
	7.	Generate thumbnails
	8.	Generate SEO metadata
	9.	Upload videos to YouTube
	10.	Track performance analytics

Target output:

1–5 videos per day


⸻

2. High-Level Architecture

                  ┌────────────────────┐
                  │  Book Discovery     │
                  └─────────┬──────────┘
                            │
                            ▼
                  ┌────────────────────┐
                  │  Book Ingestion     │
                  │  (PDF / EPUB)       │
                  └─────────┬──────────┘
                            │
                            ▼
                  ┌────────────────────┐
                  │  Text Processing    │
                  │  Chapter Extraction │
                  └─────────┬──────────┘
                            │
                            ▼
                  ┌────────────────────┐
                  │  LLM Summarizer     │
                  │  Chapter + Book     │
                  └─────────┬──────────┘
                            │
                            ▼
                  ┌────────────────────┐
                  │  Script Generator   │
                  └─────────┬──────────┘
                            │
                            ▼
                  ┌────────────────────┐
                  │  Voice Generation   │
                  │  (ElevenLabs)       │
                  └─────────┬──────────┘
                            │
                            ▼
                  ┌────────────────────┐
                  │  Scene Planner      │
                  └─────────┬──────────┘
                            │
                            ▼
                  ┌────────────────────┐
                  │  Image Generator    │
                  │  (AI images)        │
                  └─────────┬──────────┘
                            │
                            ▼
                  ┌────────────────────┐
                  │  Video Assembler    │
                  │  (FFmpeg)           │
                  └─────────┬──────────┘
                            │
                            ▼
                  ┌────────────────────┐
                  │  Thumbnail Creator  │
                  └─────────┬──────────┘
                            │
                            ▼
                  ┌────────────────────┐
                  │  SEO Generator      │
                  └─────────┬──────────┘
                            │
                            ▼
                  ┌────────────────────┐
                  │  YouTube Uploader   │
                  └─────────┬──────────┘
                            │
                            ▼
                  ┌────────────────────┐
                  │  Analytics Engine   │
                  └────────────────────┘


⸻

3. Core Services

Each stage in the pipeline is implemented as an independent service module.

⸻

3.1 Book Discovery Service

Responsible for finding books to summarize.

Sources:
	•	Google Books API
	•	Open Library
	•	Project Gutenberg

Responsibilities:

discover trending books
avoid duplicates
rank popularity
store metadata

Outputs:

BookMetadata

Example object:

{
 title: string
 author: string
 description: string
 source: string
 downloadUrl: string
}


⸻

3.2 Book Ingestion Service

Downloads and extracts text from books.

Supported formats:

PDF
EPUB
TXT

Libraries:

pdf-parse
epub-parser

Output:

RawBookText


⸻

3.3 Text Processing Service

Splits raw book text into chapters.

Responsibilities:

chapter segmentation
text cleanup
token limit handling

Output:

Chapter[]


⸻

3.4 AI Summarization Engine

Uses LLM APIs to summarize chapters and entire books.

Two-stage pipeline:

chapter summaries
↓
book summary

Prompt example:

Summarize this chapter into key ideas useful for a YouTube audience.
Focus on actionable insights.

Output:

BookSummary


⸻

3.5 Script Generation Service

Transforms the book summary into a YouTube-ready script.

Structure:

HOOK
INTRODUCTION
KEY IDEAS
EXAMPLES
LESSONS
CONCLUSION
CALL TO ACTION

Target:

1200–1800 words
10–15 minute video

Output:

YouTubeScript


⸻

3.6 Voice Generation Service

Converts script text into narration.

API:

ElevenLabs

Output:

narration.mp3

Stored in:

storage/audio/


⸻

3.7 Scene Planner

Breaks script into visual scenes.

Example transformation:

script paragraph
↓
visual prompt

Example prompt:

minimalist illustration showing compound interest growth

Output:

ScenePlan[]


⸻

3.8 Image Generation Service

Generates images for each scene.

Possible providers:

Stable Diffusion
OpenAI Images
Midjourney API

Output:

scene_001.png
scene_002.png
scene_003.png

Stored in:

storage/images/


⸻

3.9 Video Assembly Service

Responsible for building the final video.

Uses:

FFmpeg

Inputs:

scene images
narration audio
background music
subtitles

Output:

video.mp4

Stored in:

storage/videos/


⸻

3.10 Subtitle Service

Generates captions.

Methods:

script timestamps
or
Whisper transcription

Output:

captions.srt


⸻

3.11 Thumbnail Generator

Creates YouTube thumbnails.

Prompt example:

Atomic Habits summary
bold yellow typography
clean productivity theme

Output:

thumbnail.png


⸻

3.12 SEO Optimization Service

Generates metadata.

Includes:

YouTube titles
description
tags

Prompt example:

Generate 10 high-CTR YouTube titles for a summary of Atomic Habits.


⸻

3.13 YouTube Upload Service

Uses the YouTube Data API.

Responsibilities:

upload video
attach thumbnail
add metadata
schedule publishing

Output:

youtubeVideoId


⸻

3.14 Analytics Service

Collects performance data.

Metrics:

views
watch time
CTR
retention

Used to improve future scripts.

⸻

4. Data Flow

Pipeline flow:

discoverBooks()
↓
fetchBookText()
↓
processBook()
↓
summarizeChapters()
↓
summarizeBook()
↓
generateScript()
↓
generateVoice()
↓
generateScenePlan()
↓
generateImages()
↓
assembleVideo()
↓
generateThumbnail()
↓
generateSEO()
↓
uploadVideo()


⸻

5. Storage Architecture

Directory structure:

storage/

books/
audio/
images/
videos/
thumbnails/


⸻

6. Database Design

Tables:

books
chapters
scripts
videos
analytics
jobs

Purpose:

track pipeline state
store metadata
store analytics


⸻

7. Job Orchestration

The pipeline runs through a scheduler.

Scheduler options:

node-cron
n8n
Temporal

Example schedule:

daily video generation


⸻

8. Fault Tolerance

Each pipeline stage should support:

retry logic
job state tracking
logging

Errors stored in:

jobs table


⸻

9. Logging

Use structured logging.

Library:

pino

Log events:

pipeline start
pipeline end
API failures
render failures
upload results


⸻

10. Scaling Strategy

Phase 1

1 video per day

Phase 2

3 videos per day

Phase 3

10+ videos per day

Scaling methods:

parallel pipelines
job queue
worker services


⸻

11. Future Architecture Upgrades

Possible enhancements:

AI video generation:

Runway
Pika
Luma

Additional features:

YouTube Shorts
multi-language videos
TikTok distribution
content recommendation AI


⸻

12. Final Pipeline Overview

Full autonomous workflow:

BOOK
 ↓
SUMMARY
 ↓
SCRIPT
 ↓
VOICE
 ↓
VISUALS
 ↓
VIDEO
 ↓
THUMBNAIL
 ↓
SEO
 ↓
UPLOAD
 ↓
ANALYTICS

System runs automatically with no manual input.
