package wf.woofyku.wegogym;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;

import java.text.NumberFormat;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.time.temporal.TemporalAdjusters;
import java.util.Locale;

/** Le dessin des trois widgets. Un seul élément en couleur par widget, comme dans l'appli. */
final class Widgets {
  private Widgets() {}

  static void refresh(Context context) {
    AppWidgetManager m = AppWidgetManager.getInstance(context);
    m.updateAppWidget(new ComponentName(context, NextWidget.class), next(context, Store.load(context), LocalDate.now()));
    m.updateAppWidget(new ComponentName(context, FoodWidget.class), food(context, Store.load(context), LocalDate.now()));
    m.updateAppWidget(new ComponentName(context, WeekWidget.class), week(context, Store.load(context), LocalDate.now()));
  }

  /* --------------------------------------------------------- prochaine séance */

  static RemoteViews next(Context context, State s, LocalDate day) {
    Context c = speaking(context, s);
    RemoteViews v = card(context, R.layout.widget_next, s);
    State.Workout w = s.nextFrom(day);
    boolean go = s.known && (s.active != null || w != null);
    String when;
    String title;
    if (!s.known) {
      when = c.getString(R.string.app_name);
      title = c.getString(R.string.open_once);
    } else if (s.active != null) {
      when = c.getString(R.string.in_progress);
      title = s.active;
    } else if (w != null) {
      when = day(c, w.date, day) + " · " + c.getResources().getQuantityString(R.plurals.exercises, w.exercises, w.exercises);
      title = w.title;
    } else {
      when = c.getString(R.string.widget_next);
      title = c.getString(R.string.nothing);
    }
    text(v, R.id.when, when, s.soft);
    text(v, R.id.title, title, s.ink);
    v.setViewVisibility(R.id.go, go ? View.VISIBLE : View.GONE);
    v.setInt(R.id.go_disc, "setColorFilter", s.accent);
    v.setInt(R.id.go_icon, "setColorFilter", s.on);
    v.setContentDescription(R.id.go, c.getString(s.active != null ? R.string.resume : R.string.start));
    v.setOnClickPendingIntent(R.id.go, open(context, "start"));
    v.setOnClickPendingIntent(android.R.id.background, open(context, ""));
    return v;
  }

  private static String day(Context c, LocalDate date, LocalDate today) {
    if (date.equals(today)) return c.getString(R.string.today);
    if (date.equals(today.plusDays(1))) return c.getString(R.string.tomorrow);
    String s = DateTimeFormatter.ofPattern("EEEE d", locale(c)).format(date);
    return s.substring(0, 1).toUpperCase(locale(c)) + s.substring(1);
  }

  /* ----------------------------------------------------------------- calories */

  static RemoteViews food(Context context, State s, LocalDate day) {
    Context c = speaking(context, s);
    RemoteViews v = card(context, R.layout.widget_food, s);
    State.Food f = s.foodOn(day);
    int left = f.kcalGoal - f.kcal;
    boolean goal = f.kcalGoal > 0;
    String number = NumberFormat.getIntegerInstance(locale(c)).format(goal ? Math.abs(left) : f.kcal);
    String unit = c.getString(!goal ? R.string.kcal_eaten : left >= 0 ? R.string.kcal_left : R.string.kcal_over);
    String protein = f.proteinGoal > 0 ? c.getString(R.string.protein_of, f.protein, f.proteinGoal) : c.getString(R.string.protein, f.protein);
    text(v, R.id.number, number, s.ink);
    text(v, R.id.unit, unit, s.soft);
    text(v, R.id.protein, protein, s.soft);
    v.setImageViewBitmap(R.id.ring, ring(goal ? (float) f.kcal / f.kcalGoal : 0, s));
    v.setOnClickPendingIntent(android.R.id.background, open(context, "meals"));
    return v;
  }

  private static Bitmap ring(float part, State s) {
    int size = 360;
    float width = 22;
    Bitmap b = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
    Canvas canvas = new Canvas(b);
    Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    p.setStyle(Paint.Style.STROKE);
    p.setStrokeWidth(width);
    p.setStrokeCap(Paint.Cap.ROUND);
    RectF r = new RectF(width / 2, width / 2, size - width / 2, size - width / 2);
    p.setColor(s.line);
    canvas.drawOval(r, p);
    if (part > 0) {
      p.setColor(s.accent);
      canvas.drawArc(r, -90, 360 * Math.min(1, part), false, p);
    }
    return b;
  }

  /* ------------------------------------------------------------------ semaine */

  static RemoteViews week(Context context, State s, LocalDate day) {
    Context c = speaking(context, s);
    RemoteViews v = card(context, R.layout.widget_week, s);
    State.Week w = s.weekOf(day);
    text(v, R.id.title, c.getString(R.string.widget_week), s.ink);
    text(v, R.id.count, w.goal > 0 ? w.done + "/" + w.goal : String.valueOf(w.done), s.ink);
    v.setContentDescription(R.id.count, w.goal > 0 ? c.getString(R.string.week_of, w.done, w.goal) : c.getString(R.string.week_done, w.done));
    v.setImageViewBitmap(R.id.days, days(w, s, day, locale(c)));
    v.setOnClickPendingIntent(android.R.id.background, open(context, ""));
    return v;
  }

  /** Sept disques datés : plein = fait, cerclé = prévu, sans rond = libre. Le jour même est souligné par sa couleur. */
  private static Bitmap days(State.Week w, State s, LocalDate day, Locale locale) {
    int cell = 132;
    int disc = 104;
    int top = 52;
    Bitmap b = Bitmap.createBitmap(cell * 7, top + disc + 4, Bitmap.Config.ARGB_8888);
    Canvas canvas = new Canvas(b);
    Paint text = new Paint(Paint.ANTI_ALIAS_FLAG);
    text.setTextAlign(Paint.Align.CENTER);
    Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    p.setStrokeWidth(5);
    p.setStrokeCap(Paint.Cap.ROUND);
    p.setStrokeJoin(Paint.Join.ROUND);
    LocalDate monday = day.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    for (int i = 0; i < 7; i++) {
      LocalDate d = monday.plusDays(i);
      boolean now = d.equals(day);
      float x = cell * i + cell / 2f;
      float y = top + disc / 2f;
      text.setTypeface(Typeface.create(Typeface.DEFAULT, now ? Typeface.BOLD : Typeface.NORMAL));
      text.setTextSize(34);
      text.setColor(now ? s.ink : s.soft);
      canvas.drawText(d.getDayOfWeek().getDisplayName(TextStyle.NARROW, locale).toUpperCase(locale), x, 30, text);
      if (w.days[i] == 2) {
        p.setStyle(Paint.Style.FILL);
        p.setColor(s.done);
        canvas.drawCircle(x, y, disc / 2f, p);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(9);
        p.setColor(s.on);
        Path check = new Path();
        check.moveTo(x - 20, y + 2);
        check.lineTo(x - 6, y + 16);
        check.lineTo(x + 21, y - 14);
        canvas.drawPath(check, p);
        continue;
      }
      if (w.days[i] == 1) {
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(5);
        p.setColor(now ? s.accent : s.soft);
        canvas.drawCircle(x, y, disc / 2f - 4, p);
      }
      text.setTextSize(38);
      canvas.drawText(String.valueOf(d.getDayOfMonth()), x, y + 13, text);
    }
    return b;
  }

  /* ------------------------------------------------------------------- commun */

  private static RemoteViews card(Context context, int layout, State s) {
    RemoteViews v = new RemoteViews(context.getPackageName(), layout);
    v.setInt(R.id.card, "setColorFilter", s.card);
    return v;
  }

  private static void text(RemoteViews v, int id, String text, int color) {
    v.setTextViewText(id, text);
    v.setTextColor(id, color);
  }

  /** La langue choisie dans l'appli, pas celle du téléphone. */
  private static Context speaking(Context context, State s) {
    if (s.lang.isEmpty()) return context;
    Configuration conf = new Configuration(context.getResources().getConfiguration());
    conf.setLocale(Locale.forLanguageTag(s.lang));
    return context.createConfigurationContext(conf);
  }

  private static Locale locale(Context c) {
    return c.getResources().getConfiguration().getLocales().get(0);
  }

  private static PendingIntent open(Context context, String screen) {
    Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(Link.SITE + "/" + (screen.isEmpty() ? "" : "#/" + screen)), context, MainActivity.class);
    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    return PendingIntent.getActivity(context, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  }
}
