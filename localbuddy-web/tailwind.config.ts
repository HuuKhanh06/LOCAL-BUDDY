import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx,js,jsx}'],
  theme: {
    extend: {
      colors: Object.fromEntries([
        'bg', 'surface', 'surface-soft', 'primary', 'primary-dark', 'accent',
        'accent-label', 'rating', 'heading', 'footer-bg', 'footer-text', 'footer-muted', 'footer-line', 'ink', 'muted', 'line', 'success', 'warning', 'danger',
      ].map(name => [name, `var(--${name})`])),
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      borderRadius: { card: 'var(--radius-card)', btn: 'var(--radius-btn)', modal: 'var(--radius-modal)' },
      boxShadow: { card: 'var(--shadow-card)', 'card-hover': 'var(--shadow-hover)', modal: 'var(--shadow-modal)' },
    },
  },
} satisfies Config;
