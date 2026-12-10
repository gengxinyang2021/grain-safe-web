import type { Config } from 'tailwindcss'

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#2563EB',
          hover: '#3B82F6',
          indicator: '#38BDF8',
          deep: '#1D4ED8'
        },
        cockpit: {
          bg: '#070D19',
          surface: '#0E172A',
          panel: '#14213D',
          elevated: '#1B2C4E',
          border: '#283E63',
          accent: '#38BDF8'
        },
        admin: {
          bg: '#F5F7FA',
          surface: '#FFFFFF',
          border: '#E2E8F0'
        },
        risk: {
          critical: '#EF4444',
          high: '#F97316',
          medium: '#EAB308',
          low: '#3B82F6',
          normal: '#22C55E',
          offline: '#6B7280'
        }
      },
      fontFamily: {
        sans: [
          '"PingFang SC"',
          '"Microsoft YaHei"',
          '"Noto Sans SC"',
          'Inter',
          'system-ui',
          '-apple-system',
          'sans-serif'
        ],
        mono: ['"JetBrains Mono"', '"Fira Code"', 'Consolas', 'monospace']
      }
    }
  },
  plugins: []
} satisfies Config
