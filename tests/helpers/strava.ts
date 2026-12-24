/** Faux export Strava : mêmes colonnes et même ordre que le vrai, en français ou en anglais (aucune donnée réelle). */
export const HEAD_FR = "ID de l'activité,Date de l'activité,Nom de l'activité,Type d'activité,Description de l'activité,Temps écoulé,Distance,Fréquence cardiaque max.,Effort relatif,Déplacement-transport,Note privée sur les activités,Matériel utilisé pour l'activité,Nom du fichier,Poids de l'athlète,Poids du vélo,Temps écoulé,Durée de déplacement,Distance,Vitesse max.,Vitesse moyenne,Dénivelé positif,Dénivelé négatif,Altitude min.,Altitude max.,Pente max.,Pente moyenne,Pente positive moyenne,Pente négative moyenne,Cadence max.,Cadence moyenne,Fréquence cardiaque max.,Fréquence cardiaque moyenne,Puissance max.,Puissance moyenne,Calories,Température max.";
export const HEAD_EN = 'Activity ID,Activity Date,Activity Name,Activity Type,Activity Description,Elapsed Time,Distance,Max Heart Rate,Relative Effort,Commute,Activity Private Note,Activity Gear,Filename,Athlete Weight,Bike Weight,Elapsed Time,Moving Time,Distance,Max Speed,Average Speed,Elevation Gain,Elevation Loss,Elevation Low,Elevation High,Max Grade,Average Grade,Average Positive Grade,Average Negative Grade,Max Cadence,Average Cadence,Max Heart Rate,Average Heart Rate,Max Watts,Average Watts,Calories,Max Temperature';

export interface Activity { id: string; date: string; name?: string; type: string; km?: string; metres?: number; moving?: number; elapsed?: number; up?: number; cadence?: number; maxHr?: number; avgHr?: number; calories?: number; file?: string; gear?: string }
export function stravaCsv(head: string, list: Activity[]): string {
  const cell = (x: unknown): string => (x === undefined ? '' : /[",\n]/.test(String(x)) ? `"${String(x).replace(/"/g, '""')}"` : String(x));
  return [head, ...list.map((a) => {
    const row: unknown[] = Array.from({ length: 36 });
    Object.assign(row, { 0: a.id, 1: a.date, 2: a.name, 3: a.type, 5: a.elapsed, 6: a.km, 7: a.maxHr, 11: a.gear, 12: a.file, 15: a.elapsed, 16: a.moving, 17: a.metres, 20: a.up, 29: a.cadence, 30: a.maxHr, 31: a.avgHr, 34: a.calories });
    return Array.from(row, cell).join(',');
  })].join('\n');
}

/** Course vers le nord : un point toutes les `every` secondes, une vitesse (m/s) par tronçon d'une minute. */
export function gpx(speeds: number[], o: { start?: string; type?: string; name?: string; every?: number; hr?: number; climb?: number } = {}): string {
  const t0 = Date.parse(o.start ?? '2026-12-06T09:00:00Z');
  const every = o.every ?? 5;
  let lat = 45;
  const pts: string[] = [];
  const n = (speeds.length * 60) / every;
  for (let i = 0; i <= n; i++) {
    if (i > 0) lat += ((speeds[Math.floor(((i - 1) * every) / 60)]! * every) / 6371008.8) * (180 / Math.PI);
    pts.push(`<trkpt lat="${lat.toFixed(9)}" lon="5.0000000"><ele>${(200 + (o.climb ?? 0) * (i / n)).toFixed(1)}</ele><time>${new Date(t0 + i * every * 1000).toISOString()}</time><extensions><gpxtpx:TrackPointExtension>${o.hr ? `<gpxtpx:hr>${o.hr}</gpxtpx:hr>` : ''}<gpxtpx:cad>84</gpxtpx:cad></gpxtpx:TrackPointExtension></extensions></trkpt>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx creator="StravaGPX Android" version="1.1"><metadata><time>${new Date(t0).toISOString()}</time></metadata><trk><name>${o.name ?? 'Course du matin'}</name><type>${o.type ?? 'running'}</type><trkseg>${pts.join('\n')}</trkseg></trk></gpx>`;
}
