/**
 * Bibliothèque d'exercices intégrée (inspirée de Hevy / Strong / Jefit),
 * avec les noms et alias que l'utilisateur emploie dans son carnet.
 * Noms anglais usuels ; les anciens noms et ceux du carnet restent en alias (recherche et import).
 * Identifiants déterministes : `lib-<slug du nom>` (de l'ancien nom pour un exo renommé, voir RENAMED).
 */
import { type Equipment, type Exercise, type Muscle } from './types';
import { defaultSteps } from './weights';
import { nameKey, slug } from './names';
import { INFO_BY_NAME } from './library-info.data';

type Row = [name: string, muscle: Muscle, equipment: Equipment, ...aliases: string[]];

const ROWS: Row[] = [
  // ---- Pectoraux ----
  ['Bench press', 'chest', 'barbell', 'Développé couché'],
  ['Incline bench press', 'chest', 'barbell', 'Inclined bench press', 'Développé incliné'],
  ['Decline bench press', 'chest', 'barbell', 'Declined bench press'],
  ['Smith machine bench press', 'chest', 'smith', 'Bench Press Smith', 'Développé couché Smith'],
  ['Incline dumbbell press', 'chest', 'dumbbell', 'Inclined dumbbell press', 'Inclined dumbells', 'Inclined haltères', 'Développé incliné haltères'],
  ['Dumbbell bench press', 'chest', 'dumbbell', 'Développé couché haltères'],
  ['Decline dumbbell press', 'chest', 'dumbbell', 'Declined bench haltères', 'Declined dumbbell press'],
  ['Chest press machine', 'chest', 'machine', 'Développé machine'],
  ['Incline chest press machine', 'chest', 'machine', 'Incline machine press'],
  ['Butterfly', 'chest', 'machine', 'Pec deck'],
  ['Cable fly', 'chest', 'cable', 'Écartés poulie', 'Pec fly poulie'],
  ['Bench cable fly', 'chest', 'cable', 'Pec fly banc poulie'],
  ['Single arm cable fly', 'chest', 'cable', 'Unilateral cable fly', 'Unilatéral poulie'],
  ['Cable crossover', 'chest', 'cable', 'Vis-à-vis'],
  ['Seated dip machine', 'chest', 'machine', 'Seated dip', 'Dip machine'],
  ['Dips', 'chest', 'bodyweight', 'Dips pdc'],
  ['Push-up', 'chest', 'bodyweight', 'Pompes'],
  ['Dumbbell fly', 'chest', 'dumbbell', 'Écarté couché haltères', 'Écartés haltères'],
  ['Incline dumbbell fly', 'chest', 'dumbbell', 'Écarté incliné haltères'],
  ['Low to high cable fly', 'chest', 'cable', 'Écarté poulie basse', 'Low cable fly'],
  ['Decline chest press machine', 'chest', 'machine', 'Développé décliné machine'],
  ['Smith machine incline bench press', 'chest', 'smith', 'Développé incliné Smith', 'Incline Smith press'],
  ['Dumbbell pullover', 'chest', 'dumbbell', 'Pull-over haltère'],
  ['Incline push-up', 'chest', 'bodyweight', 'Pompes inclinées', 'Pompes mains surélevées'],
  ['Decline push-up', 'chest', 'bodyweight', 'Pompes déclinées', 'Pompes pieds surélevés'],
  ['Wide grip bench press', 'chest', 'barbell', 'Développé couché prise large'],
  ['Reverse grip bench press', 'chest', 'barbell', 'Développé couché prise inversée', 'Développé couché supination'],
  ['Neutral grip dumbbell press', 'chest', 'dumbbell', 'Développé couché haltères prise neutre', 'Développé haltères prise marteau'],
  ['Decline dumbbell fly', 'chest', 'dumbbell', 'Écarté décliné haltères'],
  ['Cable chest press', 'chest', 'cable', 'Développé poulie', 'Développé pectoraux poulie'],
  ['Incline cable press', 'chest', 'cable', 'Développé incliné poulie'],
  ['Lying chest press machine', 'chest', 'machine', 'Développé couché machine', 'Développé couché convergent'],

  // ---- Dos ----
  ['Lat pulldown', 'lats', 'cable', 'Vertical pulldown', 'Tirage vertical'],
  ['Wide grip lat pulldown', 'lats', 'cable', 'Pulldown prise large'],
  ['Neutral grip lat pulldown', 'lats', 'cable', 'Close grip lat pulldown'],
  ['Pull-up', 'lats', 'bodyweight', 'Tractions'],
  ['Straight arm pulldown', 'lats', 'cable', 'Pull-over poulie'],
  ['Seated row', 'upper_back', 'cable', 'Seated cable row', 'Tirage horizontal'],
  ['Reverse grip seated row', 'upper_back', 'cable', 'Underhand seated row'],
  ['Wide grip seated row', 'upper_back', 'cable'],
  ['Bent over barbell row', 'upper_back', 'barbell', 'Barbell bend row', 'Rowing barre'],
  ['Dumbbell row', 'upper_back', 'dumbbell', 'Rowing haltère'],
  ['T-bar row', 'upper_back', 'barbell'],
  ['Machine row', 'upper_back', 'machine'],
  ['Iso lateral low row', 'upper_back', 'machine', 'Low row machine'],
  ['Single arm high row', 'upper_back', 'cable', 'Single arm cable high row'],
  ['Single arm cable row', 'upper_back', 'cable', 'Unilateral low row', 'Low rowing unilateral'],
  ['Chest supported row', 'upper_back', 'machine'],
  ['Lower back extension', 'lower_back', 'machine', 'Lombaires', 'Back extension'],
  ['Deadlift', 'lower_back', 'barbell', 'Soulevé de terre'],
  ['Chin-up', 'lats', 'bodyweight', 'Tractions supination', 'Tractions prise inversée'],
  ['Neutral grip pull-up', 'lats', 'bodyweight', 'Tractions prise neutre', 'Tractions prise marteau'],
  ['Assisted pull-up machine', 'lats', 'machine', 'Tractions assistées', 'Traction machine', 'Assisted pull-up'],
  ['Single arm lat pulldown', 'lats', 'cable', 'Tirage vertical un bras', 'Tirage vertical unilatéral'],
  ['Lat pullover machine', 'lats', 'machine', 'Pull-over machine'],
  ['High row machine', 'lats', 'machine', 'Tirage haut machine', 'High row Hammer Strength'],
  ['Pendlay row', 'upper_back', 'barbell', 'Rowing Pendlay'],
  ['Seal row', 'upper_back', 'barbell', 'Rowing allongé sur banc', 'Lying barbell row'],
  ['Landmine row', 'upper_back', 'plate', 'Rowing landmine', 'T-bar landmine'],
  ['Chest supported dumbbell row', 'upper_back', 'dumbbell', 'Rowing haltères banc incliné', 'Incline dumbbell row'],
  ['Smith machine row', 'upper_back', 'smith', 'Rowing Smith'],
  ['Inverted row', 'upper_back', 'bodyweight', 'Tractions australiennes', 'Rowing inversé'],
  ['Hyperextension', 'lower_back', 'bodyweight', 'Extension lombaire banc à 45°', '45 degree back extension', 'Banc à lombaires'],
  ['Rack pull', 'lower_back', 'barbell', 'Soulevé de terre partiel'],
  ['Yates row', 'lats', 'barbell', 'Rowing Yates'],
  ['Meadows row', 'upper_back', 'plate', 'Rowing Meadows'],
  ['Barbell pullover', 'lats', 'barbell', 'Pull-over barre'],
  ['Rope pullover', 'lats', 'cable', 'Pull-over corde', 'Pull-over poulie corde'],
  ['Wide grip pull-up', 'lats', 'bodyweight', 'Tractions prise large'],
  ['Muscle-up', 'lats', 'bodyweight', 'Traction dips'],
  ['Lat pulldown machine', 'lats', 'machine', 'Tirage vertical machine'],
  ['Single arm high row machine', 'lats', 'machine', 'Tirage haut machine un bras'],
  ['Single arm row machine', 'upper_back', 'machine', 'Rowing machine un bras'],
  ['Deficit deadlift', 'glutes', 'barbell', 'Soulevé de terre déficit', 'Soulevé de terre surélevé'],
  ['Superman', 'lower_back', 'bodyweight', 'Extension lombaire au sol'],

  // ---- Épaules ----
  ['Dumbbell shoulder press', 'front_delts', 'dumbbell', 'Military press dumbbells', 'Military press dumbells', 'Développé militaire haltères', 'Développer militaire poids'],
  ['Shoulder press machine', 'front_delts', 'machine', 'Military press machine'],
  ['Overhead press', 'front_delts', 'barbell', 'Shoulder press barre', 'Développé militaire'],
  ['Arnold press', 'front_delts', 'dumbbell'],
  ['Front raise', 'front_delts', 'dumbbell', 'Élévations frontales'],
  ['Lateral raise', 'side_delts', 'dumbbell', 'Élévations latérales', 'Lateral raises'],
  ['Lateral raise machine', 'side_delts', 'machine'],
  ['Cable lateral raise', 'side_delts', 'cable', 'Lateral raise poulie', 'Cable lateral raises'],
  ['Seated lateral raise', 'side_delts', 'dumbbell', 'Lateral raise banc', 'Seated lateral raises'],
  ['Rear delt machine', 'rear_delts', 'machine', 'Reverse pec deck'],
  ['Cable rear delt fly', 'rear_delts', 'cable', 'Rear delt poulie', 'Poulie rear', 'Rear delt cables'],
  ['Face pull', 'rear_delts', 'cable', 'Face pull corde'],
  ['Bent-over reverse fly', 'rear_delts', 'dumbbell', 'Oiseau'],
  ['Dumbbell push press', 'front_delts', 'dumbbell', 'Push press haltères'],
  ['Standing dumbbell shoulder press', 'front_delts', 'dumbbell', 'Développé militaire haltères debout'],
  ['Smith machine shoulder press', 'front_delts', 'smith', 'Développé militaire Smith', 'Smith overhead press'],
  ['Landmine press', 'front_delts', 'plate', 'Développé landmine'],
  ['Cable front raise', 'front_delts', 'cable', 'Élévations frontales poulie'],
  ['Plate front raise', 'front_delts', 'plate', 'Élévations frontales disque'],
  ['Upright row', 'side_delts', 'barbell', 'Rowing menton', 'Tirage menton'],
  ['Cable upright row', 'side_delts', 'cable', 'Rowing menton poulie', 'Tirage menton poulie'],
  ['Leaning cable lateral raise', 'side_delts', 'cable', 'Élévation latérale penchée poulie'],
  ['Seated rear delt fly', 'rear_delts', 'dumbbell', 'Oiseau assis'],
  ['Trap bar shrug', 'traps', 'barbell', 'Shrug trap bar', 'Shrug barre hexagonale'],
  ['Z press', 'front_delts', 'barbell', 'Développé militaire assis au sol'],
  ['Seated barbell shoulder press', 'front_delts', 'barbell', 'Développé militaire assis barre'],
  ['Behind the neck press', 'front_delts', 'barbell', 'Développé nuque'],
  ['Bradford press', 'front_delts', 'barbell', 'Développé Bradford'],
  ['Single arm dumbbell shoulder press', 'front_delts', 'dumbbell', 'Développé militaire haltère un bras'],
  ['Plate loaded shoulder press', 'front_delts', 'machine', 'Développé militaire machine à disques'],
  ['Cuban press', 'front_delts', 'barbell', 'Développé cubain'],
  ['Leaning dumbbell lateral raise', 'side_delts', 'dumbbell', 'Élévation latérale penchée haltère'],
  ['Incline lateral raise', 'side_delts', 'dumbbell', 'Élévation latérale banc incliné'],
  ['EZ bar upright row', 'side_delts', 'ez_bar', 'Rowing menton barre EZ', 'Tirage menton barre EZ'],
  ['Rear delt row', 'rear_delts', 'barbell', 'Rowing arrière d’épaule'],
  ['Cable rear delt row', 'rear_delts', 'cable', 'Rowing arrière d’épaule poulie'],
  ['Kneeling face pull', 'rear_delts', 'cable', 'Face pull à genoux', 'Tirage visage à genoux'],

  // ---- Trapèzes ----
  ['Barbell shrug', 'traps', 'barbell', 'Shrug barre'],
  ['Dumbbell shrug', 'traps', 'dumbbell', 'Shrug haltères'],
  ['Incline dumbbell shrug', 'traps', 'dumbbell', 'Incline bench dumbbell shrug', 'Banc incliné poids'],
  ['Smith machine shrug', 'traps', 'smith', 'Smith shrug'],
  ['Cable shrug', 'traps', 'cable'],
  ['Seated dumbbell shrug', 'traps', 'dumbbell', 'Shrug haltères assis'],
  ['Behind the back shrug', 'traps', 'barbell', 'Shrug barre derrière le dos'],

  // ---- Biceps ----
  ['Barbell curl', 'biceps', 'barbell', 'Curl barre'],
  ['EZ bar curl', 'biceps', 'ez_bar', 'EZ curl', 'Curl barre EZ'],
  ['Dumbbell curl', 'biceps', 'dumbbell', 'Biceps curl'],
  ['Incline dumbbell curl', 'biceps', 'dumbbell', 'Curl incliné'],
  ['Hammer curl', 'biceps', 'dumbbell', 'Curl marteau'],
  ['Spider curl', 'biceps', 'cable', 'Spyder curl'],
  ['Preacher curl', 'biceps', 'ez_bar', 'Curl pupitre'],
  ['Cable curl', 'biceps', 'cable', 'Curl poulie'],
  ['Close grip cable curl', 'biceps', 'cable', 'Close grip bar cable curl', 'Curl barre poulie close grip'],
  ['Bayesian curl', 'biceps', 'cable', 'Behind-the-back cable curl', 'Curl assis en arrière'],
  ['Concentration curl', 'biceps', 'dumbbell'],
  ['Zottman curl', 'biceps', 'dumbbell'],
  ['Machine preacher curl', 'biceps', 'machine', 'Curl pupitre machine', 'Machine biceps curl', 'Curl machine'],
  ['Dumbbell preacher curl', 'biceps', 'dumbbell', 'Curl pupitre haltère'],
  ['Seated dumbbell curl', 'biceps', 'dumbbell', 'Curl haltères assis'],
  ['Rope hammer curl', 'biceps', 'cable', 'Curl marteau corde', 'Curl corde poulie'],
  ['Drag curl', 'biceps', 'barbell', 'Curl drag'],
  ['Cross body hammer curl', 'biceps', 'dumbbell', 'Curl marteau croisé'],
  ['Incline hammer curl', 'biceps', 'dumbbell', 'Curl marteau incliné'],
  ['Hammer preacher curl', 'biceps', 'dumbbell', 'Curl marteau pupitre'],

  // ---- Triceps ----
  ['Rope pushdown', 'triceps', 'cable', 'Poulie corde haute'],
  ['V-bar pushdown', 'triceps', 'cable', 'Poulie haute V'],
  ['Straight bar pushdown', 'triceps', 'cable', 'Poulie barre haute', 'Bar triceps pushdown'],
  ['Cable overhead triceps extension', 'triceps', 'cable', 'Poulie basse corde'],
  ['Single arm cable pushdown', 'triceps', 'cable', 'Poulie unilatérale', 'Cable Unilateral pushdown'],
  ['Skull crusher', 'triceps', 'ez_bar', 'Barre au front', 'Barre EZ vide au front'],
  ['Close grip bench press', 'triceps', 'barbell', 'Bench prise serrée'],
  ['Triceps kickback', 'triceps', 'dumbbell'],
  ['Cable triceps kickback', 'triceps', 'cable', 'Kickback triceps poulie'],
  ['Dumbbell skull crusher', 'triceps', 'dumbbell', 'Barre au front haltères', 'Extension triceps allongé haltères'],
  ['Reverse grip pushdown', 'triceps', 'cable', 'Extension triceps prise inversée', 'Pushdown supination'],
  ['Dumbbell overhead triceps extension', 'triceps', 'dumbbell', 'Extension triceps nuque', 'Extension nuque haltère'],
  ['Triceps extension machine', 'triceps', 'machine', 'Extension triceps machine', 'Machine triceps'],
  ['Bench dips', 'triceps', 'bodyweight', 'Dips banc', 'Dips entre deux bancs'],
  ['Diamond push-up', 'triceps', 'bodyweight', 'Pompes diamant', 'Pompes serrées'],
  ['JM press', 'triceps', 'barbell', 'Développé JM'],
  ['Tate press', 'triceps', 'dumbbell', 'Développé Tate'],
  ['Floor press', 'triceps', 'barbell', 'Développé au sol'],
  ['Single arm overhead cable extension', 'triceps', 'cable', 'Extension triceps nuque poulie un bras'],

  // ---- Avant-bras ----
  ['Reverse curl', 'forearms', 'ez_bar', 'Reverse curl barre'],
  ['Reverse cable curl', 'forearms', 'cable', 'Reverse curl poulie', 'Reverse poulie'],
  ['Wrist curl', 'forearms', 'barbell', 'Curl poignets'],
  ['Reverse wrist curl', 'forearms', 'dumbbell', 'Extension poignets haltères'],
  ['Wrist roller', 'forearms', 'other', 'Rouleau poignets'],
  ['Dead hang', 'forearms', 'bodyweight', 'Suspension à la barre'],
  ['Farmer walk', 'forearms', 'dumbbell', 'Marche du fermier', 'Farmer carry'],
  ['Dumbbell wrist curl', 'forearms', 'dumbbell', 'Curl poignets haltères'],
  ['Plate pinch', 'forearms', 'plate', 'Pince disques'],

  // ---- Jambes ----
  ['Squat', 'quads', 'barbell', 'Back squat'],
  ['Smith machine squat', 'quads', 'smith', 'Smith squat', 'Squat Smith'],
  ['Leg press', 'quads', 'machine', 'Presse à cuisses'],
  ['Hack squat', 'quads', 'machine'],
  ['Sissy squat', 'quads', 'machine', 'Hack squat sissy way'],
  ['Leg extension', 'quads', 'machine'],
  ['Bulgarian split squat', 'quads', 'dumbbell', 'Bulgarian split'],
  ['Smith machine Bulgarian split squat', 'quads', 'smith', 'Bulgarian split squat Smith', 'Bulgarian split smith', 'Bulgarian Smith'],
  ['Walking lunge', 'quads', 'dumbbell', 'Fentes'],
  ['Step-up', 'quads', 'dumbbell'],
  ['Seated leg curl', 'hamstrings', 'machine'],
  ['Lying leg curl', 'hamstrings', 'machine', 'Prone leg curl'],
  ['Smith machine Romanian deadlift', 'hamstrings', 'smith', 'Smith hamstring curl', 'Smith hamstrings', 'Ischios Smith'],
  ['Romanian deadlift', 'hamstrings', 'barbell', 'Barbell hamstring curl', 'Ischios barre', 'Soulevé de terre roumain'],
  ['Hip thrust', 'glutes', 'machine'],
  ['Barbell hip thrust', 'glutes', 'barbell'],
  ['Cable glute kickback', 'glutes', 'cable'],
  ['Hip adduction', 'adductors', 'machine', 'Hip addiction'],
  ['Hip abduction', 'abductors', 'machine'],
  ['Standing calf raise', 'calves', 'machine', 'Mollets'],
  ['Seated calf raise', 'calves', 'machine'],
  ['Smith machine calf raise', 'calves', 'smith', 'Smith calf raise', 'Mollets Smith', 'Mollet Smith'],
  ['Leg press calf raise', 'calves', 'machine', 'Mollets leg press'],
  ['Goblet squat', 'quads', 'dumbbell', 'Squat gobelet'],
  ['Front squat', 'quads', 'barbell', 'Squat avant', 'Squat barre devant'],
  ['Bodyweight squat', 'quads', 'bodyweight', 'Squat sans poids', 'Air squat'],
  ['Pendulum squat', 'quads', 'machine', 'Squat pendulaire', 'V-squat'],
  ['Belt squat', 'quads', 'machine', 'Squat ceinture'],
  ['Single leg press', 'quads', 'machine', 'Presse à une jambe', 'Presse unilatérale'],
  ['Horizontal leg press', 'quads', 'machine', 'Presse horizontale', 'Seated leg press'],
  ['Single leg extension', 'quads', 'machine', 'Leg extension une jambe', 'Leg extension unilatéral'],
  ['Reverse lunge', 'quads', 'dumbbell', 'Fentes arrière'],
  ['Trap bar deadlift', 'quads', 'barbell', 'Soulevé de terre trap bar', 'Soulevé de terre barre hexagonale'],
  ['Box jump', 'quads', 'bodyweight', 'Saut sur caisse'],
  ['Burpee', 'quads', 'bodyweight', 'Burpees'],
  ['Single leg curl', 'hamstrings', 'machine', 'Leg curl une jambe', 'Leg curl unilatéral'],
  ['Nordic curl', 'hamstrings', 'bodyweight', 'Curl nordique', 'Nordic hamstring curl'],
  ['Dumbbell stiff leg deadlift', 'hamstrings', 'dumbbell', 'Soulevé de terre jambes tendues haltères', 'Dumbbell Romanian deadlift', 'Soulevé de terre roumain haltères'],
  ['Single leg Romanian deadlift', 'hamstrings', 'dumbbell', 'Soulevé de terre une jambe'],
  ['Good morning', 'hamstrings', 'barbell', 'Flexion du buste barre'],
  ['Sumo deadlift', 'glutes', 'barbell', 'Soulevé de terre sumo'],
  ['Kettlebell swing', 'glutes', 'other', 'Swing kettlebell', 'Balancé kettlebell'],
  ['Barbell glute bridge', 'glutes', 'barbell', 'Pont fessier barre'],
  ['Single leg hip thrust', 'glutes', 'bodyweight', 'Hip thrust une jambe'],
  ['Cable pull through', 'glutes', 'cable', 'Tirage poulie entre les jambes'],
  ['Glute kickback machine', 'glutes', 'machine', 'Kickback fessier machine', 'Machine fessiers'],
  ['Cable hip abduction', 'abductors', 'cable', 'Abduction hanche poulie'],
  ['Lateral lunge', 'adductors', 'dumbbell', 'Fentes latérales', 'Side lunge'],
  ['Copenhagen plank', 'adductors', 'bodyweight', 'Gainage Copenhague'],
  ['Single leg calf raise', 'calves', 'dumbbell', 'Mollets une jambe'],
  ['Tibialis raise', 'calves', 'bodyweight', 'Relevé de pointes', 'Tibia raise'],
  ['Zercher squat', 'quads', 'barbell', 'Squat Zercher'],
  ['Box squat', 'glutes', 'barbell', 'Squat sur caisse'],
  ['Smith machine front squat', 'quads', 'smith', 'Squat avant Smith'],
  ['Barbell Bulgarian split squat', 'quads', 'barbell', 'Squat bulgare barre', 'Bulgarian split squat barre'],
  ['Barbell reverse lunge', 'quads', 'barbell', 'Fentes arrière barre'],
  ['Barbell walking lunge', 'quads', 'barbell', 'Fentes marchées barre'],
  ['Pistol squat', 'quads', 'bodyweight', 'Squat une jambe', 'Pistol'],
  ['Reverse hack squat', 'glutes', 'machine', 'Hack squat inversé'],
  ['Cable leg curl', 'hamstrings', 'cable', 'Leg curl poulie'],
  ['Stiff leg deadlift', 'hamstrings', 'barbell', 'Soulevé de terre jambes tendues'],
  ['Dumbbell sumo squat', 'adductors', 'dumbbell', 'Squat sumo haltère'],
  ['Curtsy lunge', 'glutes', 'dumbbell', 'Fentes croisées', 'Fentes révérence'],
  ['Reverse hyperextension', 'glutes', 'machine', 'Extension de hanche inversée', 'Reverse hyper'],

  // ---- Abdos ----
  ['Crunch', 'abs', 'bodyweight'],
  ['Cable crunch', 'abs', 'cable'],
  ['Hanging leg raise', 'abs', 'bodyweight', 'Relevé de jambes'],
  ['Plank', 'abs', 'bodyweight', 'Gainage'],
  ['Sit-up', 'abs', 'bodyweight', 'Relevé de buste'],
  ['V-up', 'abs', 'bodyweight', 'Crunch en V', 'Jackknife'],
  ['Decline crunch', 'abs', 'bodyweight', 'Crunch décliné'],
  ['Toes to bar', 'abs', 'bodyweight', 'Pieds à la barre'],
  ['Dumbbell side bend', 'abs', 'dumbbell', 'Flexion latérale haltère'],
  ['Cable side bend', 'abs', 'cable', 'Flexion latérale poulie'],

  // ---- Cardio ----
  ['Stationary bike', 'quads', 'other', 'Vélo d’appartement', 'Vélo salle'],
  ['Rowing machine', 'upper_back', 'other', 'Rameur', 'Rower'],
  ['Elliptical', 'quads', 'other', 'Vélo elliptique', 'Elliptique'],
  ['Stair climber', 'glutes', 'other', 'Simulateur d’escalier', 'Stairmaster'],
  ['Jump rope', 'calves', 'bodyweight', 'Corde à sauter'],
  ['Hanging knee raise', 'abs', 'bodyweight', 'Relevé de genoux suspendu', 'Relevé de genoux barre'],
  ['Captain chair knee raise', 'abs', 'bodyweight', 'Chaise romaine', 'Relevé de genoux chaise romaine'],
  ['Lying leg raise', 'abs', 'bodyweight', 'Relevé de jambes allongé'],
  ['Reverse crunch', 'abs', 'bodyweight', 'Crunch inversé', 'Enroulement de bassin'],
  ['Bicycle crunch', 'abs', 'bodyweight', 'Crunch vélo'],
  ['Ab crunch machine', 'abs', 'machine', 'Machine abdos', 'Crunch machine'],
  ['Decline sit-up', 'abs', 'bodyweight', 'Sit-up décliné', 'Abdos banc décliné'],
  ['Russian twist', 'abs', 'dumbbell', 'Rotation russe'],
  ['Torso rotation machine', 'abs', 'machine', 'Rotation du buste machine', 'Machine obliques'],
  ['Pallof press', 'abs', 'cable', 'Anti-rotation poulie'],
  ['Cable wood chop', 'abs', 'cable', 'Bûcheron poulie', 'Wood chopper'],
  ['Side plank', 'abs', 'bodyweight', 'Gainage latéral', 'Planche latérale'],
  ['Dead bug', 'abs', 'bodyweight', 'Insecte mort'],
  ['Mountain climber', 'abs', 'bodyweight', 'Grimpeur', 'Montées de genoux au sol'],
  ['Assault bike', 'quads', 'other', 'Air bike', 'Vélo à air'],
  ['Ski erg', 'lats', 'other', 'SkiErg', 'Ski ergomètre'],
  ['Sled push', 'quads', 'other', 'Traîneau', 'Poussée de traîneau', 'Prowler'],
  ['Incline treadmill walk', 'glutes', 'other', 'Marche inclinée', 'Tapis incliné'],
];

/**
 * Exos renommés en anglais usuel de musculation : nom actuel → ancien nom.
 * L'identifiant reste celui de l'ancien nom, pour que l'historique, les objectifs et les
 * sauvegardes déjà enregistrés sur les appareils continuent de pointer vers le bon exo.
 */
export const RENAMED: Readonly<Record<string, string>> = {
  'Incline bench press': 'Inclined bench press',
  'Decline bench press': 'Declined bench press',
  'Smith machine bench press': 'Bench Press Smith',
  'Incline dumbbell press': 'Inclined dumbbell press',
  'Decline dumbbell press': 'Declined bench haltères',
  'Incline chest press machine': 'Incline machine press',
  'Single arm cable fly': 'Unilateral cable fly',
  'Seated dip machine': 'Seated dip',
  'Bent over barbell row': 'Barbell bend row',
  'Single arm cable row': 'Unilateral low row',
  'Dumbbell shoulder press': 'Military press dumbbells',
  'Overhead press': 'Shoulder press barre',
  'Cable lateral raise': 'Lateral raise poulie',
  'Seated lateral raise': 'Lateral raise banc',
  'Cable rear delt fly': 'Rear delt poulie',
  'Incline dumbbell shrug': 'Incline bench dumbbell shrug',
  'Smith machine shrug': 'Smith shrug',
  'Close grip cable curl': 'Close grip bar cable curl',
  'Bayesian curl': 'Behind-the-back cable curl',
  'Smith machine squat': 'Smith squat',
  'Smith machine Bulgarian split squat': 'Bulgarian split squat Smith',
  'Lying leg curl': 'Prone leg curl',
  'Smith machine Romanian deadlift': 'Smith hamstring curl',
  'Smith machine calf raise': 'Smith calf raise',
};

const idOf = (name: string): string => `lib-${slug(RENAMED[name] ?? name)}`;

export const LIBRARY: readonly Exercise[] = ROWS.map(([name, muscle, equipment, ...aliases]) => ({
  id: idOf(name),
  name,
  aliases,
  muscle,
  secondary: [...(INFO_BY_NAME[name]?.secondary ?? [])],
  equipment,
  bodyweight: equipment === 'bodyweight',
  weightSteps: defaultSteps(equipment),
  defaultSetup: null,
  libraryId: idOf(name),
  custom: false,
  goalKg: null,
  description: null,
  imageId: null,
}));

const INDEX: ReadonlyMap<string, Exercise> = (() => {
  const m = new Map<string, Exercise>();
  for (const e of LIBRARY) {
    m.set(nameKey(e.name), e);
    for (const a of e.aliases) m.set(nameKey(a), e);
  }
  return m;
})();

/** Retrouve un exo de la bibliothèque par nom ou alias (insensible à la casse/aux accents). */
export function findLibraryExercise(name: string): Exercise | undefined {
  return INDEX.get(nameKey(name));
}

/* ------------------------------------------------------------------ */
/* Devinettes pour les exos hors bibliothèque (modifiables par l'utilisateur) */
/* ------------------------------------------------------------------ */

const MUSCLE_RULES: [RegExp, Muscle][] = [
  [/adduction|addiction/, 'adductors'],
  [/abduction/, 'abductors'],
  [/hip thrust|glute|fessier/, 'glutes'],
  [/leg curl|ischio|hamstring|roumain|romanian/, 'hamstrings'],
  [/mollet|calf|calves/, 'calves'],
  [/leg extension|leg press|presse|hack|squat|fente|lunge|bulgarian|sissy|split/, 'quads'],
  [/lombaire|lower back|back extension/, 'lower_back'],
  [/abdo|crunch|gainage|plank|hanging/, 'abs'],
  [/rear delt|arriere d epaule|oiseau|face pull|reverse fly|poulie rear/, 'rear_delts'],
  [/lateral raise|elevation laterale/, 'side_delts'],
  [/military|shoulder press|developpe militaire|overhead press|arnold|shoulders? banc/, 'front_delts'],
  [/trap|shrug|haussement|banc incline poids/, 'traps'],
  [/nyan|forearm|avant bras|reverse curl|wrist|fat grip/, 'forearms'],
  [/triceps|pushdown|barre au front|skull|\bdip|prise serree|poulie (haute|basse corde)|version proche|preach/, 'triceps'],
  [/curl|biceps|marteau|spyder|spider|pupitre/, 'biceps'],
  [/pulldown|pull down|pull up|traction|vertical pull|tirage vertical|\blats?\b|dorsaux|poulie (barre corde|corde barre)/, 'lats'],
  [/bench|pec\b|butterfly|\bfly\b|chest|developpe couche|inclined|declined|pompes|push up/, 'chest'],
  [/\brow\b|rowing|tirage/, 'upper_back'],
];

const EQUIPMENT_RULES: [RegExp, Equipment][] = [
  [/smith/, 'smith'],
  [/\bpdc\b|poids du corps|bodyweight/, 'bodyweight'],
  [/poulie|cable/, 'cable'],
  [/\bez\b/, 'ez_bar'],
  [/haltere|dumbbell|dumbell|poids\b/, 'dumbbell'],
  [/barre|barbell|\bbar\b/, 'barbell'],
  [/plate/, 'plate'],
  [/machine|press\b|presse|extension|curl|butterfly|adduction|abduction|thrust/, 'machine'],
];

export function guessMuscle(name: string): Muscle | null {
  const k = nameKey(name);
  for (const [re, m] of MUSCLE_RULES) if (re.test(k)) return m;
  return null;
}

export function guessEquipment(name: string): Equipment | null {
  const k = nameKey(name);
  for (const [re, e] of EQUIPMENT_RULES) if (re.test(k)) return e;
  return null;
}
