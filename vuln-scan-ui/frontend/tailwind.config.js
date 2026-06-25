/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50:  '#f0f4ff',
          100: '#dde6fd',
          200: '#c3d2fb',
          300: '#9ab3f8',
          400: '#6b8cf3',
          500: '#4a6fee',
          600: '#3353e3',
          700: '#2a41cf',
          800: '#2736a8',
          900: '#253285',
        },
      },
    },
  },
  plugins: [],
}
