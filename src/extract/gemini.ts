// The Gemini key lives in the phone's Keystore (expo-secure-store), entered once in Settings.
// It is never in the APK or an EAS Update bundle.
import * as SecureStore from 'expo-secure-store';
import { createItemExtractor } from './extractItems';

const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai';
// Tried in order (same list as config.example.yml): the next one is used when one is busy or out of free quota.
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.1-flash-lite'];
const KEY = 'gemini_api_key';

export const getGeminiKey = () => SecureStore.getItemAsync(KEY);
export const setGeminiKey = (key: string) => SecureStore.setItemAsync(KEY, key.trim());
export const clearGeminiKey = () => SecureStore.deleteItemAsync(KEY);

/** null until a key has been saved in Settings. */
export async function makeExtractor() {
  const apiKey = await getGeminiKey();
  return apiKey ? createItemExtractor({ apiKey, models: MODELS, baseUrl: BASE_URL }) : null;
}
