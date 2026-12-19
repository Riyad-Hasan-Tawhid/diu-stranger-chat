/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './hooks/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f5f1ff',
          100: '#ebe3ff',
          200: '#d6c7ff',
          300: '#b9a0ff',
          400: '#9b78fb',
          500: '#8257f0',
          600: '#6d3fdc',
          700: '#5a31b8',
          800: '#472890',
          900: '#2f1a61',
        },
        lime: { brand: '#c6ee5a' },
      },
      fontFamily: {
        sans: ['ui-rounded', '"SF Pro Rounded"', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      keyframes: {
        ripple: {
          '0%': { transform: 'scale(0.6)', opacity: '0.55' },
          '100%': { transform: 'scale(1.9)', opacity: '0' },
        },
        floaty: {
          '0%,100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        pop: {
          '0%': { transform: 'translateY(6px) scale(0.97)', opacity: '0' },
          '100%': { transform: 'translateY(0) scale(1)', opacity: '1' },
        },
        dot: {
          '0%,80%,100%': { transform: 'translateY(0)', opacity: '0.4' },
          '40%': { transform: 'translateY(-3px)', opacity: '1' },
        },
      },
      animation: {
        ripple: 'ripple 2.4s ease-out infinite',
        floaty: 'floaty 5s ease-in-out infinite',
        pop: 'pop 0.18s ease-out both',
        dot: 'dot 1.2s infinite',
      },
    },
  },
  plugins: [],
};
