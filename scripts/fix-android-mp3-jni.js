/* eslint-env node */
const fs = require('fs');
const path = require('path');

// Kotlin Int? compiles to java.lang.Integer, whereas these JNI functions take jint.
// Keep the Java declarations primitive so native receives the actual numeric values.
function patchJniSignatures(source) {
  let patched = source;
  for (const [method, parameters] of [
    ['nativeConvertWavToMp3', 'inputPath: String, outputPath: String'],
    [
      'nativeConvertAudioToMp3',
      'inputPath: String, outputPath: String, inputFormat: String',
    ],
  ]) {
    const prefix = `private external fun ${method}(${parameters}, `;
    const broken = `${prefix}bitrate: Int?, quality: Int?): Int`;
    const fixed = `${prefix}bitrate: Int, quality: Int): Int`;
    if (patched.includes(broken)) {
      patched = patched.replace(broken, fixed);
    } else if (!patched.includes(fixed)) {
      throw new Error(
        `Cannot apply Android MP3 JNI fix: unexpected signature for ${method}`,
      );
    }
  }
  return patched;
}

// This module extends ReactContextBaseJavaModule, without a generated TurboModule
// spec. Mark it as legacy so React Native exposes it through the interop layer.
function patchModuleRegistration(source) {
  const broken = 'true // isTurboModule';
  const fixed = 'false // isTurboModule';
  if (source.includes(broken)) {
    return source.replace(broken, fixed);
  }
  if (source.includes(fixed)) {
    return source;
  }
  throw new Error(
    'Cannot apply Android MP3 registration fix: unexpected isTurboModule declaration',
  );
}

if (require.main === module) {
  const packageRoot = path.dirname(
    require.resolve('@bitnet-infotech/react-native-wav-to-mp3/package.json'),
  );
  const target = path.join(
    packageRoot,
    'android/src/main/java/com/wavtomp3/WavToMp3Module.kt',
  );
  const registration = path.join(
    packageRoot,
    'android/src/main/java/com/wavtomp3/WavToMp3Package.kt',
  );
  const originalRegistration = fs.readFileSync(registration, 'utf8');
  const patchedRegistration = patchModuleRegistration(originalRegistration);
  const original = fs.readFileSync(target, 'utf8');
  const patched = patchJniSignatures(original);
  if (patchedRegistration !== originalRegistration) {
    fs.writeFileSync(registration, patchedRegistration);
  }
  if (patched !== original) {
    fs.writeFileSync(target, patched);
  }
}

module.exports = { patchJniSignatures, patchModuleRegistration };
