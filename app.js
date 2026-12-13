import {basicSetup,EditorView} from 'codemirror'
import {EditorState} from '@codemirror/state'
import {cpp} from '@codemirror/lang-cpp'
import {indentUnit} from '@codemirror/language'
import {keymap} from '@codemirror/view'
import {indentWithTab,undo,redo} from '@codemirror/commands'
import {oneDark} from '@codemirror/theme-one-dark'
import {createIcons,Play,Plus,ChevronDown,SlidersHorizontal,Terminal,Undo2,Redo2} from 'lucide'
import {zipSync,strToU8} from 'fflate'
import {defaults,validName,flags,run} from './runner.mjs'
const $=s=>document.querySelector(s)
createIcons({icons:{Play,Plus,ChevronDown,SlidersHorizontal,Terminal,Undo2,Redo2}})
const tg=()=>{
 const a=window.Telegram?.WebApp
 if(!a||a.platform==='unknown')return
 a.ready();a.expand()
 if(a.isVersionAtLeast('6.9')){a.setHeaderColor('#14171e');a.setBackgroundColor('#101218')}
 if(a.isVersionAtLeast('7.7'))a.disableVerticalSwipes()
}
window.addEventListener('load',tg)
const make=name=>({name,active:'main.c',files:{'main.c':`#include <stdio.h>

int main(void) {
    printf("Hello, Cpad!\\n");
    return 0;
}`},options:defaults,stdin:''})
let db={list:[make('Мой проект')],index:0}
try{db=JSON.parse(localStorage.getItem('cpad1'))||db}catch{}
let p=db.list[db.index],states=new Map(),view,controller
const stdin=$('#stdin'),log=$('#log'),status=$('#status'),dlg=$('dialog')
function save(){
 if(task && p.source!==p.files["main.c"]){
   p.started=true
   p.solved=false
   p.source=p.files["main.c"]
   p.report=null
   log.textContent=status.textContent=""
 }
 try{localStorage.setItem('cpad1',JSON.stringify(db));$('#saved').textContent='✓ Сохранено на устройстве'}
 catch{$('#saved').textContent='Не сохранено · скачайте ZIP'}
}
const extensions=[basicSetup,cpp(),oneDark,indentUnit.of('    '),EditorState.tabSize.of(4),keymap.of([indentWithTab]),EditorView.lineWrapping,
EditorView.contentAttributes.of({autocapitalize:'off',autocomplete:'off',autocorrect:'off',spellcheck:'false','aria-label':'Редактор C'}),
EditorView.theme({'&':{backgroundColor:'#101218'},'.cm-gutters':{backgroundColor:'#101218',color:'#606b80',border:'none'},'.cm-activeLine,.cm-activeLineGutter':{backgroundColor:'#1b202b'}}),
EditorView.updateListener.of(u=>{if(u.docChanged){p.files[p.active]=u.state.doc.toString();save()}})]
function button(container,label,fn,cls=''){
 const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.onclick=fn;$(container).append(b);return b
}
function openFile(name){
 if(view&&p.active in p.files)states.set(p.active,view.state)
 p.active=name
 const state=states.get(name)||EditorState.create({doc:p.files[name],extensions})
 if(view)view.setState(state)
 else view=new EditorView({state,parent:$('#editor')})
 $('#tabs').replaceChildren()
 for(const n of Object.keys(p.files)){
  const b=button('#tabs',n,()=>n===p.active?fileDialog(n):openFile(n),n.endsWith('.h')?'h':'')
  if(n===name){b.classList.add('active');b.title='Переименовать или удалить'}
 }
 const t=$('#tabs'),b=$('#tabs .active');t.scrollLeft=b.offsetLeft-t.offsetLeft-10
 save()
}
function load(i,exercise=null){
 controller?.abort();controller=null;$('#run span').textContent='Запуск'
 if(!exercise)db.index=i
 p=exercise||db.list[i];states.clear();view?.destroy();view=null
 $('#title').textContent=p.name;stdin.value=p.stdin;stdin.oninput()
 log.textContent=status.textContent='';show(false);standard();openFile(p.active)
}
function standard(){$('#std').textContent=(p.options.match(/-std=(\w+)/g)?.pop()?.slice(5)||'default').toUpperCase()}
function close(){dlg.close()}
function modal(title,html,submit,label='Готово'){
 $('h2').textContent=title;$('#fields').innerHTML=html;$('#err').textContent='';$('#actions').replaceChildren()
 button('#actions','Отмена',close)
 if(submit)button('#actions',label,()=>$('form').requestSubmit(),'primary')
 $('form').onsubmit=e=>{e.preventDefault();try{submit?.($('#fields input,#fields textarea')?.value.trim());close()}catch(e){$('#err').textContent=e.message}}
 if(!dlg.open)dlg.showModal()
}
function remove(label,fn){
 const b=button('#actions','Удалить',()=>modal('Удалить «'+label+'»?','<p>Отменить удаление нельзя.</p>',fn,'Удалить'),'danger')
 $('#actions').prepend(b)
}
function fileDialog(old){
 modal(old?'Файл':'Новый файл','<input placeholder="math.c или math.h" autocapitalize="off" spellcheck="false" required>',n=>{
  if(!validName(n))throw Error('Укажите имя на латинице с расширением .c или .h. Имя example.c занято.')
  if(n===old)return
  if(n in p.files)throw Error('Файл уже существует')
  p.files[n]=old?p.files[old]:''
  if(old){delete p.files[old];states.delete(old)}
  openFile(n)
 })
 $('input').value=old||'';$('input').select()
 if(old&&Object.keys(p.files).length>1)remove(old,()=>{delete p.files[old];states.delete(old);openFile(Object.keys(p.files)[0])})
}
$('#add').onclick=()=>fileDialog()
function projectDialog(edit){
 modal(edit?'Название проекта':'Новый проект','<input required maxlength="45" placeholder="Название">',n=>{
  if(!n||db.list.some(q=>q.name===n&&(!edit||q!==p)))throw Error('Введите уникальное название')
  if(edit){p.name=n;$('#title').textContent=n;save()}else load(db.list.push(make(n))-1)
 })
 if(edit){$('input').value=p.name;$('input').select()
 if(db.list.length>1)remove(p.name,()=>{db.list.splice(db.index,1);load(0)})}
}
$('#projects').onclick=()=>{
 modal('Проекты','<p>Автосохранение в этом браузере. Перед очисткой данных скачайте копию.</p>')
 db.list.forEach((q,i)=>button('#fields',(q===p?'✓  ':'')+q.name,()=>{close();if(q!==p)load(i)}))
 button('#fields','＋ Новый проект',()=>projectDialog(false))
 button('#fields','Переименовать проект'+(db.list.length>1?' или удалить':''),()=>projectDialog(true))
 button('#fields','Скачать ZIP',()=>{
 const data=zipSync(Object.fromEntries(Object.entries(p.files).map(([n,c])=>[n,strToU8(c)])))
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/zip'}));a.download='Cpad.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 })
}
$('#settings').onclick=()=>{
 modal('Настройки GCC','<label>Ключи компиляции<textarea rows="4" autocapitalize="off" spellcheck="false"></textarea></label><p>Например, -O2, -lm, -std=c11. Флаги применяются ко всем файлам .c.</p><p>Код и ввод передаются в Compiler Explorer. Не отправляйте секреты. Для программы заданы 128 МиБ, 3 с CPU и таймер 6 с.</p>',v=>{flags(v);p.options=v;standard();save()},'Применить')
 $('dialog textarea').value=p.options
 button('#fields','Вернуть стандартные ключи',()=>$('dialog textarea').value=defaults)
}
function show(input){
 $('aside').classList.remove('closed');stdin.hidden=!input;log.hidden=input
 $('#out').classList.toggle('active',!input);$('#in').classList.toggle('active',input)
}
$('#out').onclick=()=>show(false);$('#in').onclick=()=>{show(true);stdin.focus()}
$('#fold').onclick=()=>$('aside').classList.toggle('closed')
stdin.oninput=()=>{p.stdin=stdin.value;$('#dot').textContent=p.stdin?'•':'';save()}
function updateSize(){
 const v=window.visualViewport
 if(!v)return
 document.body.style.height=v.height+'px'
 const keyboard=v.height<window.innerHeight-100
 document.body.classList.toggle('typing',keyboard&&view?.hasFocus)
 document.body.classList.toggle('input',keyboard&&document.activeElement===stdin)
}
visualViewport?.addEventListener('resize',updateSize)
for(const event of ['focusin','focusout'])document.addEventListener(event,()=>setTimeout(updateSize,30))
for(const key of ['⇥','{','}','(',')',';','=','"','#','<','>','[',']','&','*','%','\\','/','+','-','_',':','\'','|','!','~','^',',','?']){
 button('#bar',key,()=>{view.dispatch(view.state.replaceSelection(key==='⇥'?'    ':key),{scrollIntoView:true});view.focus()})
}
$('#bar').onmousedown=e=>e.preventDefault()
$('#undo').onclick=()=>{undo(view);view.focus()};$('#redo').onclick=()=>{redo(view);view.focus()}
$('#run').onclick=async()=>{
 if(controller){controller.abort();return}
 if(task)return checkTask()
 if(!db.ceConsent){modal('Запуск через Compiler Explorer','<p>Исходные файлы, флаги и ввод отправляются в публичный сервис Compiler Explorer для компиляции и выполнения. Не вводите секреты. Сервис может кэшировать результат.</p>',()=>{db.ceConsent=true;save();setTimeout(()=>$('#run').click(),0)},'Запустить');return}
 document.activeElement.blur();show(false)
 const c=controller=new AbortController(),timer=setTimeout(()=>c.abort('timeout'),55000)
 $('#run span').textContent='Стоп';status.textContent='Сборка…';status.className='';log.textContent='Ожидание GCC…'
 const snapshot=structuredClone(p)
 try{
 const r=await run(snapshot,c.signal)
 if(controller!==c)return
 const ok=r.status==='0'&&!r.signal
 status.className=ok?'':'bad';status.textContent=ok?'Код 0':r.signal?'Сигнал':'Код '+(r.status||'?')
 log.textContent=[r.compiler_message,r.program_message,r.signal,({'142':'Таймер 6 с (SIGALRM)','137':'SIGKILL · возможен лимит CPU'})[r.status]].filter(Boolean).join('\n')||(ok?'Программа завершена без вывода.':'Нет вывода')
 }catch(e){if(controller===c){status.className='bad';status.textContent='Остановлено';log.textContent=c.signal.aborted?(c.signal.reason==='timeout'?'Compiler Explorer не ответил за 55 с.':'Ожидание отменено. Сервер завершит выполнение по своим лимитам.'):e.message}}
 finally{clearTimeout(timer);if(controller===c){controller=null;$('#run span').textContent='Запуск'}$('article').scrollTop=0}
}






import tasks from './tasks.json'
import bank from './bank.json'
import harness from './batch.c'
import {grade} from './grade.mjs'

let task=null
db.exercises??={}
const catalog=$('#catalog')
const kind=$('#kind')
const starter='#include <stdio.h>\n\nint main(void) {\n    \n    return 0;\n}'
function screen(mode){
 controller?.abort()
 controller=null
 task=null
 document.body.classList.toggle('exercise',mode==='task')
 document.body.classList.toggle('listing',mode==='list')
 catalog.hidden=mode!=='list'
 $('#compiler').classList.toggle('chosen',mode==='compiler')
 $('#practice').classList.toggle('chosen',mode!=='compiler')
 $('#run span').textContent=mode==='task'?'Проверить':'Запуск'
 $('#description').hidden=true
 $('#description').textContent=''
}
function listTasks(){
 screen('list')
 $('#list').replaceChildren()
 let solved=0
 for(const item of tasks){
   const draft=db.exercises[item.id]
   const label=draft?.solved?'Решено':draft?.started?'В процессе':'Не начато'
   if(draft?.solved)solved++
   const row=button('#list','',()=>openTask(item),draft?.solved?'done':'')
   const name=document.createElement('span')
   name.textContent=item.id+'. '+item.title
   const progress=document.createElement('small')
   progress.textContent=label
   row.append(name,progress)
 }
 $('#count').textContent=solved+' / '+tasks.length
}
function openTask(item){
 screen('task')
 task=item
 const draft=db.exercises[item.id]??={
   ...make(item.title),files:{'main.c':starter},source:starter
 }
 load(db.index,draft)
 $('#run span').textContent='Проверить'
 $('#statement').textContent=item.id+'. '+item.title+'  ▾'
 $('#description').textContent=[item.body,item.difference?'Расхождение. '+item.difference:'',
 item.rule?'В проверке выбрана версия с фото. '+item.rule+' Подтверждения преподавателя нет.':'',
 'Используйте input.txt и output.txt. Соседи и подмножества определяются по исходному массиву. Приняты 32-битный дополнительный код и усечение к нулю.',
 'GCC · '+defaults+' -lm'].filter(Boolean).join('\n\n')
 $('#description').hidden=draft.started===true
 renderReport()
}
$('#statement').onclick=()=>{
 const box=$('#description')
 box.hidden=!box.hidden
 $('#statement').textContent=task.id+'. '+task.title+(box.hidden?'  ▾':'  ▴')
}
$('#compiler').onclick=()=>{
 if(!task&&catalog.hidden)return
 screen('compiler')
 load(db.index)
}
$('#practice').onclick=$('#back').onclick=listTasks
kind.onchange=()=>{if(!controller)renderReport()}
function renderReport(){
 const report=p.report
 status.textContent=log.textContent=''
 if(!report){
   log.textContent='Проверка через Compiler Explorer · '+bank[task.id].length+' тестов'
   return
 }
 status.className=report.status==='Accepted'?'':'bad'
 status.textContent=report.passed+'/'+report.total
 const lines=[report.status==='Compilation Error'?'Ошибка компиляции · Compilation Error':report.status]
 if(report.messages)lines.push(report.messages)
 const first=report.first
 if(first&&kind.selectedIndex===0&&report.training){
   const {test,number,text,code}=first
   lines.push('Тест '+number+' · '+test.description,'input.txt\n'+(test.data||'Пустой файл'),
     test.answer?'Ожидалось в output.txt · код 0\n'+test.answer.join(' '):'Ожидался отрицательный код main()',
     'Получено · '+(code<0?'сигнал '+(-code):'код '+code)+'\n'+(text||'Пустой файл'))
 }
 log.textContent=lines.join('\n\n')
}
async function checkTask(){
 if(!db.ceConsent){
   modal('Проверка через Compiler Explorer','<p>Код отправляется в публичный сервис Compiler Explorer. Сервис может кэшировать результат. Не вводите секреты.</p>',()=>{
     db.ceConsent=true
     save()
     setTimeout(()=>$('#run').click(),0)
   },'Проверить')
   return
 }
 document.activeElement.blur()
 $('#description').hidden=true
 show(false)
 const control=controller=new AbortController()
 const timer=setTimeout(()=>control.abort('timeout'),55000)
 const source=p.source
 const training=kind.selectedIndex===0
 p.started=true
 save()
 $('#run span').textContent='Стоп'
 status.textContent=''
 log.textContent='Сборка и проверка…'
 try{
   const report=await grade(source,bank[task.id],harness,control.signal)
   if(control!==controller||source!==p.source)return
   if(!training)delete report.first
   p.report={...report,training}
   p.solved=report.status==='Accepted'
   save()
   renderReport()
 }catch(error){
   if(control===controller)log.textContent=control.signal.aborted?'Ожидание остановлено':error.message
 }finally{
   clearTimeout(timer)
   if(control===controller){
     controller=null
     $('#run span').textContent='Проверить'
     $('article').scrollTop=0
   }
 }
}
load(db.index)

