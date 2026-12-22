import { defineConfig } from 'vite';

// Relative asset paths: itch.io serves the game from a sub-folder, not from the domain root.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 1000 } });
