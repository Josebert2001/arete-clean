import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  buildModelChain, buildVisionChain, hasAnyProvider, generateTextWithFallback,
} from '../../api/_lib/model.js';
import { ocrText } from '../../api/_lib/ocr.js';

// Groq is the only AI provider: Areté may have students under 18, and the
// Gemini API terms do not allow an app they are likely to use. These tests fail
// if another provider comes back, including through a key left set in Vercel.
// They also hold the reasoning cap on the chain entries: a copy forgotten in
// one caller once cut /api/summarize short.

const KEYS = [
  'GEMINI_API_KEY',
  'GOOGLE_GENERATIVE_AI_API_KEY',
  'GROQ_API_KEY',
  'OPENROUTER_API_KEY',
];

let saved;

beforeEach(() => {
  saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
  KEYS.forEach((k) => { delete process.env[k]; });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  KEYS.forEach((k) => {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  });
});

const reply = (content) => new Response(JSON.stringify({
  id: 'r1', created: 1, model: 'm',
  choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content } }],
  usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
}), { status: 200, headers: { 'content-type': 'application/json' } });

describe('Groq is the only provider', () => {
  it('ignores Gemini and OpenRouter keys that are still set', () => {
    process.env.GEMINI_API_KEY = 'old';
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = 'old';
    process.env.OPENROUTER_API_KEY = 'old';
    for (const tier of ['strong', 'light']) expect(buildModelChain(tier)).toEqual([]);
    expect(buildVisionChain()).toEqual([]);
    expect(hasAnyProvider()).toBe(false);

    process.env.GROQ_API_KEY = 'test-key';
    for (const entry of [...buildModelChain('strong'), ...buildModelChain('light'), ...buildVisionChain()]) {
      expect(entry.model.provider).toMatch(/^groq/);
    }
  });
});

describe('buildModelChain', () => {
  beforeEach(() => { process.env.GROQ_API_KEY = 'test-key'; });
  const ids = (tier) => buildModelChain(tier).map((e) => e.model.modelId);

  it('leads each tier with its own model and falls back to the other', () => {
    expect(ids('strong')).toEqual(['openai/gpt-oss-120b', 'openai/gpt-oss-20b']);
    expect(ids('light')).toEqual(['openai/gpt-oss-20b', 'openai/gpt-oss-120b']);
    expect(ids()).toEqual(ids('strong'));
  });

  it('keeps reasoning effort low on every entry so it does not eat the answer budget', () => {
    for (const entry of [...buildModelChain('strong'), ...buildModelChain('light')]) {
      expect(entry.providerOptions.groq.reasoningEffort).toBe('low');
    }
  });

  it('answers from the second model when the first is rate limited', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async (_url, init) => (
      JSON.parse(init.body).model === 'openai/gpt-oss-120b'
        ? new Response(JSON.stringify({ error: { message: 'rate limit', type: 'tokens' } }), { status: 429, headers: { 'content-type': 'application/json' } })
        : reply('Answer')
    )));
    const { text, provider } = await generateTextWithFallback({
      chain: buildModelChain('strong'), prompt: 'Hi', temperature: 0.3, maxRetries: 0,
    });
    expect({ text, provider }).toEqual({ text: 'Answer', provider: 'groq-light' });
  });
});

describe('reading a photo', () => {
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

  it('sends the image itself to the Groq image model, with reasoning off', async () => {
    process.env.GROQ_API_KEY = 'test-key';
    const fetch = vi.fn(async () => reply('Board notes'));
    vi.stubGlobal('fetch', fetch);
    expect(await ocrText(PNG, 'png')).toBe('Board notes');
    const [url, init] = fetch.mock.calls[0];
    expect(new URL(url).hostname).toBe('api.groq.com');
    const body = JSON.parse(init.body);
    expect(body.model).toBe('qwen/qwen3.8-27b');
    expect(body.reasoning_effort).toBe('none');
    const user = body.messages.find((m) => m.role === 'user');
    expect(user.content[0]).toEqual({
      type: 'image_url', image_url: { url: `data:image/png;base64,${PNG.toString('base64')}` },
    });
  });

  it('never sends a PDF', async () => {
    process.env.GROQ_API_KEY = 'test-key';
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    expect(await ocrText(Buffer.from('%PDF-1.7'), 'pdf')).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});
