export const defaults='-g -Wall -Wextra -Wfloat-equal -Werror -pedantic -std=c99'
export const validName=n=>/^[a-zA-Z_][a-zA-Z0-9_-]{0,48}\.[ch]$/.test(n)&&!['example.c'].includes(n)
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
 const args=flags(options)
 return {source:limits,files:names.map(filename=>({filename,contents:files[filename]+'\n'})),
 options:{userArguments:[...args.filter(x=>x!=='-lm'),...sources,...args.filter(x=>x==='-lm')].join(' '),
 compilerOptions:{executorRequest:true},executeParameters:{args:[],stdin:stdin && !stdin.endsWith('\n')?stdin+'\n':stdin},filters:{execute:true}}}
}
function output(entries=[]){
 return entries.map(x=>x.text).join('\n').replace(/\x1b\[[0-9;]*[A-Za-z]/g,'')
}
export async function run(project,signal){
 return execute(request(project),signal)
}
export async function execute(payload,signal){
 const body=JSON.stringify(payload)
 if(new TextEncoder().encode(body).length>256*1024)throw Error('Проект превышает 256 КиБ')
 const res=await fetch('https://godbolt.org/api/compiler/cg132/compile',{method:'POST',body,signal,credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json',Accept:'application/json'}})
 if(!res.ok)throw Error('Compiler Explorer HTTP '+res.status)
 const r=await res.json()
 if(r.error)throw Error(r.error)
 const build=r.buildResult||{}
 return {buildFailed:!!build.code,timedOut:r.timedOut,status:String(build.code||r.code),compiler_message:[output(build.stdout),output(build.stderr)].filter(Boolean).join('\n'),
 program_message:[output(r.stdout),output(r.stderr),r.truncated?'Вывод сокращён сервисом':'',r.timedOut?'Превышено время выполнения':''].filter(Boolean).join('\n')}
}

