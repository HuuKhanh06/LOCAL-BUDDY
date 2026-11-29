export const languages = [
  { code: 'vi', label: 'Tiếng Việt', short: 'VI' },
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'zh-CN', label: '简体中文', short: '中文' },
  { code: 'ko', label: '한국어', short: '한국어' },
  { code: 'ja', label: '日本語', short: '日本語' },
] as const;

export type Language = typeof languages[number]['code'];
const preferenceKey = 'localbuddy.language';

export function preferredLanguage(): Language {
  try {
    const stored = localStorage.getItem(preferenceKey);
    return languages.find(language => language.code === stored)?.code ?? 'vi';
  } catch {
    return 'vi';
  }
}

export function applyLanguage(language: string) {
  if (typeof document !== 'undefined') document.documentElement.lang = language;
  try {
    localStorage.setItem(preferenceKey, language);
  } catch {
    // The active language still works when storage is unavailable.
  }
}
