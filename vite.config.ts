import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative paths so the build works on itch.io or any subfolder
  server: { port: 5173 },
  build: { chunkSizeWarningLimit: 1500 }, // Excalibur alone is ~550 kB
});
