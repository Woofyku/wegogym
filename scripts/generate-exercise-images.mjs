#!/usr/bin/env node
/**
 * Génère une illustration par exercice de la bibliothèque, TOUTES dans le même style
 * (modèle d'image Gemini, « Nano Banana »).
 *
 *   node scripts/generate-exercise-images.mjs --list-models
 *   node scripts/generate-exercise-images.mjs --samples                  # 4 essais pour valider la DA
 *   node scripts/generate-exercise-images.mjs --all --style-ref assets-src/samples/bench-press.png
 *   node scripts/generate-exercise-images.mjs --only bench-press,squat --force
 *
 * Ensuite : python3 scripts/optimize-exercise-images.py  (PNG bruts -> petits WebP embarqués).
 *
 * Node ne lit pas le proxy du bac à sable tout seul : lancer avec NODE_USE_ENV_PROXY=1.
 * Modèles d'image = offre payante de Gemini (limite 0 en offre gratuite : erreur 429 « Quota exceeded »).
 *
 * Aucune clé n'est stockée dans le dépôt : en session cloud, le proxy réseau ajoute la clé enregistrée
 * à la requête ; en local, exporter GEMINI_API_KEY. Les PNG bruts (assets-src/) ne sont pas versionnés.
 * Rien de tout cela ne tourne dans l'appli : les images sont embarquées, aucun appel réseau à l'exécution.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readLibraryRows, readSecondary } from './lib/library-rows.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const HOST = 'https://generativelanguage.googleapis.com/v1beta';
// Sans GEMINI_API_KEY (session cloud : le proxy ajoute la clé en « Bearer »), on passe par le point d'entrée
// compatible OpenAI (images/generations), seul à accepter ce format ; il ne prend pas d'image de référence de style.
// Avec GEMINI_API_KEY (poste local) : API native, avec image de référence possible.
const COMPAT = !process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_IMAGE_MODEL ?? 'gemini-2.5-flash-image';
const KEY = process.env.GEMINI_API_KEY ?? 'proxy-injected';
const OUT = join(root, 'assets-src', 'exercises');
const SAMPLES = join(root, 'assets-src', 'samples');

export const STYLE = [
  'Flat vector illustration, calm, minimal, editorial, perfectly square 1:1 composition.',
  'One faceless, featureless, gender-neutral mannequin athlete with simple rounded proportions, drawn in strict SIDE PROFILE (facing right),',
  'WIDE FULL-BODY SHOT: the head AND both feet AND the WHOLE piece of equipment are fully inside the frame with at least 10% empty margin on every side, centred, the figure filling about 65% of the frame height, same scale for every exercise;',
  'never a close-up, never a torso or arm crop, never a front or back view, never a zoom on the working muscle;',
  'caught at the peak of the movement, with the gym equipment drawn simply and accurately (a cable station shows its tower, pulley, cable and weight stack).',
  'Strictly limited flat palette: perfectly uniform background #F3F3F1 (neutral light grey, NOT cream, NOT beige, no floor line, no shadow);',
  'mannequin in light grey #DAD9D4 with a uniform thin dark outline #1B1B19; equipment in mid grey #9A9993 and dark grey #4A4A46;',
  'brick red #A33218 ONLY on the target muscles (primary muscles solid brick red, secondary muscles light brick #D9A89B). No other colour.',
  'No gradients, no glow, no drop shadow, no ground shadow or ellipse under the feet, no paper grain, no noise, no texture, no border, no background objects, no text, no letters, no numbers, no logo, no watermark.',
].join(' ');

const EQUIPMENT = {
  barbell: 'a barbell with plates', dumbbell: 'dumbbells', cable: 'a cable machine with a pulley and handle',
  machine: 'a selectorised weight machine', smith: 'a Smith machine (barbell on fixed vertical rails)', bodyweight: 'no equipment (bodyweight)',
  ez_bar: 'an EZ curl bar', plate: 'a weight plate', other: 'simple gym equipment',
};
const label = (m) => m.replace(/_/g, ' ');

// précisions pour les mouvements que le modèle comprend mal à partir du seul nom
const HINTS = {
  dips: 'Parallel-bar dips: the mannequin supports itself between two parallel dip bars, arms bent at the bottom of the movement, torso leaning forward, legs bent behind.',
  'reverse-curl': 'Standing barbell curl with an overhand (pronated) grip, forearms level, elbows tucked at the sides, full standing body visible from head to feet.',
};

export function promptFor(row, secondary) {
  const sec = secondary.length ? ` Secondary muscles (light brick): ${secondary.map(label).join(', ')}.` : '';
  return `${STYLE}\nExercise: "${row.name}", using ${EQUIPMENT[row.equipment] ?? EQUIPMENT.other}. Primary muscle (solid brick red): ${label(row.muscle)}.${sec} Show the exercise being performed correctly.${HINTS[row.slug] ? ` ${HINTS[row.slug]}` : ''}`;
}

async function api(path, body) {
  const res = await fetch(`${HOST}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'x-goog-api-key': KEY, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status} ${text.slice(0, 300)}`), { status: res.status });
  return JSON.parse(text);
}

const isImage = (b) =>
  (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) || (b[0] === 0xff && b[1] === 0xd8) || (b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP');

async function generateCompat(prompt) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(`${HOST}/openai/images/generations`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ model: MODEL, prompt, n: 1, response_format: 'b64_json' }),
      });
      const text = await res.text();
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status} ${text.slice(0, 300)}`), { status: res.status });
      const b64 = JSON.parse(text).data?.[0]?.b64_json;
      if (!b64) throw new Error('pas d’image dans la réponse');
      const bytes = Buffer.from(b64, 'base64');
      if (!isImage(bytes)) throw new Error('contenu reçu : ce n’est pas une image');
      return bytes;
    } catch (e) {
      if (attempt === 4 || (e.status && e.status < 500 && e.status !== 429)) throw e;
      await new Promise((r) => setTimeout(r, 2000 * attempt ** 2));
    }
  }
}

async function generate(prompt, styleRefPath) {
  if (COMPAT) return generateCompat(prompt);
  const parts = [];
  if (styleRefPath) {
    parts.push({ inline_data: { mime_type: 'image/png', data: readFileSync(styleRefPath).toString('base64') } });
    parts.push({ text: 'The attached image is ONLY a style reference (palette, line weight, mannequin, framing). Do not copy its exercise. Draw the new exercise below in exactly the same style.' });
  }
  parts.push({ text: prompt });
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const r = await api(`/models/${MODEL}:generateContent`, { contents: [{ parts }], generationConfig: { responseModalities: ['IMAGE'] } });
      const img = r.candidates?.[0]?.content?.parts?.find((p) => (p.inlineData ?? p.inline_data)?.data);
      if (!img) throw new Error(`pas d'image dans la réponse (${r.candidates?.[0]?.finishReason ?? 'inconnu'})`);
      const bytes = Buffer.from((img.inlineData ?? img.inline_data).data, 'base64');
      if (!isImage(bytes)) throw new Error('contenu reçu : ce n’est pas une image');
      return bytes;
    } catch (e) {
      if (attempt === 4 || (e.status && e.status < 500 && e.status !== 429)) throw e;
      await new Promise((r) => setTimeout(r, 2000 * attempt ** 2));
    }
  }
}

async function pool(items, n, fn) {
  let i = 0;
  const run = async () => { while (i < items.length) await fn(items[i++]); };
  await Promise.all(Array.from({ length: n }, run));
}

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const opt = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : undefined);

if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = readLibraryRows();
  const secondary = readSecondary();
  if (flag('--list-models')) {
    if (COMPAT) {
      const r = await (await fetch(`${HOST}/openai/models`)).json();
      for (const m of r.data ?? []) if (/image/i.test(m.id)) console.log(m.id, '·', m.display_name);
    } else {
      const r = await api('/models?pageSize=200');
      for (const m of r.models ?? []) if (/image/i.test(m.name) && (m.supportedGenerationMethods ?? []).includes('generateContent')) console.log(m.name, '·', m.displayName);
    }
  } else if (flag('--samples')) {
    mkdirSync(SAMPLES, { recursive: true });
    const picks = ['Bench press', 'Seated row', 'Barbell squat', 'Barbell curl'].map((n) => rows.find((r) => r.name === n) ?? rows.find((r) => r.name.toLowerCase().includes(n.split(' ').pop().toLowerCase())));
    await pool(picks.filter(Boolean), 2, async (row) => {
      const png = await generate(promptFor(row, secondary[row.name] ?? []), opt('--style-ref'));
      writeFileSync(join(SAMPLES, `${row.slug}.png`), png);
      console.log('échantillon', row.slug, png.length, 'octets');
    });
  } else if (flag('--all') || opt('--only')) {
    mkdirSync(OUT, { recursive: true });
    const only = opt('--only')?.split(',');
    const todo = rows.filter((r) => (!only || only.includes(r.slug)) && (flag('--force') || !existsSync(join(OUT, `${r.slug}.png`))));
    const ref = opt('--style-ref');
    console.log(`${todo.length} illustration(s) à générer (modèle ${MODEL})`);
    let done = 0;
    const failed = [];
    await pool(todo, Number(opt('--concurrency') ?? 2), async (row) => {
      try {
        writeFileSync(join(OUT, `${row.slug}.png`), await generate(promptFor(row, secondary[row.name] ?? []), ref));
        console.log(`[${++done}/${todo.length}]`, row.slug);
      } catch (e) {
        failed.push(row.slug);
        console.error('ÉCHEC', row.slug, e.message);
      }
    });
    if (failed.length) { console.error('À relancer :', failed.join(',')); process.exitCode = 1; }
  } else {
    console.error('usage : --list-models | --samples [--style-ref f.png] | --all [--style-ref f.png] [--only a,b] [--force] [--concurrency n]');
    process.exitCode = 1;
  }
}
