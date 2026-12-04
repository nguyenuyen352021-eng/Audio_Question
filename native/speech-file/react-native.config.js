module.exports = {
  dependency: {
    platforms: {
      ios: { podspecPath: 'AQSpeechFile.podspec' },
      android: {
        sourceDir: 'android',
        packageImportPath:
          'import com.audioquestion.speechfile.SpeechFilePackage;',
        packageInstance: 'new SpeechFilePackage()',
      },
    },
  },
};
