// ============================================================================
//  Arete — model chain with automatic fallback, Groq only
//  Shared by the AI endpoints so provider selection lives in ONE place.
//
//  GROQ ONLY, ON PURPOSE (22 December 2026). Areté may have students under 18, and
//  Google's Gemini API terms do not allow an app that under-18s are likely to
//  use. OpenRouter's free models came with no fixed provider or data terms. So
//  neither is used, even when an old GEMINI_API_KEY or OPENROUTER_API_KEY is
//  still set. Adding a provider means checking its age and data terms first,
//  then updating the privacy policy and docs/privacy-records.md with it.
//
//  Both tiers hold the same two models and differ in which one leads. Groq
//  counts its limits per model, so the second is a real fallback when the first
//  is rate limited, not only when it is down.
//
//  Those limits are per Groq ORGANISATION, not per student. The free plan
//  allows 100 requests a day per model and 8K tokens a minute, which one busy
//  hour uses up. Production needs a pay-as-you-go Groq plan.
//
//  With no GROQ_API_KEY the chain is empty and each feature reports itself as
//  not connected.
// ============================================================================

import { streamText, generateText } from 'ai';
import { createGroq } from '@ai-sdk/groq';

const GROQ_STRONG_MODEL = 'openai/gpt-oss-120b';
const GROQ_LIGHT_MODEL = 'openai/gpt-oss-20b';
// The Groq model that reads images. It does not read PDFs.
const GROQ_VISION_MODEL = 'qwen/qwen3.8-27b';

// Reasoning tokens spend from the same maxOutputTokens as the visible reply, so
// an uncapped pass truncates answers mid-sentence. The cap rides on the chain
// entries, not on each caller: the copy-per-caller version was once forgotten
// at /api/summarize and cut its recaps short.
const textModel = (groq, name, modelId) => ({
  name,
  model: groq(modelId),
  options: { temperature: 0.65 },
  providerOptions: { groq: { reasoningEffort: 'low' } },
});

/**
 * Build the ordered model chain, or an empty one when Groq is not configured.
 *
 * @param {'strong'|'light'} [tier='strong'] which model leads the chain.
 */
export function buildModelChain(tier = 'strong') {
  if (!process.env.GROQ_API_KEY) return [];
  const groq = createGroq({ apiKey: process.env.GROQ_API_KEY });
  const strong = textModel(groq, 'groq-strong', GROQ_STRONG_MODEL);
  const light = textModel(groq, 'groq-light', GROQ_LIGHT_MODEL);
  return tier === 'light' ? [light, strong] : [strong, light];
}

/** The chain for reading images (api/_lib/ocr.js). Transcription needs no reasoning. */
export function buildVisionChain() {
  if (!process.env.GROQ_API_KEY) return [];
  const groq = createGroq({ apiKey: process.env.GROQ_API_KEY });
  return [{
    name: 'groq-vision',
    model: groq(GROQ_VISION_MODEL),
    options: { temperature: 0 },
    providerOptions: { groq: { reasoningEffort: 'none' } },
  }];
}

// True when the AI features can run at all.
export function hasAnyProvider() {
  return buildModelChain().length > 0;
}

/**
 * Stream text with automatic provider fallback.
 *
 * Fallback is only possible BEFORE the first byte reaches the client — once a
 * provider has streamed any text, we're committed to it (a failure after that
 * point is reported to the caller, which can append its own error marker).
 * Because the AI SDK may end a stream WITHOUT throwing when a provider rejects
 * the request, we also capture errors via onError and treat a run that produced
 * no text as a failure worth retrying on the next provider.
 *
 * @param {Object}   opts
 * @param {Array}    opts.chain      provider chain from buildModelChain()
 * @param {...}      opts.*          any streamText options (system, messages, tools, …)
 * @param {Function} onText          called with each text chunk; should write to the response
 * @param {Function} [onToolCall]    called with each tool-call chunk BEFORE text starts,
 *                                   so the caller can surface "what the AI is doing"
 * @returns {Promise<{ wroteText: boolean, provider: string|null, error: unknown }>}
 */
export async function streamTextWithFallback({ chain, ...options }, onText, onToolCall) {
  let lastError = null;

  for (const provider of chain) {
    let capturedError = null;
    let wroteText = false;

    const providerOptions = provider.providerOptions
      ? { ...(options.providerOptions || {}), ...provider.providerOptions }
      : options.providerOptions;

    try {
      const result = streamText({
        ...options,
        ...(provider.options || {}), // per-provider overrides (e.g. temperature)
        model: provider.model,
        ...(providerOptions ? { providerOptions } : {}),
        onError: ({ error }) => { capturedError = error; },
        // Surface tool activity, but only before the answer text starts — a tool
        // call mid-answer must not interrupt the streamed prose.
        onChunk: onToolCall
          ? ({ chunk }) => { if (!wroteText && chunk?.type === 'tool-call') onToolCall(chunk); }
          : undefined,
      });

      for await (const chunk of result.textStream) {
        if (chunk) { onText(chunk); wroteText = true; }
      }
    } catch (err) {
      // Catches both async stream errors AND synchronous provider errors thrown
      // at streamText() construction (e.g. an incompatible model-spec version).
      // Either way, no text was sent yet, so we fall through to the next
      // provider instead of letting the whole request abort.
      capturedError = err;
    }

    // Committed once any text is out — return, reporting a late failure if any.
    if (wroteText) {
      return { wroteText: true, provider: provider.name, error: capturedError };
    }

    // No text: remember why and let the next provider try.
    lastError = capturedError || new Error('Model produced no text output');
    if (capturedError) {
      console.error(`Tutor provider "${provider.name}" failed, falling back:`, capturedError);
    }
  }

  return { wroteText: false, provider: null, error: lastError };
}

/**
 * One-shot (non-streaming) text generation with the same provider fallback as
 * streamTextWithFallback — for the non-agentic endpoints (explainer, simplify)
 * Tries each chain entry in order until one returns text.
 *
 * The reasoning cap comes from the entries in buildModelChain(), so callers
 * pass only system, prompt, maxOutputTokens and the like.
 * The `result` is returned too, so a caller that needs provider extras (e.g.
 * `.sources`) can reach them.
 *
 * An optional `temperature` replaces the one on the chain entry, so a caller
 * that must stay faithful to its input (e.g. simplify) can pin a low one. An
 * entry with no temperature is left alone.
 *
 * @param {Object} opts  { chain, temperature?, ...any generateText options }
 * @returns {Promise<{ text: string, provider: string|null, result: unknown, error: unknown }>}
 */
export async function generateTextWithFallback({ chain, temperature, ...options }) {
  let lastError = null;

  for (const provider of chain) {
    // Start from the provider's own overrides, then let the caller's temperature
    // replace it — but only when this entry already carries a temperature.
    const perProvider = { ...(provider.options || {}) };
    if (temperature != null && Object.prototype.hasOwnProperty.call(perProvider, 'temperature')) {
      perProvider.temperature = temperature;
    }

    const providerOptions = provider.providerOptions
      ? { ...(options.providerOptions || {}), ...provider.providerOptions }
      : options.providerOptions;

    try {
      const result = await generateText({
        ...options,
        ...perProvider, // per-provider overrides (temperature, etc.)
        model: provider.model,
        ...(providerOptions ? { providerOptions } : {}),
      });
      const text = (result?.text || '').trim();
      if (text) return { text, provider: provider.name, result, error: null };
      lastError = new Error('Model produced no text output');
    } catch (err) {
      lastError = err;
      console.error(`Provider "${provider.name}" failed, falling back:`, err);
    }
  }

  return { text: '', provider: null, result: null, error: lastError };
}
