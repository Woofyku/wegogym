#!/usr/bin/env bash
# Sur un téléphone simulé : l'APK du dépôt ouvre le vrai site sans barre d'adresse, et les widgets reçoivent leurs données.
set -euo pipefail
cd "$(dirname "$0")/.."
SITE=https://gym.woofyku.wf
APP=wf.woofyku.wegogym
trap 'adb emu kill >/dev/null 2>&1 || true' EXIT
IMAGE="system-images;android-${ANDROID_IMAGE:-36};google_apis;x86_64"
TOOLS="$ANDROID_HOME/cmdline-tools/latest/bin"

# le serveur se met à jour tout seul quelques minutes après l'envoi
for i in $(seq 1 50); do
  curl -fsS "$SITE/wegogym.apk" 2>/dev/null | cmp -s - public/wegogym.apk && break
  [ "$i" = 50 ] && { echo "le site n'a pas encore cette version"; exit 1; }
  sleep 30
done

export ANDROID_AVD_HOME="$PWD/avd" # le même dossier pour l'outil qui crée le téléphone et celui qui le lance
mkdir -p "$ANDROID_AVD_HOME"
(yes 2>/dev/null || true) | "$TOOLS/sdkmanager" --licenses >/dev/null || true
"$TOOLS/sdkmanager" --install "$IMAGE" emulator platform-tools | grep -v '%' || true
echo no | "$TOOLS/avdmanager" create avd -f -n phone -k "$IMAGE" -d pixel_6
PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
emulator -avd phone -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -memory 4096 -accel on > emulator.log 2>&1 &
phone=$!
for i in $(seq 1 100); do
  kill -0 "$phone" 2>/dev/null || { echo "le téléphone simulé s'est arrêté"; tail -40 emulator.log; exit 1; }
  [ "$(timeout 5 adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break
  [ "$i" = 100 ] && { echo "le téléphone simulé ne démarre pas"; tail -40 emulator.log; exit 1; }
  sleep 3
done
echo "démarré"
timeout 30 adb root; sleep 3; timeout 60 adb wait-for-device
adb shell settings put global window_animation_scale 0
adb shell settings put secure immersive_mode_confirmations confirmed # le message d'Android au premier plein écran
adb shell 'echo "chrome --disable-fre --no-default-browser-check --no-first-run" > /data/local/tmp/chrome-command-line'
adb shell am set-debug-app --persistent com.android.chrome
adb shell dumpsys package com.android.chrome | grep -m1 versionName

shot() { # petite image dans le journal : base64 -d > x.png
  adb exec-out screencap -p > "$1.png"
  if ffmpeg -v error -y -i "$1.png" -vf scale=360:-1 -q:v 6 "$1-s.jpg" </dev/null; then echo "IMAGE $1 $(base64 -w0 "$1-s.jpg")"; fi
}
logs() { # le journal du téléphone, réduit à l'appli et à Chrome
  adb logcat -d -b crash | tail -60
  adb logcat -d | grep -E "WeGoGym|cr_CustomTabsConn|cr_Origin|cr_PostMess|cr_ClientMan|cr_ChromeOrigin" || true
  adb logcat -d | grep -E "am_freeze|am_unfreeze|(freezing|unfroze).*wegogym|Kill.*wegogym" || true
  adb logcat -d | grep -iE "ActivityTaskManager|ActivityManager.*(wegogym|chrome)|cr_|$APP|Twa|CustomTab|OriginVerif|FATAL" | grep -vE "GoogleApi|WifiLast|ImsRes|Wallpaper|AWNetwork|Variations|SystemServerTiming|freez|cr_media|SandboxedProcess|WebView|cr_LibraryLoader|cr_Caching" | tail -40 | cut -c1-400
  adb shell dumpsys activity activities | grep -E "ResumedActivity|Hist " | head
}
screen() { timeout 20 adb shell uiautomator dump /sdcard/w.xml >/dev/null 2>&1 || true; adb shell cat /sdcard/w.xml 2>/dev/null || true; }
see() { # attend un texte à l'écran
  for _ in $(seq 1 30); do screen | grep -qiE "$1" && return 0; sleep 2; done
  echo "jamais vu : $1"; screen | grep -oE 'text="[^"]+"' | head -40; logs; shot echec; exit 1
}
state() { adb shell cat "/data/data/$APP/shared_prefs/widgets.xml" 2>/dev/null || true; }

timeout 120 adb install -r public/wegogym.apk
timeout 60 adb shell am start -W -n "$APP/.MainActivity"
see "Start a workout|This week"
if screen | grep -q 'com.android.chrome:id/url_bar'; then echo "barre d'adresse visible"; shot barre; exit 1; fi
shot accueil
echo "ce que Chrome ajoute autour de la page :"; screen | tr '>' '\n' | grep 'com.android.chrome:id' | grep -oE '(text|content-desc)="[^"]+"|resource-id="[^"]+"' | sort | uniq -c | head -20
adb shell dumpsys notification --noredact | grep -E "pkg=com.android.chrome|android.(title|text)=" | head -8 || true
# ce que la page reçoit : lu par les outils de développement de Chrome, sur une deuxième ouverture
adb forward tcp:9222 localabstract:chrome_devtools_remote
page() { node android/page.mjs "$@" || true; }
page '[location.href,document.referrer,navigator.userAgent].join(" ")'
for _ in $(seq 1 20); do state | grep -q 'food' && break; sleep 2; done
state | grep -q 'food' || {
  echo "les widgets n'ont rien reçu"
  page 'JSON.stringify(window.seen)' 'window.seen=[];addEventListener("message",e=>seen.push([e.origin,String(e.data).slice(0,80),e.ports.length,String(e.source)]),true)'
  state; logs; exit 1
}
state | sed 's/&quot;/"/g'
sleep 10
asked=$(adb logcat -d | grep -c 'WeGoGym.*channel asked')
echo "canal demandé $asked fois"
[ "$asked" -le 3 ] || { echo 'le canal est redemandé en boucle'; exit 1; }

timeout 60 adb shell am start -W -a android.intent.action.VIEW -d "'$SITE/#/meals'" -n "$APP/.MainActivity"
see "Breakfast|Petit"
shot repas
[ "$(adb shell dumpsys appwidget | grep -oE "$APP[./](Next|Food|Week)Widget" | sort -u | wc -l)" = 3 ] || { echo "widgets absents du téléphone"; adb shell dumpsys appwidget | grep -i wegogym | head; exit 1; }
if state | grep -oE '(ink|card|soft|line|accent|done|on)&quot;:&quot;[^&]*' | grep -vE '#[0-9a-f]{6}$'; then echo "couleur illisible pour les widgets"; exit 1; fi

# un vrai widget, posé à la main depuis l'écran d'accueil
where() { screen | tr '>' '\n' | grep -E "$1" | head -1 | grep -oE '\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]' | tr -c '0-9\n' ' ' | awk '{print int(($1+$3)/2), int(($2+$4)/2)}'; }
press() { # texte, durée d'appui
  local at; at=$(where "$1"); [ -n "$at" ] || { echo "pas trouvé : $1"; return 1; }
  local x=${at% *} y=${at#* }; adb shell input swipe "$x" "$y" "$x" "$y" "${2:-60}"; sleep 3
}
pin() {
  adb shell input keyevent HOME; sleep 2
  adb shell input swipe 540 1900 540 500 300; sleep 3
  press 'text="WE GO GYM"' 1200 || return 1
  press 'text="Widgets"|content-desc="Widgets"' || return 1
  shot choix
  press "$1" || return 1
  press 'text="Add"|content-desc="Add' || true
  sleep 3; shot "$2"
}
pin 'Next workout' widget || { screen | grep -oE '(text|content-desc)="[^"]+"' | head -30; shot pose; }
adb shell dumpsys appwidget | grep -A4 -E "^  \[[0-9]+\] id=" | grep -B2 -A2 wegogym | head -12 || true
if adb logcat -d | grep -A12 'FATAL EXCEPTION' | grep "$APP"; then exit 1; fi
echo "tout est bon"
