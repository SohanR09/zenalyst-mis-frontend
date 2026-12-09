/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'], display: ['"Space Grotesk"', 'Inter', 'sans-serif'], mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'] },
      colors: {
        ink: '#0b0b10',
        brand: { DEFAULT: '#00a862', soft: '#eafaf2', dark: '#00824c' },
        sap: { DEFAULT: '#3557d6', soft: '#eef1fd' },
        tally: { DEFAULT: '#c2410c', soft: '#fff2ea' },
        bank: { DEFAULT: '#0b7c86', soft: '#e7f6f7' },
      },
    },
  },
  plugins: [],
};
