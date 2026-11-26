/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Inter Variable"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'] },
      colors: {
        brand: { 50: '#eef2ff', 100: '#e0e7ff', 200: '#c7d2fe', 500: '#6366f1', 600: '#4f46e5', 700: '#4338ca', 900: '#312e81' },
      },
      boxShadow: { card: '0 1px 2px rgb(15 23 42 / 0.05), 0 4px 16px rgb(15 23 42 / 0.04)' },
      keyframes: {
        'fade-up': { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'none' } },
        pop: { '0%': { opacity: 0, transform: 'scale(.9)' }, '60%': { transform: 'scale(1.03)' }, '100%': { opacity: 1, transform: 'scale(1)' } },
        draw: { to: { strokeDashoffset: 0 } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        grow: { from: { width: '0%' } },
      },
      animation: {
        'fade-up': 'fade-up .35s ease-out both',
        pop: 'pop .4s cubic-bezier(.2,.8,.2,1) both',
        draw: 'draw .5s .25s ease-out forwards',
        shimmer: 'shimmer 1.4s infinite',
        grow: 'grow .8s ease-out',
      },
    },
  },
  plugins: [],
};
