export const defaults='-g -Wall -Wextra -Wfloat-equal -Werror -pedantic -std=c99'
export const validName=n=>/^[a-zA-Z_][a-zA-Z0-9_-]{0,48}\.[ch]$/.test(n)&&!['prog.c','cpad_limits.c'].includes(n)
export function flags(text){
 const list=text.trim().split(/\s+/).filter(Boolean)
 const bad=list.find(f=>!/^-(?:g[0-3]?|O[0-3sg]|W(?:no-)?[A-Za-z0-9-]+(?:=[\w-]+)?|pedantic(?:-errors)?|std=(?:gnu|c)(?:89|90|99|11|17|18|2x)|lm|pthread|D[A-Za-z_]\w*(?:=-?\w+)?|f(?:no-)?(?:signed-char|common|omit-frame-pointer)|w)$/.test(f))
 if(bad)throw Error('Недоступный ключ: '+bad)
 return list
}
const limits='#include <sys/resource.h>\n#include <unistd.h>\n'+
'__attribute__((constructor(101))) static void cpad_limits(void){\n'+
' const struct rlimit ram={134217728,134217728}, cpu={3,3};\n'+
' if(setrlimit(RLIMIT_AS,&ram)||setrlimit(RLIMIT_CPU,&cpu)) _exit(125);\n'+
' alarm(6);\n}\n'
export function request({files,options,stdin}){
 const names=Object.keys(files)
 if(!names.every(validName))throw Error('Недопустимое имя файла')
 const sources=names.filter(n=>n.endsWith('.c'))
 if(!sources.length)throw Error('Добавьте файл .c')
 const first=sources.shift()
 const args=flags(options)
 return {compiler:'gcc-13.2.0-c',code:'#line 1 "'+first+'"\n'+files[first]+'\n',
 codes:[{file:'cpad_limits.c',code:limits},...names.filter(n=>n!==first).map(file=>({file,code:files[file]+'\n'}))],
 'compiler-option-raw':[...args.filter(x=>x!=='-lm'),'cpad_limits.c',...sources,...args.filter(x=>x==='-lm')].join('\n'),stdin:stdin+'\n',save:false}
}
export async function run(project,signal){
 const body=JSON.stringify(request(project))
 if(new TextEncoder().encode(body).length>256*1024)throw Error('Проект превышает 256 КиБ')
 const res=await fetch('https://wandbox.org/api/compile.json',{method:'POST',body,signal,credentials:'omit',referrerPolicy:'no-referrer'})
 if(!res.ok)throw Error('Wandbox HTTP '+res.status)
 const r=await res.json()
 if(r.error)throw Error(r.error)
 return r
}
