package wf.woofyku.wegogym;

import androidx.annotation.Nullable;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.regex.Pattern;

/** Ce que le site a envoyé (src/domain/widget.ts), relu avec méfiance, et recalé sur le jour où on le regarde. */
final class State {
  static final class Workout {
    final LocalDate date;
    final String title;
    final int exercises;

    Workout(LocalDate date, String title, int exercises) {
      this.date = date;
      this.title = title;
      this.exercises = exercises;
    }
  }

  static final class Food {
    final int kcal;
    final int protein;
    /** 0 = pas d'objectif. */
    final int kcalGoal;
    final int proteinGoal;

    Food(int kcal, int protein, int kcalGoal, int proteinGoal) {
      this.kcal = kcal;
      this.protein = protein;
      this.kcalGoal = kcalGoal;
      this.proteinGoal = proteinGoal;
    }
  }

  static final class Week {
    /** Lundi à dimanche : 2 fait, 1 prévu, 0 rien. */
    final int[] days;
    final int done;
    final int goal;

    Week(int[] days, int done, int goal) {
      this.days = days;
      this.done = done;
      this.goal = goal;
    }
  }

  private static final Pattern HEX = Pattern.compile("#[0-9a-fA-F]{6}");
  static final State EMPTY = new State();

  final boolean known;
  final String lang;
  final LocalDate today;
  @Nullable final String active;
  final List<Workout> next;
  private final LocalDate weekStart;
  private final Week week;
  private final Food food;
  /** Les couleurs de l'appli à cet instant ; sinon celles de la nuit. */
  final int card;
  final int ink;
  final int soft;
  final int line;
  final int accent;
  final int done;
  final int on;

  private State() {
    known = false;
    lang = "";
    today = LocalDate.MIN;
    active = null;
    next = Collections.emptyList();
    weekStart = LocalDate.MIN;
    week = new Week(new int[7], 0, 0);
    food = new Food(0, 0, 0, 0);
    JSONObject none = new JSONObject();
    card = color(none, "card", 0xFF1C1C1C);
    ink = color(none, "ink", 0xFFFFFFFF);
    soft = color(none, "soft", 0xFFA0A0A0);
    line = color(none, "line", 0xFF2A2A2A);
    accent = color(none, "accent", 0xFFD9A184);
    done = color(none, "done", 0xFF8FA377);
    on = color(none, "on", 0xFF0A0A0A);
  }

  private State(JSONObject o) throws JSONException {
    known = true;
    lang = "fr".equals(o.getString("lang")) ? "fr" : "en";
    today = LocalDate.parse(o.getString("today"));
    active = o.isNull("active") ? null : line(o.getString("active"));
    List<Workout> list = new ArrayList<>();
    JSONArray n = o.getJSONArray("next");
    for (int i = 0; i < Math.min(n.length(), 60); i++) {
      JSONObject w = n.getJSONObject(i);
      list.add(new Workout(LocalDate.parse(w.getString("date")), line(w.getString("title")), count(w, "exercises")));
    }
    next = Collections.unmodifiableList(list);
    JSONObject w = o.getJSONObject("week");
    weekStart = LocalDate.parse(w.getString("start"));
    int[] days = new int[7];
    JSONArray d = w.getJSONArray("days");
    for (int i = 0; i < 7; i++) days[i] = Math.max(0, Math.min(2, d.optInt(i)));
    week = new Week(days, count(w, "done"), count(w, "goal"));
    JSONObject f = o.getJSONObject("food");
    food = new Food(count(f, "kcal"), count(f, "protein"), count(f, "kcalGoal"), count(f, "proteinGoal"));
    JSONObject c = o.optJSONObject("colors");
    if (c == null) c = new JSONObject();
    card = color(c, "card", EMPTY.card);
    ink = color(c, "ink", EMPTY.ink);
    soft = color(c, "soft", EMPTY.soft);
    line = color(c, "line", EMPTY.line);
    accent = color(c, "accent", EMPTY.accent);
    done = color(c, "done", EMPTY.done);
    on = color(c, "on", EMPTY.on);
  }

  /** null si ce n'est pas un état de l'appli, ou d'une version qu'on ne connaît pas. */
  @Nullable
  static State read(String text) {
    try {
      JSONObject o = new JSONObject(text);
      return o.getInt("v") == 1 ? new State(o) : null;
    } catch (JSONException | DateTimeParseException e) {
      return null;
    }
  }

  private static int count(JSONObject o, String key) {
    return Math.max(0, Math.min(99_999, o.optInt(key, 0)));
  }

  private static String line(String s) {
    String t = s.replaceAll("[\\p{Cntrl}\\u202A-\\u202E\\u2066-\\u2069]", " ").trim();
    return t.length() > 60 ? t.substring(0, 60) : t;
  }

  private static int color(JSONObject o, String key, int otherwise) {
    String s = o.optString(key);
    return HEX.matcher(s).matches() ? 0xFF000000 | Integer.parseInt(s.substring(1), 16) : otherwise;
  }

  /* L'appli n'a pas été ouverte depuis : le widget avance quand même d'un jour à l'autre. */

  @Nullable
  Workout nextFrom(LocalDate day) {
    for (Workout w : next) if (!w.date.isBefore(day)) return w;
    return null;
  }

  Food foodOn(LocalDate day) {
    return day.equals(today) ? food : new Food(0, 0, food.kcalGoal, food.proteinGoal);
  }

  Week weekOf(LocalDate day) {
    LocalDate start = day.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    if (start.equals(weekStart)) return week;
    int[] days = new int[7];
    for (Workout w : next) {
      long i = w.date.toEpochDay() - start.toEpochDay();
      if (i >= 0 && i < 7) days[(int) i] = 1;
    }
    return new Week(days, 0, week.goal);
  }
}
