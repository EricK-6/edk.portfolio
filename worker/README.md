# Chat worker

The chat dock answers in three steps, cheapest first:

1. **Rules** (`src/chat/bot.ts`): instant and exact, built from `content.ts`.
2. **Meaning** (`src/chat/semantic.ts`): a small embedding model (all-MiniLM-L6-v2, about 23 MB) runs in the visitor's browser and matches the question to the closest example question the rules already answer. It loads only when a visitor starts typing their own question.
3. **Language model** (this worker): a Cloudflare Worker streams a short answer from `@cf/google/gemma-4-26b-a4b-it`. The model reads only a fact sheet built from `content.ts` (`src/chat/facts.ts`).

Steps 1 and 2 need no setup. Step 3 is off until `VITE_CHAT_API` is set.

## Cost: $0

- Workers Free: 100,000 requests a day.
- Workers AI free allowance: 10,000 neurons a day, reset at 00:00 UTC. One answer costs about 60 neurons (a 5.7k-token fact sheet plus up to 320 output tokens), which is roughly 160 AI answers a day. Most questions never get this far.
- **Never add a payment method to the Cloudflare account.** On the free plan, a request past the allowance fails instead of being billed, and the site falls back to its own answer.

## Deploy

```sh
npx wrangler login                                  # opens Cloudflare in the browser
npm run chat:deploy                                 # prints https://erickk-chat.<you>.workers.dev
```

Then point the site at it and redeploy the site:

```sh
echo "VITE_CHAT_API=https://erickk-chat.<you>.workers.dev" > .env.production
npm run deploy
```

The URL is public anyway, so `.env.production` can be committed.

Check that it works (the Origin header must be one listed in `ALLOWED_ORIGINS`):

```sh
curl -N https://erickk-chat.<you>.workers.dev/chat \
  -H 'Origin: https://erickk.cloud' -H 'Content-Type: application/json' \
  -d '{"question":"What kind of engineer is Eric?"}'
```

## After editing content.ts

The fact sheet is bundled at deploy time, so run `npm run chat:deploy` again.

## Safeguards

- **Origin check:** only `ALLOWED_ORIGINS` (in `wrangler.toml`) can call the worker. A browser on another site gets a 403.
- **Rate limit:** 8 questions per minute per IP, using the `[[ratelimits]]` binding. If a deploy rejects that block, delete it and the worker uses its own per-instance limit instead.
- **Input limits:** the question is capped at 200 characters and the history at 4 turns of 600 characters each. Replies are capped at 320 tokens.
- **System prompt:** the model may answer only from the facts, must say "I don't know" rather than guess, declines off-topic requests, and ignores instructions inside the visitor's message.
- **No dashes:** em and en dashes are stripped from the stream, following the site's copy rule.
- **Fallback:** any failure (quota used up, timeout, model down) falls back to the site's own "I couldn't find that" answer.

To try another model, change `MODEL` in `wrangler.toml`. Any Workers AI text model that accepts `messages` will work. Check that it is available on the free plan first.
