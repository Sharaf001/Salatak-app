import type { ConfigContext, ExpoConfig } from 'expo/config';
import appJson from './app.json';

export default ({ config: baseConfig }: ConfigContext): ExpoConfig => {
  const projectId =
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID?.trim() || appJson.expo.extra.eas.projectId;

  if (typeof baseConfig.name !== 'string' || typeof baseConfig.slug !== 'string') {
    throw new Error('The static Expo config must define an app name and slug.');
  }

  return {
    ...baseConfig,
    name: baseConfig.name,
    slug: baseConfig.slug,
    runtimeVersion: {
      policy: 'fingerprint',
    },
    updates: {
      url: `https://u.expo.dev/${projectId}`,
    },
    extra: {
      ...baseConfig.extra,
      eas: { ...baseConfig.extra?.eas, projectId },
    },
  };
};
