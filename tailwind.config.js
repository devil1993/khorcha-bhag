/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // "Alpona"-inspired palette: terracotta, turmeric, deep teal, ink
        brand: {
          50: '#f0fdfa',
          100: '#ccfbf1',
          200: '#99f6e4',
          300: '#5eead4',
          400: '#2dd4bf',
          500: '#14b8a6',
          600: '#0d9488',
          700: '#0f766e',
          800: '#115e59',
          900: '#134e4a',
        },
        turmeric: {
          50: '#fffbeb',
          100: '#fef3c7',
          200: '#fde68a',
          300: '#fcd34d',
          400: '#fbbf24',
          500: '#f59e0b',
          600: '#d97706',
        },
        terracotta: {
          400: '#f97362',
          500: '#ef5a48',
          600: '#dc4332',
        },
        ink: '#1c1917',
        parchment: '#fffaf2',
      },
      fontFamily: {
        display: ['"Baloo Da 2"', 'system-ui', 'sans-serif'],
        body: ['"Hind Siliguri"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 10px 40px -12px rgba(15, 118, 110, 0.25)',
        lift: '0 20px 60px -20px rgba(28, 25, 23, 0.35)',
      },
      backgroundImage: {
        'alpona-grid':
          'radial-gradient(circle at 1px 1px, rgba(15,118,110,0.12) 1px, transparent 0)',
      },
    },
  },
  plugins: [],
};
