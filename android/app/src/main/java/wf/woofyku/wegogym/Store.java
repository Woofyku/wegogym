package wf.woofyku.wegogym;

import android.content.Context;
import android.content.SharedPreferences;

/** Le dernier état reçu du site, gardé pour les widgets. */
final class Store {
  private static final String KEY = "state";
  private static final int MAX = 20_000;

  private Store() {}

  private static SharedPreferences prefs(Context context) {
    return context.getSharedPreferences("widgets", Context.MODE_PRIVATE);
  }

  /** Faux si le message n'est pas un état lisible, ou s'il ne change rien. */
  static boolean save(Context context, String message) {
    if (message.length() > MAX || State.read(message) == null) return false;
    if (message.equals(prefs(context).getString(KEY, null))) return false;
    prefs(context).edit().putString(KEY, message).apply();
    return true;
  }

  static State load(Context context) {
    String text = prefs(context).getString(KEY, null);
    State s = text == null ? null : State.read(text);
    return s != null ? s : State.EMPTY;
  }
}
