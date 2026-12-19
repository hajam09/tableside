import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';

const sourcePath = (directory: string): string =>
  fileURLToPath(new URL(`./src/${directory}`, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@config': sourcePath('config'),
      '@scenes': sourcePath('scenes'),
      '@entities': sourcePath('entities'),
      '@systems': sourcePath('systems'),
      '@data': sourcePath('data'),
      '@ui': sourcePath('ui'),
      '@utils': sourcePath('utils'),
      '@types': sourcePath('types'),
    },
  },
});
