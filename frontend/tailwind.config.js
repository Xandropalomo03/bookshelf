/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        display: ['"Crimson Pro"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: {
          100: '#ede9fe', 200: '#ddd6fe', 300: '#c4b5fd',
          400: '#a78bfa', 500: '#8b5cf6', 600: '#7c3aed',
          700: '#6d28d9', 800: '#5b21b6', 900: '#4c1d95',
        },
        parchment: {
          50: '#fdfaf4', 100: '#faf4e8', 200: '#f5eacc',
          300: '#edda9f', 400: '#e3c56d', 500: '#d4a843',
        },
        dark: {
          void: '#0a0912', deep: '#100e1d', surface: '#18152b',
          card: '#1f1c31', border: '#2c2844', muted: '#6b6888',
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.25s ease',
        'slide-up': 'slideUp 0.25s ease',
      },
      keyframes: {
        fadeIn:  { from: { opacity: '0' }, to: { opacity: '1' } },
        slideUp: { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
      },
    },
  },
  plugins: [],
}
