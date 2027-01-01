package wf.woofyku.wegogym;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.RemoteViews;
import android.widget.TextView;

import androidx.browser.customtabs.PostMessageService;

import com.google.androidbrowserhelper.trusted.ManageDataLauncherActivity;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.Shadows;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

import java.io.File;
import java.io.FileOutputStream;
import java.time.LocalDate;

@RunWith(RobolectricTestRunner.class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = 35, qualifiers = "w360dp-h787dp-xxhdpi")
public class WidgetsTest {
  static final LocalDate DAY = LocalDate.of(2026, 3, 4); // un mercredi
  static final String DAY_COLORS = "{\"bg\":\"#f3eee3\",\"card\":\"#fbf8f1\",\"ink\":\"#111111\",\"soft\":\"#4f4a41\",\"line\":\"#ddd5c4\",\"accent\":\"#d9541e\",\"done\":\"#111111\",\"on\":\"#f3eee3\"}";

  static String json(String lang, String active, String colors) {
    return "{\"v\":1,\"lang\":\"" + lang + "\",\"today\":\"2026-03-04\",\"active\":" + active + ",\"next\":[{\"date\":\"2026-03-04\",\"title\":\"Back / Triceps\",\"exercises\":9},{\"date\":\"2026-03-05\",\"title\":\"Legs\",\"exercises\":1},{\"date\":\"2026-03-11\",\"title\":\"Push\",\"exercises\":8}],"
        + "\"week\":{\"start\":\"2026-03-02\",\"days\":[2,0,1,1,0,1,0],\"done\":1,\"goal\":4},\"food\":{\"kcal\":1160,\"protein\":82,\"kcalGoal\":2400,\"proteinGoal\":150},\"colors\":" + colors + "}";
  }

  private Context context;

  @Before
  public void setUp() {
    context = RuntimeEnvironment.getApplication();
  }

  /** Le widget tel que l'écran d'accueil le pose, à cette taille ; gardé en image si SHOTS est donné. */
  private View show(RemoteViews v, int wDp, int hDp, String name) throws Exception {
    float k = context.getResources().getDisplayMetrics().density;
    View view = v.apply(context, new FrameLayout(context));
    int w = Math.round(wDp * k);
    int h = Math.round(hDp * k);
    view.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY));
    view.layout(0, 0, w, h);
    String dir = System.getProperty("shots", "");
    if (!dir.isEmpty()) {
      Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
      view.draw(new Canvas(b));
      try (FileOutputStream out = new FileOutputStream(new File(dir, name + ".png"))) {
        b.compress(Bitmap.CompressFormat.PNG, 100, out);
      }
    }
    return view;
  }

  private static String text(View v, int id) {
    return ((TextView) v.findViewById(id)).getText().toString();
  }

  private static void fits(View v, int... ids) {
    for (int id : ids) {
      TextView t = v.findViewById(id);
      for (int i = 0; i < t.getLineCount(); i++) assertEquals(t.getText().toString(), 0, t.getLayout().getEllipsisCount(i));
      assertTrue(t.getText().toString(), t.getHeight() >= t.getLayout().getHeight());
    }
  }

  @Test
  public void nextWorkout() throws Exception {
    State s = State.read(json("en", "null", "{}"));
    View v = show(Widgets.next(context, s, DAY), 328, 80, "next-night");
    assertEquals("Today · 9 exercises", text(v, R.id.when));
    assertEquals("Back / Triceps", text(v, R.id.title));
    fits(v, R.id.when, R.id.title);
    // appli jamais rouverte : il avance tout seul
    assertEquals("Today · 1 exercise", text(show(Widgets.next(context, s, DAY.plusDays(1)), 328, 80, "next-1"), R.id.when));
    assertEquals("Wednesday 11 · 8 exercises", text(show(Widgets.next(context, s, DAY.plusDays(2)), 328, 80, "next-2"), R.id.when));
    assertEquals("No workout planned", text(show(Widgets.next(context, s, DAY.plusDays(30)), 328, 80, "next-none"), R.id.title));
    View on = show(Widgets.next(context, State.read(json("fr", "\"Pecs\"", DAY_COLORS)), DAY), 328, 80, "next-day");
    assertEquals("En cours", text(on, R.id.when));
    assertEquals("Reprendre", on.findViewById(R.id.go).getContentDescription().toString());
  }

  @Test
  public void caloriesLeft() throws Exception {
    State s = State.read(json("en", "null", "{}"));
    View v = show(Widgets.food(context, s, DAY), 156, 156, "food-night");
    assertEquals("1,240", text(v, R.id.number));
    assertEquals("kcal left", text(v, R.id.unit));
    assertEquals("82/150 g protein", text(v, R.id.protein));
    fits(v, R.id.number, R.id.unit, R.id.protein);
    // le lendemain, la journée repart de zéro
    assertEquals("2,400", text(show(Widgets.food(context, s, DAY.plusDays(1)), 156, 156, "food-1"), R.id.number));
    View fr = show(Widgets.food(context, State.read(json("fr", "null", DAY_COLORS).replace("1160", "2500")), DAY), 140, 140, "food-day");
    assertEquals("kcal en trop", text(fr, R.id.unit));
    fits(fr, R.id.number, R.id.unit, R.id.protein);
    View left = show(Widgets.food(context, State.read(json("fr", "null", "{}")), DAY), 140, 140, "food-fr");
    assertEquals("kcal restantes", text(left, R.id.unit));
    View free = show(Widgets.food(context, State.read(json("en", "null", "{}").replace("2400", "null").replace("\"proteinGoal\":150", "\"proteinGoal\":null")), DAY), 156, 156, "food-free");
    assertEquals("1,160", text(free, R.id.number));
    assertEquals("82 g protein", text(free, R.id.protein));
  }

  @Test
  public void week() throws Exception {
    State s = State.read(json("en", "null", "{}"));
    View v = show(Widgets.week(context, s, DAY), 328, 128, "week-night");
    assertEquals("1/4", text(v, R.id.count));
    assertEquals("1 of 4 workouts this week", v.findViewById(R.id.count).getContentDescription().toString());
    show(Widgets.week(context, State.read(json("fr", "null", DAY_COLORS)), DAY), 328, 128, "week-day");
    State.Week after = s.weekOf(DAY.plusDays(7));
    assertArrayEquals(new int[] {0, 0, 1, 0, 0, 0, 0}, after.days);
    assertEquals(0, after.done);
    assertEquals(4, after.goal);
  }

  @Test
  public void neverOpened() throws Exception {
    View v = show(Widgets.next(context, State.EMPTY, DAY), 328, 80, "next-empty");
    assertEquals("Open the app once to fill this widget", text(v, R.id.title));
    assertEquals(View.GONE, v.findViewById(R.id.go).getVisibility());
    show(Widgets.food(context, State.EMPTY, DAY), 156, 156, "food-empty");
    show(Widgets.week(context, State.EMPTY, DAY), 328, 128, "week-empty");
  }

  @Test
  public void tapsOpenTheRightScreen() throws Exception {
    View v = show(Widgets.next(context, State.read(json("en", "null", "{}")), DAY), 328, 80, "tap");
    v.findViewById(R.id.go).performClick();
    Intent i = Shadows.shadowOf(RuntimeEnvironment.getApplication()).getNextStartedActivity();
    assertEquals("https://gym.woofyku.wf/#/start", i.getDataString());
    assertEquals(MainActivity.class.getName(), i.getComponent().getClassName());
  }

  @Test
  public void whatTheLibraryNeedsIsDeclared() throws Exception {
    // un oubli ici ferme l'appli dès son ouverture
    context.getPackageManager().getActivityInfo(new ComponentName(context, ManageDataLauncherActivity.class), 0);
    context.getPackageManager().getServiceInfo(new ComponentName(context, PostMessageService.class), 0);
  }

  @Test
  public void hostileMessagesAreIgnored() {
    String ok = json("en", "null", "{}");
    for (String bad : new String[] {"", "[]", "{}", "null", ok.replace("\"v\":1", "\"v\":2"), ok.replace("2026-03-04", "hier"), ok.substring(0, 200)}) {
      assertNull(bad, State.read(bad));
      assertFalse(Store.save(context, bad));
    }
    StringBuilder big = new StringBuilder(ok);
    for (int i = 0; i < 3000; i++) big.append("          ");
    assertFalse(Store.save(context, big.toString()));
    assertTrue(Store.save(context, ok));
    assertFalse(Store.save(context, ok)); // rien de neuf : les widgets ne sont pas redessinés
    assertEquals(3, Store.load(context).next.size());
    State odd = State.read(ok.replace("\"kcal\":1160", "\"kcal\":-5").replace("\"colors\":{}", "\"colors\":{\"ink\":\"url(x)\"}").replace("Legs", "a\\u202Eb\\nc"));
    assertEquals(0, odd.foodOn(DAY).kcal);
    assertEquals(0xFFFFFFFF, odd.ink);
    assertEquals("a b c", odd.next.get(1).title);
  }
}
