import { describe, expect, it } from 'vitest';

import { PiRuntimeAdapter } from '../../packages/runtime-pi/src/index.js';

const liveDescribe = process.env.OLLAMA_LIVE === '1' ? describe : describe.skip;

liveDescribe('Ollama live model integration', () => {
  it(
    'streams a response through Pi and the OpenAI-compatible Ollama endpoint',
    async () => {
      const adapter = new PiRuntimeAdapter();
      const events = [];
      const session = await adapter.createSession({
        conversationId: crypto.randomUUID(),
        agentVersion: { id: 'ollama-live-agent', systemPrompt: 'Follow the user instruction exactly.' },
        model: {
          id: 'ollama-qwen2-0.5b',
          modelName: 'qwen2:0.5b',
          baseUrl: 'http://127.0.0.1:11434/v1',
          apiKey: 'ollama',
        },
        skills: [],
        history: [],
      });

      for await (const event of adapter.run(session, {
        runId: crypto.randomUUID(),
        message: 'Reply with exactly: OLLAMA_LIVE_OK',
      })) {
        events.push(event);
      }

      const text = events
        .filter((event) => event.type === 'assistant.delta')
        .map((event) => ('delta' in event ? event.delta : ''))
        .join('');

      console.info(`Ollama normalized events: ${JSON.stringify(events)}`);
      expect(events.some((event) => event.type === 'run.completed')).toBe(true);
      expect(text.trim().length).toBeGreaterThan(0);
      console.info(`Ollama live response: ${text.trim()}`);
      await adapter.dispose(session);
    },
    120_000,
  );
});
