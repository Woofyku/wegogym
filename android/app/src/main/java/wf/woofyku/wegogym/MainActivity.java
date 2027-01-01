package wf.woofyku.wegogym;

import android.content.Context;
import android.view.WindowManager;

import androidx.annotation.Nullable;
import androidx.browser.customtabs.CustomTabsCallback;
import androidx.browser.customtabs.CustomTabsSession;
import androidx.browser.trusted.Token;
import androidx.browser.trusted.TokenStore;
import androidx.browser.trusted.TrustedWebActivityDisplayMode;
import androidx.browser.trusted.TrustedWebActivityIntentBuilder;

import com.google.androidbrowserhelper.trusted.LauncherActivity;
import com.google.androidbrowserhelper.trusted.LauncherActivityMetadata;
import com.google.androidbrowserhelper.trusted.SharedPreferencesTokenStore;
import com.google.androidbrowserhelper.trusted.TwaLauncher;
import com.google.androidbrowserhelper.trusted.TwaProviderPicker;
import com.google.androidbrowserhelper.trusted.splashscreens.SplashScreenStrategy;

/** Ouvre le site en plein écran, encoche comprise, comme l'appli installée depuis Chrome. */
public class MainActivity extends LauncherActivity {
  /** Vit plus longtemps que cette activité, qui se ferme dès que Chrome a pris le relais. */
  private static Link link;

  @Override
  protected TwaLauncher createTwaLauncher() {
    if (link == null) link = new Link(this);
    LauncherActivityMetadata meta = getMetadata();
    return new Launcher(this, meta.launchingBrowser, getTaskId(), new SharedPreferencesTokenStore(this), meta.launchingBrowserToken);
  }

  @Override
  protected TrustedWebActivityDisplayMode getDisplayMode() {
    return new TrustedWebActivityDisplayMode.ImmersiveMode(false, WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES);
  }

  /** Le lanceur de la bibliothèque, avec une session à nous : la sienne ne laisse pas parler à la page. */
  private final class Launcher extends TwaLauncher {
    private final Context context;
    private final int sessionId;
    private final TokenStore tokens;
    private boolean closed;

    Launcher(Context context, @Nullable String browser, int sessionId, TokenStore tokens, @Nullable Token expected) {
      super(context, browser, sessionId, tokens, expected);
      this.context = context;
      this.sessionId = sessionId;
      this.tokens = tokens;
    }

    @Override
    public void launch(TrustedWebActivityIntentBuilder builder, CustomTabsCallback callback, @Nullable SplashScreenStrategy splash, @Nullable Runnable done, @Nullable FallbackStrategy fallback) {
      TwaProviderPicker.Action pick = TwaProviderPicker.pickProvider(getPackageManager());
      if (pick.launchMode != TwaProviderPicker.LaunchMode.TRUSTED_WEB_ACTIVITY || pick.provider == null || !pick.provider.equals(getProviderPackage())) {
        super.launch(builder, callback, splash, done, fallback);
        return;
      }
      link.open(pick.provider, sessionId, callback, (session) -> {
        if (closed) return;
        if (session == null) {
          super.launch(builder, callback, splash, done, fallback);
          return;
        }
        tokens.store(Token.create(pick.provider, getPackageManager()));
        if (splash == null) {
          show(builder, session, done);
          return;
        }
        splash.onTwaLaunchInitiated(pick.provider, builder);
        splash.configureTwaBuilder(builder, session, () -> show(builder, session, done));
      });
    }

    private void show(TrustedWebActivityIntentBuilder builder, CustomTabsSession session, @Nullable Runnable done) {
      if (closed) return;
      onPrepareIntent(builder.build(session)).launchTrustedWebActivity(context);
      if (done != null) done.run();
    }

    @Override
    public void destroy() {
      closed = true;
      super.destroy();
    }
  }
}
