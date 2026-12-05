import { defineConfig, loadEnv } from 'vite';
import { createImageHandler } from './server/images.mjs';

// base './' keeps dist/ portable (sub-path hosting and file:// inspection)
export default defineConfig(({mode})=>({
  plugins:[{name:'blueprint-image-api',
    configureServer(server){server.middlewares.use(createImageHandler({getConfig:()=>({...loadEnv(mode,process.cwd(),''),...process.env})}));},
    configurePreviewServer(server){server.middlewares.use(createImageHandler({getConfig:()=>({...loadEnv(mode,process.cwd(),''),...process.env})}));}
  }],
  server:{host:'127.0.0.1'},
  base: './',
  build: { target: 'es2022', outDir: 'dist',rollupOptions:{input:{home:'index.html',studio:'studio.html',gallery:'paper-people.html',heritage:'heritage.html'}} },
}));
