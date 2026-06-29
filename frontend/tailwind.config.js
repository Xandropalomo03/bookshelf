/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        display: ['"EB Garamond"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Amber/candlelight — vervangt het oude violet
        ink: {
          50:  '#fef9ee',
          100: '#fef3e2',
          200: '#fde2b0',
          300: '#fbc662',
          400: '#f5a832',
          500: '#e8a045',
          600: '#c97d2a',
          700: '#a05f1a',
          800: '#7a450f',
          900: '#4a2a07',
        },
        parchment: {
          50:  '#fdfaf4',
          100: '#faf4e8',
          200: '#f5eacc',
          300: '#edda9f',
          400: '#e3c56d',
          500: '#d4a843',
        },
        // Donker palet — iets warmer en meer paars-getint
        dark: {
          void:    '#0d0b17',
          deep:    '#14111f',
          surface: '#1c1829',
          card:    '#231f32',
          border:  '#2a2440',
          muted:   '#7a7499',
        },
      },
      animation: {
        'fade-in':  'fadeIn 0.25s ease',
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