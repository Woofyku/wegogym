/**
 * Types du domaine WE GO GYM.
 * Tout le poids est en kg. Les poulies et machines se règlent par échelons (stack) : voir weights.ts.
 */

/** Série de warm-up ou série de travail. */
export type SetKind = 'warmup' | 'work';

/** Étiquettes de série, issues du vocabulaire du carnet. */
export type SetTag =
  | 'slow' // "slow"
  | 'very_slow' // "very slow" (retenir l'excentrique)
  | 'tempo'
  | 'max' // "max" (série à l'échec)
  | 'squeeze'
  | 'unilateral'
  | 'myo' // myo-reps
  | 'explosive'
  | 'assisted' // "aide"
  | 'eccentric' // focus phase négative
  | 'iso'
  | 'to_increase'; // "A MONTER" : objectif de progression

export const ALL_SET_TAGS: readonly SetTag[] = [
  'slow',
  'very_slow',
  'tempo',
  'max',
  'squeeze',
  'unilateral',
  'myo',
  'explosive',
  'assisted',
  'eccentric',
  'iso',
  'to_increase',
];

export interface SetEntry {
  kind: SetKind;
  /** Charge en kg. null = non renseignée. */
  weight: number | null;
  /** Reps (borne basse si fourchette). null = non renseignées. */
  reps: number | null;
  /** Borne haute d'une fourchette de reps ("8-10" → reps 8, repsMax 10). */
  repsMax: number | null;
  /** "~10" : nombre de reps approximatif. */
  approx: boolean;
  /** Série enchaînée sans repos à la précédente (dégressive, ">"). */
  drop: boolean;
  tags: SetTag[];
  /** Texte libre conservé (ex. "corde", "reverse curl", "sur le côté"). */
  note: string | null;
  /** Durée de la série en secondes, si le chrono tournait. */
  seconds?: number;
  /** Repos jusqu'à la série suivante, en secondes. */
  rest?: number;
}

/** Le chrono de la séance en cours : une série, ou le repos qui la suit. */
export interface Timer {
  phase: 'set' | 'rest';
  exerciseId: string;
  since: string;
  /** Rang de la série notée à qui appartient ce repos. */
  set?: number;
  /** Durée de la série finie, tant qu'elle n'est pas notée. */
  work?: number;
}

export type ParseStatus = 'ok' | 'review' | 'unparsed';

export interface ParsedExercise {
  name: string;
  /** Réglage machine : "h6", "plate 5", "hauteur 3 banc hauteur 15 poulie"… */
  setup: string | null;
  sets: SetEntry[];
  /** Notes libres (commentaires, texte non reconnu). */
  notes: string[];
  /** Ligne source, toujours conservée : aucune donnée n'est perdue. */
  raw: string;
  line: number;
  /** Section de premier niveau (LEGS, PUSH, BACK…), ou null. */
  section: string | null;
  /** Sous-section (BICEPS, "Triceps intensive"…), ou null. */
  subsection: string | null;
  status: ParseStatus;
  warnings: string[];
  /** Exo précédé d'un "OU" : alternative de l'exo précédent. */
  alternativeOfPrevious: boolean;
  /** Ligne "Superset ..." : à enchaîner avec l'exo précédent. */
  supersetWithPrevious: boolean;
  /** Exo au poids du corps ("pdc") : "x12" = 12 reps. */
  bodyweight: boolean;
}

/** Un bloc = un jour d'entraînement potentiel (délimité par date ou séparateur). */
export interface ParsedBlock {
  /** Date ISO (YYYY-MM-DD) si le document en donne une. */
  date: string | null;
  exercises: ParsedExercise[];
}

export type LineKind =
  | 'title'
  | 'section' // en-tête de premier niveau (LEGS, PUSH…)
  | 'subsection' // sous-titre (BICEPS, "Triceps intensive :"…)
  | 'date'
  | 'separator'
  | 'alt' // "OU"
  | 'principle'
  | 'exercise'
  | 'continuation' // texte rattaché à l'exo précédent
  | 'orphan'; // texte sans exo auquel se rattacher

export interface ParsedDocument {
  title: string;
  /** Journal de classification : chaque ligne non vide du document y figure. */
  lines: { line: number; text: string; kind: LineKind }[];
  blocks: ParsedBlock[];
  /** Principes / remarques générales ("=> Valider chaque semaine..."). */
  principles: string[];
  /** Lignes non classées (info, jamais perdues). */
  orphanLines: { line: number; text: string }[];
}

/* ------------------------------------------------------------------ */
/* Entités persistées                                                  */
/* ------------------------------------------------------------------ */

export type Muscle =
  | 'chest'
  | 'lats'
  | 'upper_back'
  | 'traps'
  | 'front_delts'
  | 'side_delts'
  | 'rear_delts'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'adductors'
  | 'abductors'
  | 'calves'
  | 'abs'
  | 'lower_back';

export type Equipment =
  | 'barbell'
  | 'dumbbell'
  | 'cable'
  | 'machine'
  | 'smith'
  | 'bodyweight'
  | 'ez_bar'
  | 'plate'
  | 'other';

export interface Exercise {
  id: string;
  name: string;
  aliases: string[];
  /** Muscle principal. */
  muscle: Muscle | null;
  /** Muscles secondaires (sollicités en appui). */
  secondary: Muscle[];
  equipment: Equipment | null;
  bodyweight: boolean;
  /** Échelons de poids de la machine ou des haltères (ex. 4,5 · 9 · 14…). null = poids libre. */
  weightSteps: number[] | null;
  /** Dernier réglage machine connu ("h6", "plate 5"…). */
  defaultSetup: string | null;
  /** id de la bibliothèque dont l'exo est issu, sinon null (exo perso). */
  libraryId: string | null;
  custom: boolean;
  /** Objectif de charge (kg) que l'utilisateur veut atteindre sur cet exo ; un échelon si l'exo en a. */
  goalKg: number | null;
  /** Description écrite par l'utilisateur (une étape par ligne). null = celle de la bibliothèque. */
  description: string | null;
  /** Id d'une image ajoutée par l'utilisateur (table `media`), sinon null. */
  imageId: string | null;
  /** Comment il se charge, quand on l'a dit à la main ; absent = déduit du matériel. */
  load?: 'stack' | 'discs' | 'dumbbell' | 'free';
  /** Objectif dans les autres salles (une machine n'y a pas les mêmes plaques) ; `goalKg` vaut pour la première. */
  gymGoals?: Record<string, number>;
  /** Mis en favori ; absent = non. */
  favorite?: true;
}

/** Une course à pied (suivi à part de la musculation). */
export interface Run {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  distanceKm: number | null;
  durationMin: number | null;
  note: string | null;
  /** Ce que Strava sait en plus ; absent d'une course notée à la main. */
  detail?: RunDetail;
  /** Paire portée, si on l'a dite. */
  shoeId?: string;
}

export interface Shoe {
  id: string;
  name: string;
  /** Kilomètres déjà faits avant de la noter ici. */
  startKm: number;
  /** À changer à partir de là. */
  maxKm: number;
  retired: boolean;
  /** Nom de la paire sur Strava, pour la reconnaître à l'import même renommée. */
  gear: string | null;
}

export interface RunDetail {
  /** Départ, en temps universel (sert aussi à reconnaître une course déjà importée). */
  startedAt: string | null;
  name: string | null;
  /** Dénivelé positif, en mètres. */
  elevationM: number | null;
  avgHr: number | null;
  maxHr: number | null;
  /** Pas par minute (les deux pieds). */
  cadence: number | null;
  calories: number | null;
  /** Secondes de chaque kilomètre complet, dans l'ordre. Vide sans trace GPS. */
  splits: number[];
}

export type BodyPart = 'waist' | 'hips' | 'chest' | 'arm' | 'thigh' | 'calf';

/** Poids du corps et mensurations d'un jour (une seule mesure par jour). */
export interface BodyEntry {
  /** « body-YYYY-MM-DD » */
  id: string;
  /** YYYY-MM-DD */
  date: string;
  weightKg: number | null;
  /** Tours en cm, seulement ceux qui ont été mesurés. */
  parts: Partial<Record<BodyPart, number>>;
}

/** Planning : quelles playlists, quels jours. */
export interface Plan {
  /** Gabarit de semaine : index 0 = lundi … 6 = dimanche, ids de playlists prévues ce jour-là. */
  template: string[][];
  /** Ajustements pour une date précise (YYYY-MM-DD) : remplace le gabarit ce jour-là ; [] = repos. */
  overrides: Record<string, string[]>;
  /** Jours d'entraînement (0 = lundi … 6 = dimanche) répétés chaque semaine. null = non choisis. */
  defaultDays: number[] | null;
  /** Jours choisis pour UNE semaine précise (clé = lundi de la semaine) : remplacent le défaut. [] = semaine de repos. */
  weekDays: Record<string, number[]>;
  /** Objectif de courses par semaine (1 à 7). null = pas d'objectif. */
  weeklyRuns: number | null;
  /** Course à préparer. Absent = pas d'objectif. */
  raceGoal?: RaceGoal;
  /** Lundis des semaines légères (moitié moins de séries), triés. */
  lightWeeks?: string[];
}

/** « 10 km en 50 min le 15 mars ». */
export interface RaceGoal {
  km: number;
  seconds: number;
  date: string | null;
}

/** Entraînement de référence d'un exo du créneau : ce qu'on vise ou ce qu'on a déjà fait. Jamais une séance. */
export interface SlotReference {
  /** Exo du créneau concerné (le principal ou une alternative « OU »). */
  exerciseId: string;
  /** Nom de la méthode (ex. "Cbum method"), sinon null. */
  label: string | null;
  sets: SetEntry[];
}

export interface PlaylistSlot {
  id: string;
  /** [0] = exo principal, puis les alternatives ("OU") : elles ne font jamais partie de la séance. */
  exerciseIds: string[];
  supersetWithPrevious: boolean;
  /** Séries de référence, au plus une par exo du créneau. Absent = jamais renseigné. */
  references?: SlotReference[];
}

/** Couleur qui distingue une séance d'un coup d'œil. */
export type PlaylistColor = 'violet' | 'blue' | 'turquoise' | 'green' | 'yellow' | 'orange' | 'pink';

export interface Playlist {
  id: string;
  name: string;
  slots: PlaylistSlot[];
  /** Tags de muscles affichés pour la playlist. null = déduits automatiquement des exos. */
  muscles: Muscle[] | null;
  /** Absente = pas de couleur. */
  color?: PlaylistColor;
  createdAt: string;
  updatedAt: string;
}

export interface SessionExercise {
  exerciseId: string;
  setup: string | null;
  sets: SetEntry[];
  notes: string[];
  supersetWithPrevious: boolean;
  alternativeOfPrevious: boolean;
  /** Créneau de la playlist d'où vient l'exo (null = ajouté pendant la séance ou importé). */
  slotId: string | null;
  /** Autres choix du même créneau (« OU »), échangeables tant qu'aucune série n'est faite. */
  options: string[];
  /** Note à revoir à la prochaine séance, affichée sous cet exo. */
  nextTime: string | null;
}

/** Une séance telle que les autres la voient. */
export interface SharedSession {
  title: string;
  date: string | null;
  minutes: number | null;
  sets: number;
  volume: number;
  /** Prénoms des autres. */
  with: string[];
  /** Meilleure série de chaque exo. */
  lifts: { name: string; reps: number | null; weight: number | null }[];
}

/** Quelqu'un avec qui la séance a été faite. */
export interface Partner {
  name: string;
  /** Son identifiant si c'est un ami enregistré. */
  friendId?: string;
  /** Poids total qu'il a soulevé, en kilos ; null si on ne le sait pas. */
  volume: number | null;
  /** Sa séance ce jour-là, reçue du serveur d'amis. */
  workout?: SharedSession;
}

export interface Session {
  id: string;
  title: string;
  /** YYYY-MM-DD ; null = historique sans date (importé). */
  date: string | null;
  playlistId: string | null;
  source: 'app' | 'import';
  /** Ordre d'import (pour trier l'historique sans date). */
  importIndex: number | null;
  exercises: SessionExercise[];
  /** Notes libres de la séance. */
  notes: string[];
  /** Note à revoir au début de la prochaine séance de cette playlist. */
  nextTime: string | null;
  /** Horodatages ISO (null pour l'historique importé). endedAt null = séance en cours. */
  startedAt: string | null;
  endedAt: string | null;
  /** Corrigée après coup : à sauvegarder de nouveau. */
  editedAt?: string;
  /** Chrono en cours, retiré à la fin de la séance. */
  timer?: Timer;
  /** Séance en cours : index de l'exo affiché, pour reprendre au même endroit. Retiré à la fin. */
  position?: number;
  /** Faite à plusieurs : les autres. Absent = seul. */
  partners?: Partner[];
  /** Amis retirés de cette séance à la main : ils n'y reviennent pas tout seuls. */
  without?: string[];
  /** Salle où elle a été faite ; absente = la première (gyms.ts). */
  gym?: string;
}

export type MealTag = 'protein' | 'veg' | 'carbs' | 'drink';

export type ProteinSource = 'meat' | 'fish' | 'eggs' | 'dairy' | 'plant';
export type Cooking = 'grilled' | 'fried' | 'baked' | 'steamed' | 'stewed' | 'raw';
export type MealSize = 'light' | 'normal' | 'big';
export type MealOrigin = 'home' | 'processed';

export interface Food {
  name: string;
  /** Fruit ou légume (compte dans la variété de la semaine). */
  produce: boolean;
}

/** Ce qu'il y a dans l'assiette, proposé par l'analyse de la photo ou saisi à la main. */
export interface MealDetail {
  foods: Food[];
  sources: ProteinSource[];
  cooking: Cooking[];
  size: MealSize | null;
  origin: MealOrigin | null;
}

/** Produit acheté, retrouvé par son code-barres. */
export interface Product {
  barcode: string;
  name: string;
  brand: string | null;
  nutriScore: 'a' | 'b' | 'c' | 'd' | 'e' | null;
  /** Niveau de transformation NOVA, de 1 (brut) à 4 (ultra-transformé). */
  nova: 1 | 2 | 3 | 4 | null;
  ingredients: string | null;
}

/** Valeurs nutritionnelles pour 100 g (ou 100 ml) ; les nutriments en grammes. */
export interface Per100 {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

/** Une quantité d'un aliment dans un repas. Elle garde ses valeurs : changer l'aliment ne réécrit pas le passé. */
export interface Portion {
  /** Aliment de la table, produit scanné (p-code) ou aliment créé (f-…) ; null = deviné sur une photo. */
  ref: string | null;
  name: string;
  grams: number;
  /** null = valeurs inconnues. */
  per100: Per100 | null;
  kind?: 'veg' | 'drink';
  /** Ultra-transformé. */
  processed?: boolean;
}

/** Un aliment à moi : produit scanné, aliment créé, ou aliment de la table mis en favori. */
export interface MyFood {
  id: string;
  name: string;
  per100: Per100 | null;
  /** Portion habituelle, en grammes. */
  grams: number;
  favorite: boolean;
  kind?: 'veg' | 'drink';
  product: Product | null;
  /** Photo du produit dans la table `media`. */
  imageId: string | null;
}

/** Compléments pris dans la journée. */
export interface Intake {
  /** intake-AAAA-MM-JJ : un seul par jour. */
  id: string;
  date: string;
  creatine: boolean;
  whey: boolean;
  /** Ce que contenait le shaker ; absent = coché sans calories. */
  shake?: Portion;
}

/** Un repas : une photo, des cases cochées, des aliments pesés. Rien n'est obligatoire. */
export interface Meal {
  id: string;
  /** YYYY-MM-DD. */
  date: string;
  /** HH:MM, heure du téléphone. */
  time: string;
  tags: MealTag[];
  /** Un repas nommé devient un repas habituel. */
  name: string | null;
  /** Photo dans la table `media`. */
  imageId: string | null;
  detail: MealDetail | null;
  product: Product | null;
  /** Aliments avec leur quantité ; absent = repas noté sans calories. */
  portions?: Portion[];
}
