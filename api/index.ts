import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';

const MODEL_NAME = 'gemini-helium';

const ALLOWED_GENRES = [
  'Action',
  'Comedy',
  'Drama',
  'Horror',
  'Romance',
  'Thriller',
  'Science Fiction',
  'Fantasy',
  'Historical',
  'Crime',
  'Family',
] as const;

const ALLOWED_AUDIENCES = ['General', 'Youth', 'Adult', 'Family', 'Prestige'] as const;
const ALLOWED_TONES = ['Confident', 'Humble', 'Diplomatic', 'Aggressive', 'Funny', 'Evasive', 'Honest'] as const;
const ALLOWED_PERSONALITIES = ['Sharp', 'Friendly', 'Sensationalist', 'Analytical', 'Veteran'] as const;
const ALLOWED_NEWS_CATEGORIES = ['Box Office', 'Streaming', 'Celebrity', 'Awards', 'Business', 'Controversy', 'Trend'] as const;
const ALLOWED_NETWORKS = ['InstaWorld', 'Chirper', 'ReelRush', 'TubeStar', 'FanSpace'] as const;
const ALLOWED_POST_CATEGORIES = ['Announcement', 'Trailer', 'Behind the Scenes', 'Controversy', 'Promo', 'Rumor', 'Fan Buzz', 'Award'] as const;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function cleanStr(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLen);
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function extractApiError(err: unknown): { status: number; message: string } {
  const anyErr = err as { status?: number; code?: number; message?: string } | undefined;
  const rawStatus = Number(anyErr?.status ?? anyErr?.code);
  const status = rawStatus >= 400 && rawStatus < 600 ? rawStatus : 502;
  const rawMsg = typeof anyErr?.message === 'string' ? anyErr.message : 'Gemini request failed.';
  const sanitized = rawMsg.replace(/AIza[0-9A-Za-z_-]{10,}/g, '[redacted]').slice(0, 260);
  return { status, message: sanitized };
}

async function generateJson<T>(
  ai: GoogleGenAI,
  systemInstruction: string,
  input: string,
  schema: Record<string, unknown>,
): Promise<T> {
  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    system_instruction: systemInstruction,
    input,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
  });
  const raw = interaction.output_text;
  if (!raw || typeof raw !== 'string') {
    throw new Error('Model returned an empty response.');
  }
  return JSON.parse(raw) as T;
}

export const app = express();
app.use(express.json({ limit: '100kb' }));

app.get('/api/ai/status', (_req: Request, res: Response) => {
  res.json({
    configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    model: MODEL_NAME,
  });
});

app.post('/api/ai/scripts', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  const medium = req.body?.medium === 'Series' ? 'Series' : 'Movie';
  const requestedGenre = cleanStr(req.body?.genre, 40);
  const genreFilter = ALLOWED_GENRES.includes(requestedGenre as (typeof ALLOWED_GENRES)[number])
    ? requestedGenre
    : 'any genre';
  const studioName = cleanStr(req.body?.studioName, 80, 'Independent Studio');
  const hotTrends = Array.isArray(req.body?.hotTrends)
    ? req.body.hotTrends.slice(0, 4).map((t: unknown) => cleanStr(t, 40)).filter(Boolean).join(', ')
    : '';
  const scale = req.body?.scale === 'blockbuster' ? 'blockbuster' : req.body?.scale === 'mid' ? 'mid' : 'indie';
  const customIdea = cleanStr(req.body?.customIdea, 240);

  const schema = {
    type: 'object',
    properties: {
      scripts: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            genre: { type: 'string', enum: [...ALLOWED_GENRES] },
            logline: { type: 'string' },
            language: { type: 'string' },
            runtime: { type: 'integer' },
            targetAudience: { type: 'string', enum: [...ALLOWED_AUDIENCES] },
            storyQuality: { type: 'integer' },
            originality: { type: 'integer' },
            commercialAppeal: { type: 'integer' },
            emotionalDepth: { type: 'integer' },
            audienceSuitability: { type: 'integer' },
            productionDifficulty: { type: 'integer' },
          },
          required: [
            'title', 'genre', 'logline', 'language', 'runtime', 'targetAudience',
            'storyQuality', 'originality', 'commercialAppeal', 'emotionalDepth',
            'audienceSuitability', 'productionDifficulty',
          ],
        },
      },
    },
    required: ['scripts'],
  };

  try {
    const data = await generateJson<{ scripts: Array<Record<string, unknown>> }>(
      ai,
      'You are an acclaimed Indian & global cinema writers’ room pitching crisp, vivid, original greenlight-ready scripts for the game Movie Mogul. Keep titles memorable (2-4 words) and loglines punchy (1 sentence, under 28 words). Return strictly valid JSON matching the schema.',
      `Pitch 3 distinct original ${medium} scripts for "${studioName}" (budget tier: ${scale}, preferred genre: ${genreFilter}${hotTrends ? `, trending genres: ${hotTrends}` : ''}${customIdea ? `, player creative seed: "${customIdea}"` : ''}). Score attributes fairly on 45-95 (productionDifficulty 20-92). ${medium === 'Series' ? 'Runtime is episode length in minutes (28-62).' : 'Runtime is feature length in minutes (95-165).'}`,
      schema,
    );

    const rawList = Array.isArray(data?.scripts) ? data.scripts.slice(0, 4) : [];
    const scripts = rawList.map((s) => {
      const genre = ALLOWED_GENRES.includes(s.genre as (typeof ALLOWED_GENRES)[number])
        ? (s.genre as (typeof ALLOWED_GENRES)[number])
        : 'Drama';
      const targetAudience = ALLOWED_AUDIENCES.includes(s.targetAudience as (typeof ALLOWED_AUDIENCES)[number])
        ? (s.targetAudience as (typeof ALLOWED_AUDIENCES)[number])
        : 'General';
      return {
        title: cleanStr(s.title, 70, 'Untitled Pitch'),
        genre,
        logline: cleanStr(s.logline, 240, 'An original story pitched by the writers’ room.'),
        language: cleanStr(s.language, 32, 'Hindi / English'),
        runtime: clampNum(s.runtime, medium === 'Series' ? 24 : 85, medium === 'Series' ? 68 : 175, medium === 'Series' ? 44 : 124),
        targetAudience,
        storyQuality: clampNum(s.storyQuality, 48, 96, 74),
        originality: clampNum(s.originality, 44, 96, 72),
        commercialAppeal: clampNum(s.commercialAppeal, 46, 96, 70),
        emotionalDepth: clampNum(s.emotionalDepth, 40, 96, 68),
        audienceSuitability: clampNum(s.audienceSuitability, 50, 96, 74),
        productionDifficulty: clampNum(s.productionDifficulty, 20, 94, 48),
      };
    });

    if (scripts.length === 0) {
      res.status(502).json({ error: 'Gemini did not return any scripts.' });
      return;
    }

    res.json({ scripts });
  } catch (err) {
    const info = extractApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/ai/press-questions', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  const topic = cleanStr(req.body?.topic, 60, 'General Press');
  const subjectTitle = cleanStr(req.body?.subjectTitle, 100, 'Studio Slate');
  const studioName = cleanStr(req.body?.studioName, 80, 'Studio');
  const playerName = cleanStr(req.body?.playerName, 80, 'Producer');
  const studioRep = clampNum(req.body?.studioReputation, 0, 100, 50);
  const recentHeadline = cleanStr(req.body?.recentHeadline, 180);
  const topPlatform = cleanStr(req.body?.topPlatform, 60, 'StreamMax');

  const schema = {
    type: 'object',
    properties: {
      questions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            journalistName: { type: 'string' },
            outlet: { type: 'string' },
            personality: { type: 'string', enum: [...ALLOWED_PERSONALITIES] },
            question: { type: 'string' },
          },
          required: ['journalistName', 'outlet', 'personality', 'question'],
        },
      },
    },
    required: ['questions'],
  };

  try {
    const data = await generateJson<{ questions: Array<Record<string, unknown>> }>(
      ai,
      'You are writing sharp, realistic entertainment journalists at a press conference in Movie Mogul. Mix Indian and global media sensibilities. Each question must feel pointed, grounded, and distinct (1-2 crisp sentences). Return strictly valid JSON.',
      `Create 3 press conference questions for producer ${playerName} of "${studioName}" (reputation: ${studioRep}/100). Topic: "${topic}". Subject: "${subjectTitle}". Top competing streamer: "${topPlatform}".${recentHeadline ? ` Recent industry headline: "${recentHeadline}".` : ''}`,
      schema,
    );

    const rawQs = Array.isArray(data?.questions) ? data.questions.slice(0, 3) : [];
    const questions = rawQs.map((q) => ({
      journalistName: cleanStr(q.journalistName, 60, 'Ananya Bose'),
      outlet: cleanStr(q.outlet, 60, 'Cinema Chronicle'),
      personality: ALLOWED_PERSONALITIES.includes(q.personality as (typeof ALLOWED_PERSONALITIES)[number])
        ? (q.personality as (typeof ALLOWED_PERSONALITIES)[number])
        : 'Sharp',
      question: cleanStr(q.question, 320, 'How does this project define your studio’s direction?'),
    }));

    if (questions.length === 0) {
      res.status(502).json({ error: 'Gemini did not return press questions.' });
      return;
    }

    res.json({ questions });
  } catch (err) {
    const info = extractApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/ai/press-reaction', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  const journalistName = cleanStr(req.body?.journalistName, 60, 'Reporter');
  const outlet = cleanStr(req.body?.outlet, 60, 'Cinema Chronicle');
  const personality = cleanStr(req.body?.personality, 40, 'Sharp');
  const question = cleanStr(req.body?.question, 320);
  const subjectTitle = cleanStr(req.body?.subjectTitle, 100, 'Studio Project');
  const tone = ALLOWED_TONES.includes(req.body?.tone as (typeof ALLOWED_TONES)[number])
    ? (req.body.tone as (typeof ALLOWED_TONES)[number])
    : 'Diplomatic';
  const customQuote = cleanStr(req.body?.customQuote, 260);

  if (!question) {
    res.status(400).json({ error: 'Missing press question.' });
    return;
  }

  const schema = {
    type: 'object',
    properties: {
      reaction: { type: 'string' },
      headline: { type: 'string' },
      reputationDelta: { type: 'integer' },
      sentimentDelta: { type: 'integer' },
      hypeDelta: { type: 'integer' },
    },
    required: ['reaction', 'headline', 'reputationDelta', 'sentimentDelta', 'hypeDelta'],
  };

  try {
    const data = await generateJson<Record<string, unknown>>(
      ai,
      'You are simulating live entertainment press reactions in Movie Mogul. React in character as the named journalist and outlet, then give a snappy tabloid/trade headline. Keep reputationDelta in [-6, 7], sentimentDelta in [-6, 8], hypeDelta in [0, 12]. Return strictly valid JSON.',
      `Journalist: ${journalistName} (${outlet}, ${personality} style) asked about "${subjectTitle}": "${question}". Producer answered with a "${tone}" tone${customQuote ? ` saying: "${customQuote}"` : ''}. Write the journalist’s reaction (1-2 sentences) and a punchy headline.`,
      schema,
    );

    res.json({
      reaction: cleanStr(data?.reaction, 320, 'Reporters jotted down the quote as flashbulbs popped.'),
      headline: cleanStr(data?.headline, 140, `Press buzz swirls around "${subjectTitle}"`),
      reputationDelta: clampNum(data?.reputationDelta, -6, 7, 2),
      sentimentDelta: clampNum(data?.sentimentDelta, -6, 8, 2),
      hypeDelta: clampNum(data?.hypeDelta, 0, 12, 4),
    });
  } catch (err) {
    const info = extractApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/ai/review', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  const kind = req.body?.kind === 'series' ? 'series' : 'movie';
  const title = cleanStr(req.body?.title, 100);
  const genre = cleanStr(req.body?.genre, 40, 'Drama');
  const verdict = cleanStr(req.body?.verdict, 30, 'Average');
  const logline = cleanStr(req.body?.logline, 240);
  const criticsRating = clampNum(req.body?.criticsRating, 0, 100, 68);
  const audienceRating = Number.isFinite(Number(req.body?.audienceRating))
    ? Math.max(1, Math.min(10, Number(req.body.audienceRating)))
    : 7.0;
  const entryType = cleanStr(req.body?.entryType, 30, 'Original');

  if (!title) {
    res.status(400).json({ error: 'Missing title for review.' });
    return;
  }

  const schema = {
    type: 'object',
    properties: {
      headline: { type: 'string' },
      criticQuote: { type: 'string' },
      audienceQuote: { type: 'string' },
    },
    required: ['headline', 'criticQuote', 'audienceQuote'],
  };

  try {
    const data = await generateJson<Record<string, unknown>>(
      ai,
      'You are an incisive film and streaming critic panel for Movie Mogul. Write authentic, vivid review quotes that match the scores and commercial verdict honestly (celebrate great hits, gently roast disasters). Return strictly valid JSON.',
      `Write a trade review pull-headline, 1-2 sentence critic quote (attributed to a fictional outlet in text if helpful), and 1-sentence audience fan quote for the ${entryType} ${kind} "${title}" (${genre}). Verdict: ${verdict}. Critics: ${criticsRating}/100. Audience: ${audienceRating}/10.${logline ? ` Premise: ${logline}` : ''}`,
      schema,
    );

    res.json({
      headline: cleanStr(data?.headline, 140, `${title} lands as a ${verdict}`),
      criticQuote: cleanStr(data?.criticQuote, 360, `An ambitious ${genre.toLowerCase()} outing that leaves audiences talking.`),
      audienceQuote: cleanStr(data?.audienceQuote, 260, `Worth the watch for fans of bold ${genre.toLowerCase()} storytelling.`),
    });
  } catch (err) {
    const info = extractApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/ai/industry-pulse', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  const studioName = cleanStr(req.body?.studioName, 80, 'Studio');
  const playerName = cleanStr(req.body?.playerName, 80, 'Producer');
  const year = clampNum(req.body?.year, 2020, 2150, 2026);
  const platforms = Array.isArray(req.body?.platforms)
    ? req.body.platforms.slice(0, 6).map((x: unknown) => cleanStr(x, 50)).filter(Boolean).join(', ')
    : '';
  const actors = Array.isArray(req.body?.actors)
    ? req.body.actors.slice(0, 6).map((x: unknown) => cleanStr(x, 50)).filter(Boolean).join(', ')
    : '';
  const recentTitle = cleanStr(req.body?.recentTitle, 100);
  const hotGenre = cleanStr(req.body?.hotGenre, 40);

  const schema = {
    type: 'object',
    properties: {
      news: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            category: { type: 'string', enum: [...ALLOWED_NEWS_CATEGORIES] },
            headline: { type: 'string' },
            summary: { type: 'string' },
          },
          required: ['category', 'headline', 'summary'],
        },
      },
      posts: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            network: { type: 'string', enum: [...ALLOWED_NETWORKS] },
            authorName: { type: 'string' },
            authorHandle: { type: 'string' },
            category: { type: 'string', enum: [...ALLOWED_POST_CATEGORIES] },
            content: { type: 'string' },
            sentiment: { type: 'string', enum: ['Positive', 'Neutral', 'Negative'] },
            viral: { type: 'boolean' },
          },
          required: ['network', 'authorName', 'authorHandle', 'category', 'content', 'sentiment', 'viral'],
        },
      },
    },
    required: ['news', 'posts'],
  };

  try {
    const data = await generateJson<{
      news: Array<Record<string, unknown>>;
      posts: Array<Record<string, unknown>>;
    }>(
      ai,
      'You are the lively trade-news wire and social media buzz engine inside Movie Mogul. Write fresh, entertaining entertainment headlines and authentic fan/critic social posts referencing the real active world context provided. Return strictly valid JSON.',
      `Year ${year}. Studio: "${studioName}" led by ${playerName}.${recentTitle ? ` Recent project: "${recentTitle}".` : ''}${platforms ? ` Active OTT apps: ${platforms}.` : ''}${actors ? ` Notable stars: ${actors}.` : ''}${hotGenre ? ` Trending genre: ${hotGenre}.` : ''} Generate 2 breaking news items and 2 social posts.`,
      schema,
    );

    const news = (Array.isArray(data?.news) ? data.news.slice(0, 2) : []).map((n) => ({
      category: ALLOWED_NEWS_CATEGORIES.includes(n.category as (typeof ALLOWED_NEWS_CATEGORIES)[number])
        ? (n.category as (typeof ALLOWED_NEWS_CATEGORIES)[number])
        : 'Trend',
      headline: cleanStr(n.headline, 120, 'Streaming race heats up across major platforms'),
      summary: cleanStr(n.summary, 240, 'Analysts expect sharper bidding for breakout originals this quarter.'),
    }));

    const posts = (Array.isArray(data?.posts) ? data.posts.slice(0, 2) : []).map((p) => {
      const handleRaw = cleanStr(p.authorHandle, 36, '@cinemawire').replace(/[^a-zA-Z0-9_@]/g, '');
      return {
        network: ALLOWED_NETWORKS.includes(p.network as (typeof ALLOWED_NETWORKS)[number])
          ? (p.network as (typeof ALLOWED_NETWORKS)[number])
          : 'Chirper',
        authorName: cleanStr(p.authorName, 50, 'Film Desk'),
        authorHandle: handleRaw.startsWith('@') ? handleRaw : `@${handleRaw}`,
        category: ALLOWED_POST_CATEGORIES.includes(p.category as (typeof ALLOWED_POST_CATEGORIES)[number])
          ? (p.category as (typeof ALLOWED_POST_CATEGORIES)[number])
          : 'Fan Buzz',
        content: cleanStr(p.content, 240, 'Industry chatter is heating up ahead of the next big premiere!'),
        sentiment: p.sentiment === 'Positive' || p.sentiment === 'Negative' ? p.sentiment : 'Neutral',
        viral: Boolean(p.viral),
      };
    });

    res.json({ news, posts });
  } catch (err) {
    const info = extractApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

export default app;
