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
        // Neutral text scale, slightly cooled towards the navy brand
        ink: {
          300: '#a3adbd', 400: '#7c879a', 500: '#5b6678', 600: '#424c5d', 700: '#2b3445', 800: '#1b2433', 900: '#0f1726',
        },
        paper: '#f5f7fa',
        line: '#e3e8ef',
      },
      fontFamily: {
        sans: ['"Instrument Sans"', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Bricolage Grotesque"', '"Instrument Sans"', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        // Display scale (ratio ~1.25) used for headings
        'display-sm': ['1.75rem', { lineHeight: '2.15rem', letterSpacing: '-0.02em' }],
        'display-md': ['2.25rem', { lineHeight: '2.6rem', letterSpacing: '-0.025em' }],
        'display-lg': ['3rem', { lineHeight: '3.3rem', letterSpacing: '-0.03em' }],
        'display-xl': ['3.75rem', { lineHeight: '4rem', letterSpacing: '-0.035em' }],
      },
      boxShadow: {
        card: '0 1px 2px rgba(15,42,74,.04), 0 1px 3px rgba(15,42,74,.06)',
        lift: '0 2px 4px rgba(15,42,74,.04), 0 12px 24px -6px rgba(15,42,74,.12)',
        pop: '0 20px 40px -12px rgba(6,18,36,.35)',
      },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        'fade-in': { from: { opacity: 0, transform: 'translateY(4px)' }, to: { opacity: 1, transform: 'none' } },
        'scale-in': { from: { opacity: 0, transform: 'scale(.97)' }, to: { opacity: 1, transform: 'none' } },
        'slide-in-left': { from: { transform: 'translateX(-100%)' }, to: { transform: 'none' } },
        pulse_dot: { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.35 } },
        // Motion used by the home hero and the auth side panel (freelance-themed)
        rise: { from: { opacity: 0, transform: 'translateY(14px)' }, to: { opacity: 1, transform: 'none' } },
        'slide-in-right': { from: { opacity: 0, transform: 'translateX(18px)' }, to: { opacity: 1, transform: 'none' } },
        'word-in': { from: { opacity: 0, transform: 'translateY(60%)' }, to: { opacity: 1, transform: 'none' } },
        'toast-in': { from: { opacity: 0, transform: 'translateY(10px) scale(.96)' }, to: { opacity: 1, transform: 'none' } },
        pop: { '0%': { transform: 'scale(.4)', opacity: 0 }, '60%': { transform: 'scale(1.15)', opacity: 1 }, '100%': { transform: 'scale(1)' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-10px)' } },
        'grid-pan': { from: { backgroundPosition: '0 0' }, to: { backgroundPosition: '44px 44px' } },
        glow: { '0%,100%': { opacity: 0.55, transform: 'scale(1)' }, '50%': { opacity: 1, transform: 'scale(1.08)' } },
        caret: { '0%,100%': { opacity: 1 }, '50%': { opacity: 0 } },
      },
      animation: {
        shimmer: 'shimmer 1.4s infinite',
        'fade-in': 'fade-in .2s ease-out',
        'scale-in': 'scale-in .18s ease-out',
        'slide-in-left': 'slide-in-left .22s ease-out',
        'pulse-dot': 'pulse_dot 1.6s ease-in-out infinite',
        rise: 'rise .55s cubic-bezier(.2,.7,.2,1) both',
        'slide-in-right': 'slide-in-right .45s cubic-bezier(.2,.7,.2,1) both',
        'word-in': 'word-in .4s cubic-bezier(.2,.7,.2,1) both',
        'toast-in': 'toast-in .4s cubic-bezier(.2,.7,.2,1) both',
        pop: 'pop .45s cubic-bezier(.2,.7,.2,1) both',
        float: 'float 6s ease-in-out infinite',
        'grid-pan': 'grid-pan 14s linear infinite',
        glow: 'glow 7s ease-in-out infinite',
        caret: 'caret 1s step-end infinite',
      },
    },
  },
  plugins: [],
};
