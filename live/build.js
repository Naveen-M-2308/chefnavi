const path = require('node:path');
async function build() {
  const { build } = await import('vite');
  await build({ configFile:false, root:__dirname, envFile:false, esbuild:{jsx:'automatic'},
    build:{ outDir:path.resolve(__dirname,'../build/live'),emptyOutDir:true } });
}
build().catch(e=>{ console.error(e.message); process.exitCode=1; });
