import react from '@vitejs/plugin-react'
import {resolve} from 'path'
// Student site:  npm run build        -> dist/        (no staff code inside)
// Staff site:    npm run build:staff  -> dist-staff/  (keep this private)
export default ({mode}) => ({
  plugins: [react()],
  server: {proxy: {'/api': 'http://127.0.0.1:8000'}},
  build: mode === 'staff'
    ? {outDir: 'dist-staff', rollupOptions: {input: resolve(__dirname, 'staff.html')}}
    : {outDir: 'dist'},
})
