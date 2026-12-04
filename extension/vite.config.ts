import { defineConfig } from 'vite';
export default defineConfig({base:'./', test:{environment:'jsdom'}, build:{rollupOptions:{input:{popup:'popup.html',editor:'editor.html',history:'history.html',settings:'settings.html'}}}});
