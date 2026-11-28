import { defineConfig } from 'vite';

// Two pages on one server: the particle story (index.html) and the 3D viewer (viewer.html).
export default defineConfig({
  build: {
    rollupOptions: { input: { main: 'index.html', viewer: 'viewer.html' } },
    chunkSizeWarningLimit: 1500,
  },
  optimizeDeps: {
    // Prepare the viewer's lazy dependencies at server start, before a visitor opens it.
    include: ['three/addons/controls/OrbitControls.js', 'three/addons/environments/RoomEnvironment.js'],
  },
});
