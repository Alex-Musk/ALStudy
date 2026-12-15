/** @type {import('tailwindcss').Config} */
export default {
  content: [

    "./client/index.html",
    "./client/src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        uit: {
          bg: '#F2F7F4',
          sidebar: '#E3F4EC',
          card: '#FFFFFF',
          input: '#F6FBF8',
          border: '#C8DED0',
          text: '#0F291E',
          muted: '#3F5C4F',
          primary: '#1A7C58',
          hover: '#136345',
          ring: '#1A7C58',
        },
      },
      fontFamily: {
        sans: ['Playpen Sans Variable', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
