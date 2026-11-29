import * as Select from '@radix-ui/react-select';
import { Check, ChevronDown, Globe } from 'lucide-react';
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
    <Select.Root value={current.code} onValueChange={language => void i18n.changeLanguage(language)}>
      <Select.Trigger
        aria-label={label}
        className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-2 text-caption font-bold text-ink shadow-xs hover:border-primary"
      >
        <Globe className="size-4 text-primary-dark" aria-hidden="true" />
        <Select.Value>
          <span className="hidden 2xl:inline" lang={current.code}>{current.label}</span>
          <span className="2xl:hidden" lang={current.code}>{current.short}</span>
        </Select.Value>
        <Select.Icon asChild><ChevronDown className="size-3 text-muted" aria-hidden="true" /></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content position="popper" align="end" sideOffset={8} className="z-[70] min-w-44 rounded-xl border border-line bg-surface p-1.5 text-ink shadow-lg">
          <Select.Viewport>
            {languages.map(language => (
              <Select.Item
                key={language.code}
                value={language.code}
                lang={language.code}
                className="relative flex cursor-pointer items-center rounded-lg py-2 pl-3 pr-8 text-caption outline-none data-[highlighted]:bg-surface-soft"
              >
                <Select.ItemText>{language.label}</Select.ItemText>
                <Select.ItemIndicator className="absolute right-2 text-primary-dark">
                  <Check className="size-4" aria-hidden="true" />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
