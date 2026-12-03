/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        // DRIP Official Identity Palette from original logo:
        // 1. Navy: #01275f (Official brand mark & lettering)
        // 2. Azure: #0982d8 (Water flow arc)
        // 3. Agri Green: #02502a (Field crop green)
        brand: {
          50: '#f0f5fc',
          100: '#e0ecf8',
          200: '#c5daf1',
          300: '#9bc1e7',
          400: '#6ca1db',
          500: '#0982d8', // Azure from water arc
          600: '#0d59a8', // Interactive blue
          700: '#084587',
          800: '#053468',
          900: '#01275f', // Deep Navy from DRIP original logo
          950: '#00183e',
        },
        navy: {
          50: '#f0f4fa',
          100: '#e2eaf4',
          200: '#c8d7eb',
          300: '#9ebcdd',
          400: '#6899cb',
          500: '#3b77b5',
          600: '#1d5698',
          700: '#0f407b',
          800: '#093264',
          900: '#01275f', // DRIP official navy
          950: '#00173b',
        },
        agri: {
          50: '#f0fdf5',
          100: '#dcfce8',
          200: '#bbf7cf',
          300: '#86efa6',
          400: '#34d375',
          500: '#16a34a',
          600: '#057a38',
          700: '#04672c',
          800: '#03592f',
          900: '#02502a', // Forest green from original logo mark
          950: '#013018',
        },
        gov: {
          50: '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          300: '#cbd5e1',
          400: '#94a3b8',
          500: '#64748b',
          600: '#475569',
          700: '#334155',
          800: '#1e293b',
          900: '#0f172a',
          950: '#020617',
        },
      },
      boxShadow: {
        'subtle': '0 1px 2px 0 rgba(1, 39, 95, 0.05)',
        'card': '0 1px 3px 0 rgba(1, 39, 95, 0.06), 0 1px 2px -1px rgba(1, 39, 95, 0.06)',
        'elevated': '0 4px 12px -2px rgba(1, 39, 95, 0.08), 0 2px 6px -1px rgba(1, 39, 95, 0.04)',
        'modal': '0 20px 40px -10px rgba(1, 39, 95, 0.25)',
      }
    },
  },
  plugins: [],
}
