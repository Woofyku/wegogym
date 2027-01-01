package wf.woofyku.wegogym;

import android.content.ComponentName;
import android.content.Context;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.browser.customtabs.CustomTabsCallback;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsService;
import androidx.browser.customtabs.CustomTabsServiceConnection;
import androidx.browser.customtabs.CustomTabsSession;

/**
 * Le lien avec le site ouvert dans Chrome. Une fois Chrome sûr que l'appli et le site vont ensemble,
 * on salue la page ; elle répond par de quoi remplir les widgets (src/ui/lib/native.ts).
 */
final class Link {
  interface Callback {
    /** null si Chrome refuse. */
    void ready(@Nullable CustomTabsSession session);
  }

  static final Uri SITE = Uri.parse("https://gym.woofyku.wf");
  static final String HELLO = "wegogym:widgets";

  private static final String TAG = "WeGoGym";

  private final Context app;
  @Nullable private Connection connection;

  Link(Context context) {
    app = context.getApplicationContext();
  }

  void open(String browser, int sessionId, @Nullable CustomTabsCallback outer, Callback callback) {
    release();
    Connection c = new Connection(sessionId, outer, callback);
    connection = c;
    if (CustomTabsClient.bindCustomTabsServicePreservePriority(app, browser, c)) return;
    connection = null;
    callback.ready(null);
  }

  void release() {
    if (connection == null) return;
    try {
      app.unbindService(connection);
    } catch (IllegalArgumentException alreadyGone) {
      // Chrome a déjà coupé
    }
    connection = null;
  }

  private final class Connection extends CustomTabsServiceConnection {
    private final int sessionId;
    private final Talk talk;
    @Nullable private Callback waiting;

    Connection(int sessionId, @Nullable CustomTabsCallback outer, Callback waiting) {
      this.sessionId = sessionId;
      this.talk = new Talk(outer);
      this.waiting = waiting;
    }

    @Override
    public void onCustomTabsServiceConnected(@NonNull ComponentName name, @NonNull CustomTabsClient client) {
      client.warmup(0);
      CustomTabsSession session = client.newSession(talk, sessionId);
      if (session != null) {
        talk.session = session;
        session.validateRelationship(CustomTabsService.RELATION_USE_AS_ORIGIN, SITE, null);
      }
      Callback to = waiting;
      waiting = null;
      if (to != null) to.ready(session);
    }

    @Override
    public void onServiceDisconnected(ComponentName name) {
      talk.session = null;
    }
  }

  /** La conversation : tout passe aussi à celui que la bibliothèque a fourni. */
  private final class Talk extends CustomTabsCallback {
    private final CustomTabsCallback outer;
    @Nullable private CustomTabsSession session;
    private boolean trusted;
    private boolean loaded;
    /** Une demande par page chargée : Chrome revérifie le lien à chaque demande, et y répondre par une demande tournerait sans fin. */
    private boolean asked;

    Talk(@Nullable CustomTabsCallback outer) {
      this.outer = outer != null ? outer : new CustomTabsCallback();
    }

    private void open() {
      if (!trusted || !loaded || asked || session == null) return;
      asked = true;
      Log.i(TAG, "channel asked: " + session.requestPostMessageChannel(SITE, SITE, new Bundle()));
    }

    @Override
    public void onRelationshipValidationResult(int relation, @NonNull Uri origin, boolean result, @Nullable Bundle extras) {
      outer.onRelationshipValidationResult(relation, origin, result, extras);
      if (relation != CustomTabsService.RELATION_USE_AS_ORIGIN) return;
      trusted = result;
      open();
    }

    @Override
    public void onNavigationEvent(int event, @Nullable Bundle extras) {
      outer.onNavigationEvent(event, extras);
      if (event == NAVIGATION_STARTED) asked = loaded = false;
      if (event != NAVIGATION_FINISHED) return;
      loaded = true;
      open(); // à chaque page chargée : une mise à jour du site recharge la page, et l'ancien port meurt avec elle
    }

    @Override
    public void onMessageChannelReady(@Nullable Bundle extras) {
      outer.onMessageChannelReady(extras);
      if (session != null) session.postMessage(HELLO, null);
    }

    @Override
    public void onPostMessage(@NonNull String message, @Nullable Bundle extras) {
      outer.onPostMessage(message, extras);
      boolean changed = Store.save(app, message);
      Log.i(TAG, "state received: " + message.length() + ", new: " + changed);
      if (changed) Widgets.refresh(app);
    }

    @Override
    public void extraCallback(@NonNull String name, @Nullable Bundle args) {
      outer.extraCallback(name, args);
    }

    @Nullable
    @Override
    public Bundle extraCallbackWithResult(@NonNull String name, @Nullable Bundle args) {
      return outer.extraCallbackWithResult(name, args);
    }
  }
}
