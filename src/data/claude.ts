/**
 * Seul endroit qui parle à Claude. La photo part directement du téléphone, avec la clé de l'utilisateur ;
 * rien d'autre n'est envoyé (ni séances, ni poids). Le SDK n'est chargé que si l'analyse est activée.
 */
import { MealAnswer, mealPrompt, readAnswer, type AiModel, type MealGuess } from '../domain/meal-ai';
import { cleanLine } from '../domain/meals';
import { sniffImage, toBase64 } from '../domain/media';

export type AiFailure = 'offline' | 'key' | 'credit' | 'busy' | 'no-food' | 'failed';
/** `detail` : la raison donnée par le service, affichée telle quelle pour pouvoir la signaler. */
export type AiResult<T> = { ok: true; value: T } | { ok: false; why: AiFailure; detail?: string };

export const looksLikeKey = (key: string): boolean => /^sk-ant-[\w-]{20,300}$/.test(key);

async function connect(apiKey: string) {
  const [{ default: Anthropic }, { zodOutputFormat }] = await Promise.all([import('@anthropic-ai/sdk'), import('@anthropic-ai/sdk/helpers/zod')]);
  // clé personnelle, saisie sur ce téléphone et gardée dessus : c'est le cas prévu pour un appel depuis le navigateur
  return { Anthropic, zodOutputFormat, client: new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 45_000 }) };
}

async function guarded<T>(apiKey: string, run: (c: Awaited<ReturnType<typeof connect>>) => Promise<AiResult<T>>): Promise<AiResult<T>> {
  let sdk: Awaited<ReturnType<typeof connect>>;
  try {
    sdk = await connect(apiKey);
  } catch {
    return { ok: false, why: 'offline' };
  }
  try {
    return await run(sdk);
  } catch (e) {
    const { Anthropic } = sdk;
    if (e instanceof Anthropic.APIConnectionError) return { ok: false, why: 'offline' };
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return { ok: false, why: 'key' };
    if (e instanceof Anthropic.APIError) {
      if (e.status === 402 || e.type === 'billing_error') return { ok: false, why: 'credit' };
      if (e.status === 429 || (e.status ?? 0) >= 500) return { ok: false, why: 'busy' };
      return { ok: false, why: 'failed', detail: cleanLine(`${e.status ?? ''} ${e.message}`, 200) };
    }
    return { ok: false, why: 'failed' };
  }
}

/** Vérifie la clé sans rien dépenser. */
export const checkKey = (key: string, model: AiModel): Promise<AiResult<true>> =>
  guarded(key, async ({ client }) => {
    await client.models.retrieve(model);
    return { ok: true, value: true };
  });

export const analyzeMeal = (o: { key: string; model: AiModel; photo: Uint8Array; lang: 'fr' | 'en'; usual: readonly string[]; signal?: AbortSignal }): Promise<AiResult<MealGuess>> =>
  guarded<MealGuess>(o.key, async ({ client, zodOutputFormat }) => {
    const mime = sniffImage(o.photo);
    if (!mime) return { ok: false, why: 'failed' };
    const r = await client.messages.parse(
      {
        model: o.model,
        max_tokens: 4000,
        output_config: { effort: 'low', format: zodOutputFormat(MealAnswer) },
        system: mealPrompt(o.lang, o.usual),
        messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: mime, data: toBase64(o.photo) } }, { type: 'text', text: 'Fill in the diary for this photo.' }] }],
      },
      { signal: o.signal },
    );
    if (r.stop_reason !== 'end_turn' || !r.parsed_output) return { ok: false, why: 'failed', detail: r.stop_reason ?? undefined };
    const guess = readAnswer(r.parsed_output);
    return guess ? { ok: true, value: guess } : { ok: false, why: 'no-food' };
  });
