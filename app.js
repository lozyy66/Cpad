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
function load(i){
 controller?.abort();controller=null
 db.index=i;p=db.list[i];states.clear();view?.destroy();view=null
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
  if(!validName(n))throw Error('Укажите имя на латинице с расширением .c или .h. Имена prog.c и cpad_limits.c заняты.')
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
 modal('Настройки GCC','<label>Ключи компиляции<textarea rows="4" autocapitalize="off" spellcheck="false"></textarea></label><p>Например, -O2, -lm, -std=c11. Флаги применяются ко всем файлам .c.</p><p>Код и ввод передаются в Wandbox. Не отправляйте секреты. Для программы заданы 128 МиБ, 3 с CPU и таймер 6 с.</p>',v=>{flags(v);p.options=v;standard();save()},'Применить')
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
 if(!db.consent){modal('Запуск через Wandbox','<p>Исходные файлы, флаги и ввод отправляются в публичный сервис Wandbox для компиляции и выполнения. Не вводите секреты. Публикация кода по ссылке отключена.</p>',()=>{db.consent=true;save();setTimeout(()=>$('#run').click(),0)},'Запустить');return}
 document.activeElement.blur();show(false)
 const c=controller=new AbortController(),timer=setTimeout(()=>c.abort('timeout'),55000)
 $('#run span').textContent='Стоп';status.textContent='Сборка…';status.className='';log.textContent='Ожидание GCC…'
 const snapshot=structuredClone(p)
 try{
 let r=await run(snapshot,c.signal)
 if(r.status==='126'&&r.program_error?.includes('crun: clone: Resource temporarily unavailable')&&controller===c){
 status.textContent='Повтор…';r=await run(snapshot,c.signal)
 }
 if(controller!==c)return
 const ok=r.status==='0'&&!r.signal
 status.className=ok?'':'bad';status.textContent=ok?'Код 0':r.signal?'Сигнал':'Код '+(r.status||'?')
 log.textContent=[r.compiler_message,r.program_message,r.signal,({'142':'Таймер 6 с (SIGALRM)','137':'SIGKILL · возможен лимит CPU'})[r.status]].filter(Boolean).join('\n')||(ok?'Программа завершена без вывода.':'Нет вывода')
 }catch(e){if(controller===c){status.className='bad';status.textContent='Остановлено';log.textContent=c.signal.aborted?(c.signal.reason==='timeout'?'Wandbox не ответил за 55 с.':'Ожидание отменено. Сервер завершит выполнение по своим лимитам.'):e.message}}
 finally{clearTimeout(timer);if(controller===c){controller=null;$('#run span').textContent='Запуск'}$('article').scrollTop=0}
}
load(db.index)

