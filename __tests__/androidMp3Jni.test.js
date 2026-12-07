const {
  patchJniSignatures,
  patchModuleRegistration,
} = require('../scripts/fix-android-mp3-jni');
const declarations = `
private external fun nativeConvertWavToMp3(inputPath: String, outputPath: String, bitrate: Int?, quality: Int?): Int
private external fun nativeConvertAudioToMp3(inputPath: String, outputPath: String, inputFormat: String, bitrate: Int?, quality: Int?): Int
`;
test('MP3 JNI arguments use primitive ints matching C++ jint', () => {
  const patched = patchJniSignatures(declarations);
  expect(patched).not.toContain('Int?');
  expect(patched.match(/bitrate: Int, quality: Int/g)).toHaveLength(2);
  expect(patchJniSignatures(patched)).toBe(patched);
});
test('fails visibly if an upstream change prevents applying the JNI fix', () => {
  expect(() => patchJniSignatures('unknown declarations')).toThrow(
    'unexpected signature',
  );
});

test('registers the legacy encoder through the React Native interop layer', () => {
  const registration = 'false, // isCxxModule\ntrue // isTurboModule';
  const patched = patchModuleRegistration(registration);
  expect(patched).toBe('false, // isCxxModule\nfalse // isTurboModule');
  expect(patchModuleRegistration(patched)).toBe(patched);
});
test('fails visibly on unsupported module registration', () => {
  expect(() => patchModuleRegistration('unknown registration')).toThrow(
    'unexpected isTurboModule',
  );
});
