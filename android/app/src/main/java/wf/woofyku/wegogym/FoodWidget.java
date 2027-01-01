package wf.woofyku.wegogym;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;

import java.time.LocalDate;

public class FoodWidget extends AppWidgetProvider {
  @Override
  public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
    manager.updateAppWidget(ids, Widgets.food(context, Store.load(context), LocalDate.now()));
  }
}
