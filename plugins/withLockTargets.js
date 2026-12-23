// Puts the three small iPhone extensions of the app lock into targets/ before
// react-native-device-activity adds them to the Xcode project. The folder is generated
// on every build and not in git.
//
// The package has its own copy step, but no way to set these three things:
//   * the bundle ids, which must be exactly the ones Apple approved for Family Controls
//   * the oldest iOS version (its default is 18, the app itself runs from 16.4)
//   * the privacy manifest, because the extensions read UserDefaults
const fs = require('fs');
const path = require('path');

const MIN_IOS = '16.4';
const TARGETS = {
  ActivityMonitorExtension: { type: 'device-activity-monitor', bundleIdentifier: '.ActivityMonitor' },
  ShieldAction: { type: 'shield-action', bundleIdentifier: '.ShieldAction' },
  ShieldConfiguration: { type: 'shield-configuration', bundleIdentifier: '.ShieldConfiguration' },
};

const PRIVACY = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>NSPrivacyTracking</key>
  <false/>
  <key>NSPrivacyTrackingDomains</key>
  <array/>
  <key>NSPrivacyCollectedDataTypes</key>
  <array/>
  <key>NSPrivacyAccessedAPITypes</key>
  <array>
    <dict>
      <key>NSPrivacyAccessedAPIType</key>
      <string>NSPrivacyAccessedAPICategoryUserDefaults</string>
      <key>NSPrivacyAccessedAPITypeReasons</key>
      <array>
        <string>CA92.1</string>
        <string>1C8F.1</string>
      </array>
    </dict>
  </array>
</dict>
</plist>
`;

module.exports = function withLockTargets(config, { appGroup }) {
  const root = config._internal?.projectRoot ?? process.cwd();
  const source = path.dirname(require.resolve('react-native-device-activity/package.json', { paths: [root] }));
  for (const [name, target] of Object.entries(TARGETS)) {
    const folder = path.join(root, 'targets', name);
    fs.mkdirSync(folder, { recursive: true });
    fs.cpSync(path.join(source, 'targets', name), folder, { recursive: true });
    fs.copyFileSync(path.join(source, 'ios', 'Shared.swift'), path.join(folder, 'Shared.swift'));
    fs.writeFileSync(path.join(folder, 'PrivacyInfo.xcprivacy'), PRIVACY);
    fs.writeFileSync(path.join(folder, 'expo-target.config.js'), `module.exports = ${JSON.stringify({
      ...target,
      deploymentTarget: MIN_IOS,
      entitlements: {
        'com.apple.developer.family-controls': true,
        'com.apple.security.application-groups': [appGroup],
      },
    }, null, 2)};\n`);
  }
  return config;
};
