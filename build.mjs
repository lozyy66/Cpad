import {build} from 'esbuild'
await build({entryPoints:['app.js'],outfile:'docs/app.js',bundle:true,minify:true,legalComments:'eof'})
