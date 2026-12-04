Pod::Spec.new do |s|
  s.name = 'AQSpeechFile'
  s.version = '1.0.0'
  s.summary = 'On-device speech synthesis to a PCM WAV file'
  s.homepage = 'https://github.com/mhpdev-com/react-native-speech'
  s.license = { :type => 'MIT' }
  s.author = 'Audio Question'
  s.platforms = { :ios => '15.0' }
  s.source = { :path => '.' }
  s.source_files = 'ios/*.{h,m,mm}'
  s.frameworks = 'AVFoundation'
  s.dependency 'React-Core'
end
