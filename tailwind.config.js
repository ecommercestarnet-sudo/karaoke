/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        stage: {
          bg: '#09090B',
          card: '#111118',
          elevated: '#181824',
          border: '#27273A',
        },
        neon: {
          purple: '#A855F7',
          magenta: '#EC4899',
          cyan: '#06B6D4',
          amber: '#F59E0B',
          emerald: '#10B981',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'neon-purple': '0 0 24px -4px rgba(168, 85, 247, 0.45)',
        'neon-magenta': '0 0 24px -4px rgba(236, 72, 153, 0.45)',
        'neon-cyan': '0 0 24px -4px rgba(6, 182, 212, 0.45)',
      },
      keyframes: {
        'pulse-glow': {
          '0%, 100%': { opacity: '0.75', transform: 'scale(1)' },
          '50%': { opacity: '1', transform: 'scale(1.03)' },
        },
        'float-up': {
          '0%': { transform: 'translateY(0) scale(0.7)', opacity: '0' },
          '15%': { opacity: '1', transform: 'translateY(-40px) scale(1.15)' },
          '100%': { transform: 'translateY(-480px) scale(0.95)', opacity: '0' },
        },
      },
      animation: {
        'pulse-glow': 'pulse-glow 2.4s ease-in-out infinite',
        'float-up': 'float-up 3.4s cubic-bezier(0.22, 1, 0.36, 1) forwards',
      },
    },
  },
  plugins: [],
};
