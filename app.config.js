// Reads app.json, then adds build-time options (environment variables):
//  OTASK_BASE_URL=/<repo>   host the web build under a sub-path (GitHub Pages)
//  OTASK_ABIS=arm64-v8a     which phone chip types the Android build includes (default: arm64 + armeabi-v7a);
//                           each extra chip type adds a full copy of the native engine, so fewer = a much smaller app
//  OTASK_ICON=navy          app icon: 'bw' (default, black & white) or 'navy' (navy -> purple gradient)
const abis = (process.env.OTASK_ABIS || 'arm64-v8a,armeabi-v7a').split(',').map((s) => s.trim()).filter(Boolean);
const dir = process.env.OTASK_ICON === 'navy' ? './assets/navy/' : './assets/';

module.exports = ({ config }) => ({
  ...config,
  icon: dir + 'icon.png',
  android: {
    ...config.android,
    adaptiveIcon: {
      ...(config.android && config.android.adaptiveIcon),
      foregroundImage: dir + 'android-icon-foreground.png',
      backgroundImage: dir + 'android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png', // one-colour themed icon is the same for both
    },
  },
  web: { ...config.web, favicon: dir + 'favicon.png' },
  experiments: { ...(config.experiments || {}), ...(process.env.OTASK_BASE_URL ? { baseUrl: process.env.OTASK_BASE_URL } : {}) },
  plugins: [...(config.plugins || []), ['expo-build-properties', { android: { buildArchs: abis } }]],
});
