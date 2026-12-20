Pod::Spec.new do |s|
  s.name = 'SunlitLegacySession'
  s.version = '1.0.0'
  s.summary = 'Import the Micro.blog session from Sunlit for iOS'
  s.homepage = 'https://sunlit.io/'
  s.license = 'MIT'
  s.author = 'Micro.blog'
  s.source = { :git => 'https://github.com/microdotblog/sunlit-react.git' }
  s.platform = :ios, '16.4'
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'Security'
  s.source_files = '**/*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
