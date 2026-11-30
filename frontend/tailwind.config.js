/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0f2fa',
          100: '#e0e5f2',
          200: '#c9d2e3',
          300: '#aebfcf',
          400: '#8ea9b8',
          500: '#6f8da3',
          600: '#4f6b84',
          700: '#334e68',
          800: '#243b53',
          900: '#0f172a',
          950: '#080c14',
        },
        secondary: {
          50: '#eef4ff',
          100: '#dbe7ff',
          200: '#c1d5ff',
          300: '#a0c0ff',
          400: '#76a3ff',
          500: '#4d7cff',
          600: '#2a5eff',
          700: '#1e4ed8',
          800: '#163eaa',
          900: '#0f3190',
        },
        accent: {
          50: '#fdf9ec',
          100: '#faf0cf',
          200: '#f3df9d',
          300: '#e9c968',
          400: '#ddb447',
          500: '#c99b2e',
          600: '#a87c24',
          700: '#855e20',
          800: '#6b4b20',
          900: '#5a3f1f',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}