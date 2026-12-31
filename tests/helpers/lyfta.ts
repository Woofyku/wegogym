/** Réponses au format de l'API Lyfta (faute de frappe « excercise_name » comprise). Données inventées. */
const set = (id: number, weight: string, reps: string, type = '0', more = {}) => ({ id, weight, reps, rir: '', duration: '', distance: '', set_type_id: type, is_completed: true, record_type: '', ...more });
const exercise = (id: number, name: string, sets: unknown[]) => ({ exercise_id: id, excercise_name: name, exercise_type: 'weight_reps', exercise_image: 'https://lyfta.app/x.png', exercise_rest_time: 120, sets });

export const PUSH = {
  id: 5001, title: 'Push day', body_weight: 80, workout_perform_date: '2025-07-15 06:42:09', total_volume: 1, totalLiftedWeight: 1, user: { username: 'x' },
  exercises: [
    // de la dernière à la première, comme l'API
    exercise(2, 'Barbell Bench Press', [set(13, '80', '6', '5'), set(12, '90.5', '5'), set(11, '40', '12', '1'), set(14, '100', '3', '0', { is_completed: false })]),
    exercise(9, 'Lever Zercher Thing', [set(21, '30', '8-10', '4')]),
  ],
};
export const PULL = {
  id: '5002', title: 'Pull day', workout_perform_date: '2025-07-17T17:05:00.000Z',
  exercises: [exercise(3, 'Pull Up', [set(31, '0', '9')]), exercise(4, 'Plank', [set(41, '', '', '0', { duration: '60' })])],
};
export const page = (workouts: unknown[], current = 1, total = 1) => ({ status: true, count: workouts.length, total_records: workouts.length * total, total_pages: total, current_page: current, limit: 50, workouts });
export const SUMMARY = page([{ id: '5001', title: 'Push day', description: null, workout_duration: '01:06:25', total_volume: '1', workout_perform_date: '2025-07-15 06:42:09' }]);
