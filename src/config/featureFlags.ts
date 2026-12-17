// Switch features on or off without changing code. Set the value in .env:
//   EXPO_PUBLIC_FEATURE_PHONE_LOGIN=true
// Phone login is off by default because every SMS costs money.
export const featureFlags = {
  phoneLogin: process.env.EXPO_PUBLIC_FEATURE_PHONE_LOGIN === 'true',
};
