/** @type {import('tailwindcss').Config} */
// Colours are CSS variables (src/index.css) so every existing class — zinc-*,
// ink, brand-*, the status tints — follows the light / dark theme. The solid
// shades (400–900) of the status palettes stay fixed, so a red "Delete"
// button is the same red in both themes; their *text* use is lightened in dark
// mode by the darkText plugin below. See DESIGN.md.

const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const tints = (p) => ({ 50: v(`${p}-50`), 100: v(`${p}-100`), 200: v(`${p}-200`), 300: v(`${p}-300`) });

// Solid shades, unchanged from Tailwind's palette.
const SOLID = {
  red:     { 400: '#F87171', 500: '#EF4444', 600: '#DC2626', 700: '#B91C1C', 800: '#991B1B', 900: '#7F1D1D' },
  amber:   { 400: '#FBBF24', 500: '#F59E0B', 600: '#D97706', 700: '#B45309', 800: '#92400E', 900: '#78350F' },
  emerald: { 400: '#34D399', 500: '#10B981', 600: '#059669', 700: '#047857', 800: '#065F46', 900: '#064E3B' },
  violet:  { 400: '#A78BFA', 500: '#8B5CF6', 600: '#7C3AED', 700: '#6D28D9', 800: '#5B21B6', 900: '#4C1D95' },
  indigo:  { 400: '#818CF8', 500: '#6366F1', 600: '#4F46E5', 700: '#4338CA', 800: '#3730A3', 900: '#312E81' },
  rose:    { 400: '#FB7185', 500: '#F43F5E', 600: '#E11D48', 700: '#BE123C', 800: '#9F1239', 900: '#881337' },
  teal:    { 400: '#2DD4BF', 500: '#14B8A6', 600: '#0D9488', 700: '#0F766E', 800: '#115E59', 900: '#134E4A' },
  orange:  { 400: '#FB923C', 500: '#F97316', 600: '#EA580C', 700: '#C2410C', 800: '#9A3412', 900: '#7C2D12' },
  blue:    { 400: '#60A5FA', 500: '#3B82F6', 600: '#2563EB', 700: '#1D4ED8', 800: '#1E40AF', 900: '#1E3A8A' },
  brand:   { 400: '#60A5FA', 500: '#3B82F6', 600: '#2563EB', 700: '#1D4ED8', 800: '#1E40AF', 900: '#1E3A8A' },
};

// Text colours for dark mode: the solid shades are too dark to read on the
// dark background, so text-red-700 & co. switch to a light shade there.
const DARK_TEXT = {
  red:     { 500: '#F87171', 600: '#F87171', 700: '#FCA5A5', 800: '#FECACA', 900: '#FEE2E2' },
  amber:   { 500: '#FBBF24', 600: '#FBBF24', 700: '#FCD34D', 800: '#FDE68A', 900: '#FEF3C7' },
  emerald: { 500: '#34D399', 600: '#34D399', 700: '#6EE7B7', 800: '#A7F3D0', 900: '#D1FAE5' },
  violet:  { 500: '#A78BFA', 600: '#A78BFA', 700: '#C4B5FD', 800: '#DDD6FE', 900: '#EDE9FE' },
  indigo:  { 500: '#818CF8', 600: '#818CF8', 700: '#A5B4FC', 800: '#C7D2FE', 900: '#E0E7FF' },
  rose:    { 500: '#FB7185', 600: '#FB7185', 700: '#FDA4AF', 800: '#FECDD3', 900: '#FFE4E6' },
  teal:    { 500: '#2DD4BF', 600: '#2DD4BF', 700: '#5EEAD4', 800: '#99F6E4', 900: '#CCFBF1' },
  orange:  { 500: '#FB923C', 600: '#FB923C', 700: '#FDBA74', 800: '#FED7AA', 900: '#FFEDD5' },
  blue:    { 500: '#60A5FA', 600: '#60A5FA', 700: '#93C5FD', 800: '#BFDBFE', 900: '#DBEAFE' },
  brand:   { 500: '#60A5FA', 600: '#60A5FA', 700: '#93C5FD', 800: '#BFDBFE', 900: '#DBEAFE' },
};

const esc = (s) => s.replace(/([:/])/g, '\\$1');
function darkText({ addBase }) {
  const rules = {};
  for (const [p, shades] of Object.entries(DARK_TEXT)) {
    for (const [s, hex] of Object.entries(shades)) {
      const c = `text-${p}-${s}`;
      rules[`.dark .${c}, .dark .${esc('hover:' + c)}:hover, .dark .group:hover .${esc('group-hover:' + c)}`] = { color: hex };
    }
  }
  // White surfaces become the raised dark surface; `text-white` is untouched.
  rules[`.dark .bg-white, .dark .${esc('hover:bg-white')}:hover`] = { 'background-color': 'rgb(var(--raised))' };
  rules[`.dark .${esc('bg-white/80')}`] = { 'background-color': 'rgb(var(--bg) / 0.8)' };
  addBase(rules);
}

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Geist', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['"Geist Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      colors: {
        bg:      v('bg'),
        surface: v('surface'),
        raised:  v('raised'),
        line:    v('line'),
        tooltip: v('tooltip'),
        ink:     v('ink'),
        zinc: {
          25: v('zinc-25'), 50: v('zinc-50'), 100: v('zinc-100'), 150: v('zinc-150'), 200: v('zinc-200'),
          300: v('zinc-300'), 400: v('zinc-400'), 500: v('zinc-500'), 600: v('zinc-600'), 700: v('zinc-700'),
          800: v('zinc-800'), 900: v('zinc-900'), 950: v('zinc-950'),
        },
        ...Object.fromEntries(Object.entries(SOLID).map(([p, solid]) => [p, { ...tints(p), ...solid }])),
      },
      boxShadow: {
        card:    '0 0 #0000',
        cta:     '0 0 #0000',
        overlay: '0 8px 30px rgb(0 0 0 / 0.12), 0 2px 6px rgb(0 0 0 / 0.06)',
      },
      keyframes: {
        'fade-in':  { from: { opacity: '0' }, to: { opacity: '1' } },
        'pop-in':   { from: { opacity: '0', transform: 'translateY(4px) scale(.98)' }, to: { opacity: '1', transform: 'none' } },
        'slide-in-right': { from: { transform: 'translateX(100%)' }, to: { transform: 'none' } },
        'slide-in-left':  { from: { transform: 'translateX(-100%)' }, to: { transform: 'none' } },
      },
      animation: {
        'fade-in': 'fade-in 150ms ease-out',
        'pop-in':  'pop-in 150ms ease-out',
        'slide-in-right': 'slide-in-right 180ms ease-out',
        'slide-in-left':  'slide-in-left 180ms ease-out',
      },
    },
  },
  plugins: [darkText],
};
