import { Genre, NewsItem, PressQuestion, ResponseTone, ScriptCard, SocialNetwork, SocialPost } from './types';

export interface AiStatus {
  configured: boolean;
  model: string;
}

export interface AiScriptPitch {
  title: string;
  genre: Genre;
  logline: string;
  language: string;
  runtime: number;
  targetAudience: ScriptCard['targetAudience'];
  storyQuality: number;
  originality: number;
  commercialAppeal: number;
  emotionalDepth: number;
  audienceSuitability: number;
  productionDifficulty: number;
}

export interface AiPressQuestionInput {
  journalistName: string;
  outlet: string;
  personality: PressQuestion['personality'];
  question: string;
}

export interface AiPressReaction {
  reaction: string;
  headline: string;
  reputationDelta: number;
  sentimentDelta: number;
  hypeDelta: number;
}

export interface AiReviewResult {
  headline: string;
  criticQuote: string;
  audienceQuote: string;
}

export interface AiIndustryPulseResult {
  news: Array<{
    category: NewsItem['category'];
    headline: string;
    summary: string;
  }>;
  posts: Array<{
    network: SocialNetwork;
    authorName: string;
    authorHandle: string;
    category: SocialPost['category'];
    content: string;
    sentiment: SocialPost['sentiment'];
    viral: boolean;
  }>;
}

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    // Non-JSON response
  }
  if (!res.ok) {
    const errMsg =
      payload && typeof payload === 'object' && 'error' in payload && typeof (payload as { error: unknown }).error === 'string'
        ? (payload as { error: string }).error
        : `Request failed (${res.status}).`;
    throw new Error(errMsg);
  }
  return payload as T;
}

export async function fetchAiStatus(): Promise<AiStatus> {
  const res = await fetch('/api/ai/status');
  if (!res.ok) {
    throw new Error(`AI status check failed (${res.status}).`);
  }
  return (await res.json()) as AiStatus;
}

export async function requestAiScripts(params: {
  medium: 'Movie' | 'Series';
  genre?: Genre | 'All';
  scale?: 'indie' | 'mid' | 'blockbuster';
  studioName: string;
  hotTrends?: string[];
  customIdea?: string;
}): Promise<AiScriptPitch[]> {
  const data = await postJson<{ scripts: AiScriptPitch[] }>('/api/ai/scripts', {
    ...params,
    genre: params.genre === 'All' ? undefined : params.genre,
  });
  return data.scripts;
}

export async function requestAiPressQuestions(params: {
  topic: string;
  subjectTitle: string;
  studioName: string;
  playerName: string;
  studioReputation: number;
  recentHeadline?: string;
  topPlatform?: string;
}): Promise<AiPressQuestionInput[]> {
  const data = await postJson<{ questions: AiPressQuestionInput[] }>('/api/ai/press-questions', params);
  return data.questions;
}

export async function requestAiPressReaction(params: {
  journalistName: string;
  outlet: string;
  personality: PressQuestion['personality'];
  question: string;
  subjectTitle: string;
  tone: ResponseTone;
  customQuote?: string;
}): Promise<AiPressReaction> {
  return postJson<AiPressReaction>('/api/ai/press-reaction', params);
}

export async function requestAiReview(params: {
  kind: 'movie' | 'series';
  title: string;
  genre: Genre;
  verdict: string;
  logline: string;
  criticsRating: number;
  audienceRating: number;
  entryType?: string;
}): Promise<AiReviewResult> {
  return postJson<AiReviewResult>('/api/ai/review', params);
}

export async function requestAiIndustryPulse(params: {
  studioName: string;
  playerName: string;
  year: number;
  platforms: string[];
  actors: string[];
  recentTitle?: string;
  hotGenre?: string;
}): Promise<AiIndustryPulseResult> {
  return postJson<AiIndustryPulseResult>('/api/ai/industry-pulse', params);
}
