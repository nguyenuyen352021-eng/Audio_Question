package com.audioquestion.speechfile;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import com.facebook.react.bridge.*;
import java.io.File;
import java.util.Locale;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.UUID;

public class SpeechFileModule extends ReactContextBaseJavaModule {
  private final Handler main = new Handler(Looper.getMainLooper());
  private TextToSpeech engine;
  private Promise pending;
  private String request;
  public SpeechFileModule(ReactApplicationContext context) { super(context); }
  @Override public String getName() { return "AQSpeechFile"; }
  private void complete(String id, String path, String error) {
    main.post(() -> {
      if (pending == null || !id.equals(request)) return;
      Promise promise = pending;
      pending = null; request = null;
      if (engine != null) { engine.stop(); engine.shutdown(); engine = null; }
      if (error != null) promise.reject("SPEECH_FILE_ERROR", error); else promise.resolve(path);
    });
  }
  @ReactMethod public void synthesize(String text, String path, String language, String voice, Promise promise) {
    main.post(() -> {
      if (pending != null) { promise.reject("BUSY", "Speech synthesis is already running"); return; }
      if (text.trim().isEmpty() || text.length() > Math.min(4000, TextToSpeech.getMaxSpeechInputLength())) {
        promise.reject("INVALID_TEXT", "Text must contain 1–4000 characters"); return;
      }
      pending = promise;
      final String id = UUID.randomUUID().toString();
      request = id;
      engine = new TextToSpeech(getReactApplicationContext(), status -> main.post(() -> {
        if (!id.equals(request) || pending == null) return;
        if (status != TextToSpeech.SUCCESS) { complete(id, path, "Cannot initialize text-to-speech"); return; }
        try {
          Locale locale = Locale.forLanguageTag(language);
          Set<Voice> available = engine.getVoices();
          if (voice != null && !voice.isEmpty()) {
            Voice selected = null;
            if (available != null) for (Voice candidate : available) if (voice.equals(candidate.getName())) { selected = candidate; break; }
            if (selected == null || !selected.getLocale().getLanguage().equals(locale.getLanguage())) {
              complete(id, path, "Giọng đã chọn không khả dụng cho ngôn ngữ này. Vui lòng chọn lại giọng đọc."); return;
            }
            if (selected.getFeatures() != null && selected.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) {
              complete(id, path, "Voice data is missing for this language"); return;
            }
            if (engine.setVoice(selected) != TextToSpeech.SUCCESS) {
              complete(id, path, "Không thể sử dụng giọng đã chọn. Vui lòng thử giọng khác."); return;
            }
          } else {
            // Some engines report missing locale data despite offering a usable voice.
            // Prefer installed offline voices of the requested language, never another language.
            List<Voice> candidates = new ArrayList<>();
            if (available != null) for (Voice candidate : available) {
              if (candidate.getLocale().getLanguage().equals(locale.getLanguage()) &&
                  (candidate.getFeatures() == null || !candidate.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED))) candidates.add(candidate);
            }
            candidates.sort(Comparator.comparing(Voice::isNetworkConnectionRequired)
                .thenComparing(candidate -> !candidate.getLocale().equals(locale))
                .thenComparing(Voice::getName));
            boolean chosen = false;
            for (Voice candidate : candidates) {
              if (engine.setVoice(candidate) == TextToSpeech.SUCCESS) { chosen = true; break; }
            }
            if (!chosen && engine.setLanguage(locale) < TextToSpeech.LANG_AVAILABLE) {
              complete(id, path, "Voice data is missing for this language"); return;
            }
          }
          engine.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String utteranceId) {}
            @Override public void onDone(String utteranceId) { complete(id, path, null); }
            @Override public void onError(String utteranceId) { complete(id, path, "Speech synthesis failed"); }
            @Override public void onError(String utteranceId, int code) { complete(id, path, code == TextToSpeech.ERROR_NOT_INSTALLED_YET
                ? "Voice data is missing for this language"
                : code == TextToSpeech.ERROR_NETWORK || code == TextToSpeech.ERROR_NETWORK_TIMEOUT
                  ? "Giọng đọc này cần kết nối mạng. Vui lòng kiểm tra Internet hoặc chọn giọng đã tải về."
                  : "Speech synthesis failed: " + code); }
          });
          if (engine.synthesizeToFile(text, new Bundle(), new File(path), id) != TextToSpeech.SUCCESS) complete(id, path, "Cannot write speech file");
        } catch (Exception error) { complete(id, path, error.getMessage()); }
      }));
      main.postDelayed(() -> complete(id, path, "Speech synthesis timed out"), 600000);
    });
  }
  @Override public void invalidate() {
    main.post(() -> {
      if (pending != null) { pending.reject("CANCELLED", "Speech module closed"); pending = null; request = null; }
      if (engine != null) { engine.stop(); engine.shutdown(); engine = null; }
    });
    super.invalidate();
  }
}
