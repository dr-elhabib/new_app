import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

const token = (name: string) => `hsl(var(${name}) / <alpha-value>)`;

export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-plex-arabic)', 'Tahoma', 'sans-serif'],
        display: ['var(--font-cairo)', 'Cairo', 'Tahoma', 'sans-serif'],
        arabic: ['var(--font-cairo)', 'Cairo', 'Tahoma', 'sans-serif'],
      },
      fontSize: {
        xs: ['12px', { lineHeight: '1.6' }],
        sm: ['13px', { lineHeight: '1.7' }],
        base: ['14px', { lineHeight: '1.7' }],
        lg: ['15px', { lineHeight: '1.6' }],
        xl: ['20px', { lineHeight: '1.5' }],
        '2xl': ['28px', { lineHeight: '1.35' }],
      },
      colors: {
        ocean: { DEFAULT: token('--ocean'), light: token('--ocean-light') },
        sky: token('--sky'),
        sand: token('--sand'),
        ink: token('--ink'),
        clay: token('--clay'),
        // Surfaces
        canvas: token('--canvas'),
        surface: {
          DEFAULT: token('--surface'),
          raised: token('--surface-2'),
          muted: token('--surface-muted'),
        },
        background: token('--background'),
        foreground: token('--foreground'),
        card: { DEFAULT: token('--card'), foreground: token('--card-foreground') },
        popover: { DEFAULT: token('--popover'), foreground: token('--popover-foreground') },
        muted: { DEFAULT: token('--muted'), foreground: token('--muted-foreground') },
        primary: {
          DEFAULT: token('--primary'),
          foreground: token('--primary-foreground'),
          hover: token('--primary-hover'),
          active: token('--primary-active'),
        },
        // Soft brand tint (Odoo "info/neutral highlight")
        tint: { DEFAULT: token('--brand-tint'), foreground: token('--brand-tint-foreground') },
        secondary: { DEFAULT: token('--secondary'), foreground: token('--secondary-foreground') },
        accent: { DEFAULT: token('--accent'), foreground: token('--accent-foreground') },
        // Text hierarchy — use as text-fg, text-fg-secondary, text-fg-muted, text-fg-disabled
        fg: {
          DEFAULT: token('--text-primary'),
          secondary: token('--text-secondary'),
          muted: token('--text-muted'),
          disabled: token('--text-disabled'),
        },
        destructive: {
          DEFAULT: token('--destructive'),
          foreground: token('--destructive-foreground'),
        },
        // Semantic families: `.bg` surface, `.foreground` text, `.solid`/DEFAULT accent
        success: {
          DEFAULT: token('--success'),
          bg: token('--success-bg'),
          foreground: token('--success-foreground'),
          solid: token('--success'),
        },
        info: {
          DEFAULT: token('--info'),
          bg: token('--info-bg'),
          foreground: token('--info-foreground'),
          solid: token('--info'),
        },
        warning: {
          DEFAULT: token('--warning'),
          bg: token('--warning-bg'),
          foreground: token('--warning-foreground'),
          solid: token('--warning'),
        },
        danger: {
          DEFAULT: token('--danger'),
          bg: token('--danger-bg'),
          foreground: token('--danger-foreground'),
          solid: token('--danger'),
        },
        border: { DEFAULT: token('--border'), subtle: token('--border-subtle') },
        input: { DEFAULT: token('--input'), hover: token('--input-hover') },
        ring: token('--ring'),
        chevron: {
          active: token('--chevron-active'),
          done: token('--chevron-done'),
          todo: token('--chevron-todo'),
        },
        brand: {
          DEFAULT: token('--primary'),
          dark: '#082F49',
          light: token('--ocean-light'),
        },
        slate: {
          50: '#FAF7F2',
          100: '#F5F0E8',
          200: '#E7E0D4',
          300: '#D6CCBC',
          400: '#A8A29E',
          500: '#78716C',
          600: '#57534E',
          700: '#44403C',
          800: '#292524',
          900: '#1C1917',
          950: '#0C0A09',
        },
      },
      // Elevation (spec §1.3)
      boxShadow: {
        card: '0 1px 3px rgba(15, 23, 42, 0.05)',
        dropdown: '0 10px 25px rgba(15, 23, 42, 0.10)',
        modal: '0 20px 50px rgba(15, 23, 42, 0.18)',
      },
      // Z-index layers (spec §1.3)
      zIndex: {
        header: '20',
        sidebar: '30',
        dropdown: '40',
        modal: '50',
        palette: '60',
        toast: '70',
      },
    },
  },
  plugins: [animate],
} satisfies Config;
