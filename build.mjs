import {build} from 'esbuild'
await build({entryPoints:['app.js'],outfile:'docs/app.js',bundle:true,loader:{'.c':'text'},minify:true,legalComments:'eof'})


