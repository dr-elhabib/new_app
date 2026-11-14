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
        arabic: ['Cairo', 'Tahoma', 'sans-serif'],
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
        background: token('--background'),
        foreground: token('--foreground'),
        card: { DEFAULT: token('--card'), foreground: token('--card-foreground') },
        muted: { DEFAULT: token('--muted'), foreground: token('--muted-foreground') },
        primary: { DEFAULT: token('--primary'), foreground: token('--primary-foreground') },
        secondary: { DEFAULT: token('--secondary'), foreground: token('--secondary-foreground') },
        accent: { DEFAULT: token('--accent'), foreground: token('--accent-foreground') },
        destructive: {
          DEFAULT: token('--destructive'),
          foreground: token('--destructive-foreground'),
        },
        success: token('--success'),
        warning: token('--warning'),
        border: token('--border'),
        input: token('--input'),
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
    },
  },
  plugins: [animate],
} satisfies Config;
