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

const SIDE_VIEW = 'drawn in strict SIDE PROFILE (facing right),';
const FRONT_VIEW = 'drawn in strict FRONT VIEW (facing the viewer, symmetrical),';
const VIEW_RULE_SIDE = 'never a front or back view, never a zoom on the working muscle;';
const VIEW_RULE_FRONT = 'never a side or back view, never a zoom on the working muscle;';

export const styleFor = (front = false) => [
  'Flat vector illustration, calm, minimal, editorial, perfectly square 1:1 composition.',
  `One faceless, featureless, gender-neutral mannequin athlete with simple rounded proportions, ${front ? FRONT_VIEW : SIDE_VIEW}`,
  'WIDE FULL-BODY SHOT: the head AND both feet AND the WHOLE piece of equipment are fully inside the frame with at least 10% empty margin on every side, centred, the figure filling about 65% of the frame height, same scale for every exercise;',
  `never a close-up, never a torso or arm crop, ${front ? VIEW_RULE_FRONT : VIEW_RULE_SIDE}`,
  'caught at the peak of the movement, with the gym equipment drawn simply, REALISTICALLY and accurately (a cable station shows its tower, pulley, cable and weight stack; a barbell is a long thin steel bar with round plates at both ends; dumbbells are clearly visible and large enough to read).',
  'Anatomically correct human body with two arms and two legs, natural joint angles, no extra or missing limbs.',
  'Strictly limited flat palette: perfectly uniform background #F3F3F1 (neutral light grey, NOT cream, NOT beige, no floor line, no shadow);',
  'mannequin in light grey #DAD9D4 with a uniform thin dark outline #1B1B19 (never white, never outline-only); equipment in mid grey #9A9993 and dark grey #4A4A46;',
  'brick red #A33218 ONLY on the target muscles (primary muscles solid brick red, secondary muscles light brick #D9A89B). No other colour.',
  'No gradients, no glow, no drop shadow, no ground shadow or ellipse under the feet, no paper grain, no noise, no texture, no border, no background objects, no text, no letters, no numbers, no logo, no watermark.',
].join(' ');
export const STYLE = styleFor(false);

const EQUIPMENT = {
  barbell: 'a barbell with plates', dumbbell: 'dumbbells', cable: 'a cable machine with a pulley and handle',
  machine: 'a selectorised weight machine', smith: 'a Smith machine (barbell on fixed vertical rails)', bodyweight: 'no equipment (bodyweight)',
  ez_bar: 'an EZ curl bar', plate: 'a weight plate', other: 'simple gym equipment',
};
const label = (m) => m.replace(/_/g, ' ');

// précisions pour les mouvements que le modèle comprend mal à partir du seul nom
const HINTS = {
  dips: 'Parallel-bar dips: the mannequin supports itself between two parallel dip bars, arms bent at the bottom of the movement, torso leaning forward, legs bent behind.',
  'reverse-curl': 'Standing, holding a straight bar with an overhand (pronated) grip, palms facing down, forearms level, elbows tucked at the sides. Seen from the side the bar appears as a single round plate disc on the near end of a thin bar. Full standing body from head to feet.',
  'arnold-press': 'Seated on an upright bench, holding a large dumbbell in each hand in front of the shoulders with palms facing the body, elbows pointing forward, about to rotate and press overhead (Arnold press).',
  'barbell-hamstring-curl': 'Barbell stiff-legged deadlift for the hamstrings: standing, hinging forward at the hips with a flat back, knees only slightly bent, arms hanging straight down holding a loaded barbell that is just below the knees. Seen from the side the barbell shows as a round plate on a thin bar.',
  'smith-hamstring-curl': 'Smith machine stiff-legged deadlift for the hamstrings: standing inside a Smith machine (two vertical rails with a bar), hinging forward at the hips with a flat back and nearly straight legs, hands holding the Smith bar just below the knees.',
  'barbell-hip-thrust': 'Barbell hip thrust: the upper back rests on the long side of a flat bench, feet flat on the floor, knees bent at 90 degrees, hips fully lifted so the torso and thighs form a straight line, a loaded barbell lying across the hips held by both hands.',
  'hip-thrust': 'Hip thrust machine: the mannequin sits on the floor with its upper back against a padded bench, a padded lever belt across the hips, feet flat on the floor, hips lifted high in the top position.',
  'behind-the-back-cable-curl': 'Standing with the back to a low cable pulley: the arm is held slightly behind the body and holds a single handle attached to the low pulley, elbow bent, curling the handle forward. Full cable tower with weight stack behind the mannequin.',
  'bench-cable-fly': 'The mannequin lies flat on its back on a horizontal bench, arms extended straight up above the chest each holding a cable handle, cables running down to a cable tower with weight stack at the head end of the bench.',
  'bench-press': 'Flat barbell bench press: the mannequin LIES ON ITS BACK on a flat horizontal bench, feet on the floor, pressing a loaded barbell straight up above the chest with the arms extended. The head rests on the bench.',
  'bench-press-smith': 'Smith machine bench press: the mannequin LIES ON ITS BACK on a flat bench placed inside a Smith machine, pressing the Smith bar straight up with arms extended; the two vertical rails of the Smith machine are visible.',
  'bulgarian-split-squat': 'Bulgarian split squat: the rear foot rests on top of a flat bench behind the mannequin, the front foot is planted on the floor well in front, the front knee bent at 90 degrees, torso upright, a dumbbell hanging in each hand.',
  'bulgarian-split-squat-smith': 'Smith machine Bulgarian split squat: the bar of the Smith machine rests on the shoulders, the rear foot rests on a flat bench behind, the front foot is on the floor, the front knee bent at 90 degrees, torso upright.',
  butterfly: 'Butterfly (pec deck) machine, seen from the side: the mannequin sits with its back against the backrest, upper arms horizontal, forearms and elbows pressed against the vertical padded arms of the machine which are being brought together in front of the chest; the weight stack stands behind the backrest.',
  'dumbbell-row': 'One-arm dumbbell row: the mannequin has one knee and one hand resting on a flat bench, back flat and parallel to the floor, the other arm pulling a dumbbell up to the hip with the elbow pointing back and up.',
  'dumbbell-shrug': 'Standing upright, a heavy dumbbell hanging in each hand with the arms straight down along the sides, shoulders lifted high towards the ears (shrug). Dumbbells at hip level.',
  'hack-squat': 'Hack squat machine: the mannequin stands on an inclined footplate with its back against an inclined back pad (about 45 degrees), shoulders under two padded shoulder supports, knees deeply bent in the bottom position; angled rails.',
  'hanging-leg-raise': 'Hanging leg raise: the mannequin hangs from a horizontal pull-up bar mounted on two posts, hands gripping the bar, arms straight overhead, both legs raised straight in front until horizontal. The whole bar and posts are visible.',
  'incline-bench-dumbbell-shrug': 'Chest-supported shrug: the mannequin lies face down on an incline bench (about 45 degrees) with the chest against the backrest, arms hanging straight down holding a dumbbell in each hand, shoulders shrugged up.',
  'lateral-raise': 'FRONT VIEW. Standing, both arms raised straight out to the sides to shoulder height, each hand holding a dumbbell, the body forming a letter T. Both dumbbells clearly visible.',
  'lateral-raise-banc': 'FRONT VIEW. Seated on the edge of a flat bench, both arms raised straight out to the sides to shoulder height, each hand holding a dumbbell, the body forming a letter T.',
  'lateral-raise-machine': 'FRONT VIEW. Seated lateral raise machine: the mannequin sits upright, elbows resting against two padded lever arms which are lifted out to the sides to shoulder height.',
  'military-press-dumbbells': 'FRONT VIEW. Standing, both arms fully extended straight overhead, each hand holding a large dumbbell above the head. Both dumbbells clearly visible.',
  'prone-leg-curl': 'Lying leg curl machine: the mannequin lies FACE DOWN on a padded bench, the ankles hooked under a padded roller, both heels curled up towards the buttocks (knees at about 90 degrees).',
  'pull-up': 'FRONT VIEW. The mannequin hangs from a horizontal pull-up bar mounted on two tall posts, hands in an overhand wide grip, chin above the bar, elbows bent, legs hanging slightly bent behind. Whole bar and posts visible.',
  'seated-leg-curl': 'Seated leg curl machine: the mannequin sits reclined against a backrest, a padded bar holds the thighs down, the ankles rest on a padded roller below the knees and are pressed down and back, legs bent; the weight stack stands behind.',
  'sissy-squat': 'Sissy squat machine: the mannequin stands on tiptoes on a small platform, the shins pressed against a padded roller, the torso leaning far backwards and the knees pushed forward, one hand holding the upright post of the machine.',
  'skull-crusher': 'Skull crusher: the mannequin lies on its back on a flat bench, feet on the floor, upper arms vertical, elbows bent, lowering an EZ bar towards the forehead.',
  'smith-calf-raise': 'Smith machine standing calf raise: the mannequin stands inside a Smith machine with the bar resting on the shoulders behind the neck, the balls of the feet on a small wooden block, heels raised high.',
  'wide-grip-seated-row': 'Seated cable row with a long wide bar: the mannequin sits upright on a bench with its feet on a footplate, pulling a long straight wide bar to the lower chest with the elbows out; a low pulley cable runs horizontally from the bar to the weight stack in front of the mannequin.',
  'barbell-bend-row': 'Bent-over barbell row: knees slightly bent, torso almost parallel to the floor, flat back, a loaded barbell pulled up to the lower ribs; seen from the side the barbell shows as a round plate on a thin bar.',
  'cable-shrug': 'Standing facing a low cable pulley, arms hanging straight down holding the handle, shoulders shrugged up towards the ears; full cable tower with weight stack.',
  deadlift: 'Conventional barbell deadlift at the start: feet under the bar, hips higher than the knees, flat back, arms straight holding the bar close to the shins; seen from the side the barbell shows as a round plate on a thin bar.',
  'declined-bench-press': 'The mannequin lies on a DECLINE bench (the bench slopes downward towards the head, so the head is lower than the hips), the feet hooked under the leg pads, pressing a loaded barbell upward.',
  'incline-dumbbell-curl': 'Seated on a bench inclined at about 45 degrees with the back reclined against it, the arms hang straight down behind the line of the torso, curling a dumbbell.',
  'shoulder-press-barre': 'Standing overhead barbell press: the barbell is held above the head with the arms fully extended; seen from the side the barbell shows as a round plate on a thin bar. Full standing body.',
};
const FRONT = new Set(Object.entries(HINTS).filter(([, h]) => h.startsWith('FRONT VIEW')).map(([k]) => k));

export function promptFor(row, secondary) {
  const sec = secondary.length ? ` Secondary muscles (light brick): ${secondary.map(label).join(', ')}.` : '';
  return `${styleFor(FRONT.has(row.slug))}\nExercise: "${row.name}", using ${EQUIPMENT[row.equipment] ?? EQUIPMENT.other}. Primary muscle (solid brick red): ${label(row.muscle)}.${sec} Show the exercise being performed correctly.${HINTS[row.slug] ? ` ${HINTS[row.slug]}` : ''}`;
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
