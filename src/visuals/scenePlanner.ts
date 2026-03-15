import logger from '../utils/logger.js';

export interface ScenePrompt {
  scene_number: number;
  script_section: string;
  duration_seconds: number;
  visual_description: string;
  mood: string;
  colors?: string[];
  style?: string;
}

export function splitScriptSegments(script: string, targetDurationPerScene: number = 10): string[] {
  // Rough estimate: 150 words per minute = 2.5 words per second
  const wordsPerScene = targetDurationPerScene * 2.5;
  
  const sentences = script.split(/(?<=[.!?])\s+/);
  const scenes: string[] = [];
  let currentScene = '';
  let wordCount = 0;
  
  for (const sentence of sentences) {
    const sentenceWords = sentence.split(/\s+/).length;
    
    if (wordCount + sentenceWords > wordsPerScene && currentScene.length > 0) {
      scenes.push(currentScene.trim());
      currentScene = sentence;
      wordCount = sentenceWords;
    } else {
      currentScene += (currentScene.length > 0 ? ' ' : '') + sentence;
      wordCount += sentenceWords;
    }
  }
  
  if (currentScene.length > 0) {
    scenes.push(currentScene.trim());
  }
  
  return scenes;
}

export async function generateScenePrompts(scriptSegments: string[]): Promise<ScenePrompt[]> {
  try {
    logger.info({ segments: scriptSegments.length }, 'Generating visual prompts for scenes');
    
    const prompts: ScenePrompt[] = scriptSegments.map((segment, index) => {
      // Extract key concepts from the segment
      const keyWords = extractKeywords(segment, 3);
      
      return {
        scene_number: index + 1,
        script_section: segment.substring(0, 50) + '...',
        duration_seconds: Math.ceil((segment.split(/\s+/).length / 2.5)), // Estimated duration
        visual_description: generateVisualDescription(keyWords, segment),
        mood: getMoodFromContent(segment),
        colors: suggestColors(getMoodFromContent(segment)),
        style: 'cinematic',
      };
    });
    
    logger.info({ count: prompts.length }, 'Scene prompts generated');
    return prompts;
  } catch (err) {
    logger.error({ err }, 'Error generating scene prompts');
    throw err;
  }
}

function extractKeywords(text: string, limit: number = 3): string[] {
  // Simple keyword extraction - filter common words and get longest n words
  const commonWords = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'is', 'are', 'was', 'were',
    'be', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might',
  ]);
  
  const words = text
    .toLowerCase()
    .split(/\W+/)
    .filter(word => word.length > 3 && !commonWords.has(word));
  
  // Get most frequent words
  const wordFreq = new Map<string, number>();
  for (const word of words) {
    wordFreq.set(word, (wordFreq.get(word) || 0) + 1);
  }
  
  return Array.from(wordFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word]) => word);
}

function generateVisualDescription(keywords: string[], segment: string): string {
  const descriptions = {
    growth: 'upward trending graph with glowing lines',
    success: 'mountain peak with sunrise in background',
    brain: 'detailed brain illustration with neural connections',
    learning: 'open book with light rays emanating',
    money: 'stacks of coins or dollar bills with glow',
    challenge: 'mountain climber reaching peak',
    decision: 'fork in the road with two paths',
    journey: 'winding road through landscape',
    innovation: 'lightbulb with technological elements',
    future: 'futuristic cityscape with digital elements',
  };
  
  // Check if any keyword matches known descriptions
  for (const keyword of keywords) {
    for (const [key, description] of Object.entries(descriptions)) {
      if (keyword.includes(key) || key.includes(keyword)) {
        return description;
      }
    }
  }
  
  // Default: generate from keywords
  return `Illustration representing: ${keywords.join(', ')} - minimalist style, clean aesthetic`;
}

function getMoodFromContent(text: string): string {
  const text_lower = text.toLowerCase();
  
  // Check for various moods
  if (/exciting|amazing|incredible|wonderful|fantastic/.test(text_lower)) return 'energetic';
  if (/calm|peaceful|serene|quiet|mindful/.test(text_lower)) return 'calm';
  if (/dark|difficult|challenging|struggle|overcome/.test(text_lower)) return 'dramatic';
  if (/growth|progress|success|achievement|win/.test(text_lower)) return 'inspiring';
  if (/danger|crisis|urgent|critical|emergency/.test(text_lower)) return 'tense';
  if (/funny|laugh|humor|entertaining|playful/.test(text_lower)) return 'playful';
  
  return 'neutral';
}

function suggestColors(mood: string): string[] {
  const colorMap: Record<string, string[]> = {
    energetic: ['#FF6B6B', '#FFD93D', '#6BCB77'],
    calm: ['#4ECDC4', '#ACE7F0', '#F0F4F8'],
    dramatic: ['#2C3E50', '#8B0000', '#FFD700'],
    inspiring: ['#FF6B9D', '#FFA500', '#FFD93D'],
    tense: ['#DC143C', '#FF4500', '#000000'],
    playful: ['#FF69B4', '#FFD700', '#00CED1'],
    neutral: ['#808080', '#CCCCCC', '#F5F5F5'],
  };
  
  return colorMap[mood] || colorMap.neutral;
}

export function createScenePlanner() {
  return {
    splitSegments: splitScriptSegments,
    generatePrompts: generateScenePrompts,
  };
}
