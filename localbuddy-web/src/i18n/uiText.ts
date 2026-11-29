import { useTranslation } from 'react-i18next';

export function useLocalBuddyText() {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage || 'vi';

  function text(source: string, values: unknown[] = []): string {
    const trimmed = source.trim();
    if (!trimmed) return source;
    const translated = i18n.getResource(language, 'ui', trimmed) as string | undefined;
    const content = `${source.slice(0, source.length - source.trimStart().length)}${translated ?? trimmed}${source.slice(source.trimEnd().length)}`;
    return values.length ? content.replace(/\{\{v(\d+)\}\}/g, (token, index: string) => {
      const i = Number(index);
      return i < values.length ? String(values[i]) : token;
    }) : content;
  }

  function value<T>(input: T): T {
    return typeof input === 'string' ? text(input) as T : input;
  }

  return { text, value };
}
