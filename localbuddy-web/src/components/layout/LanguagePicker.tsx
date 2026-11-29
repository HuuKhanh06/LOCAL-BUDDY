import { ChevronDown, Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { languages } from '../../i18n/languages';

const pickerLabels: Record<string, string> = {
  vi: 'Đổi ngôn ngữ', en: 'Change language', 'zh-CN': '切换语言', ko: '언어 변경', ja: '言語を変更',
};

export function LanguagePicker() {
  const { i18n } = useTranslation();
  const current = languages.find(language => language.code === i18n.resolvedLanguage) || languages[0];
  const label = pickerLabels[current.code];
  return (
    <label className="relative inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-2 text-caption font-bold text-ink shadow-xs focus-within:outline-2 focus-within:outline-primary-dark">
      <Globe className="size-4 text-primary-dark" aria-hidden="true" />
      <span aria-hidden="true">{current.short}</span>
      <ChevronDown className="size-3 text-muted" aria-hidden="true" />
      <select
        aria-label={label}
        title={label}
        value={current.code}
        onChange={event => void i18n.changeLanguage(event.target.value)}
        className="absolute inset-0 size-full min-h-0 cursor-pointer opacity-0"
      >
        {languages.map(language => (
          <option key={language.code} value={language.code} lang={language.code}>{language.label}</option>
        ))}
      </select>
    </label>
  );
}
