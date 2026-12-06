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
  const requested = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('lang');
  const linkedLanguage = languages.find(language => language.code === requested);
  if (linkedLanguage) return linkedLanguage.code;
  try {
    const stored = localStorage.getItem(preferenceKey);
    return languages.find(language => language.code === stored)?.code ?? 'vi';
  } catch {
    return 'vi';
  }
}

export function applyLanguage(language: string) {
  if (typeof document !== 'undefined') document.documentElement.lang = language;
  if (typeof window !== 'undefined') {
    const url = new URL(window.location.href);
    const linked = url.searchParams.get('lang');
    if (languages.some(({ code }) => code === linked) && linked !== language) {
      url.searchParams.set('lang', language);
      window.history.replaceState(window.history.state, '', url);
    }
  }
  try {
    localStorage.setItem(preferenceKey, language);
  } catch {
    // The active language still works when storage is unavailable.
  }
}

export function displayLocale(): string {
  const language = typeof document === 'undefined' ? 'vi' : document.documentElement.lang;
  return languages.some(({ code }) => code === language) ? language : 'vi';
}
