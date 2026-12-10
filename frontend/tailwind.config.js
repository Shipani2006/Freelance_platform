/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#eef3f9', 100: '#d6e1ef', 200: '#aec3df', 300: '#7c9cc8', 400: '#4f76ad',
          500: '#2f5a94', 600: '#204677', 700: '#173761', 800: '#0f2a4a', 900: '#0a1d35', 950: '#061224',
        },
        accent: {
          50: '#ecfdf3', 100: '#d1fadf', 200: '#a6f4c5', 300: '#6ce9a6', 400: '#32d583',
          500: '#16a34a', 600: '#15803d', 700: '#166534', 800: '#14532d', 900: '#0f3d22',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,24,40,.05), 0 1px 3px rgba(16,24,40,.06)',
      },
    },
  },
  plugins: [],
};
