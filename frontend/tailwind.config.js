/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50:'#eef6ff',100:'#d9ecff',200:'#b3d7ff',300:'#78b7ff',400:'#4198ee',
          500:'#1266b5',600:'#08498c',700:'#073b76',800:'#062f60',900:'#05274d'
        },
        mineral: {
          clay:      '#d97706',
          iron:      '#dc2626',
          carbonate: '#2563eb',
          sulfate:   '#7c3aed',
          silicate:  '#059669',
        }
      },
      // Light workspace: neutral utility roles for existing analysis components.
      backgroundColor: {
        slate: {950:'#edf1f5',900:'#f7f9fc',800:'#ffffff',700:'#dbe4ee',600:'#bccbda',500:'#748ba3'},
        brand: {900:'#cbe3ff',800:'#bddcff',700:'#a8cefa'},
        emerald:{900:'#b9f1dc',800:'#bbf0dc'},amber:{900:'#ffe19b'},red:{900:'#fecaca'}
      },
      borderColor: {slate:{900:'#dde5ef',800:'#cdd8e5',700:'#bdccdb',600:'#8ba0b7'}},
      textColor: {
        slate:{50:'#0c2442',100:'#102844',200:'#193750',300:'#29445f',400:'#3e556c',500:'#4e6175',600:'#526477'},
        brand:{200:'#073669',300:'#07447e',400:'#0b539a'},
        emerald:{200:'#064e3b',300:'#005842',400:'#00674f'},amber:{200:'#653b00',300:'#744400',400:'#895100'},
        sky:{300:'#075985',400:'#075985'},cyan:{300:'#0e6171',400:'#0e6171'},blue:{300:'#154882',400:'#164b93'},
        violet:{300:'#54328a',400:'#5c3891'},red:{300:'#922426',400:'#ae2228'},indigo:{400:'#344e90'}
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace']
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4,0,0.6,1) infinite',
        'spin-slow': 'spin 3s linear infinite'
      }
    }
  },
  plugins: []
};
