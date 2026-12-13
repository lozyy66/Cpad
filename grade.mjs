import {defaults,request,execute} from './runner.mjs'

function matches(text,answer){
  const values=text.trim().split(/\s+/)
  return values.length===answer.length && values.every((v,i)=>/^[+-]?\d+$/.test(v)&&Number(v)===answer[i])
}

export async function grade(source,cases,harness,signal){
  const payload=request({files:{'main.c':source},options:defaults+' -lm',stdin:''})
  payload.source=harness.replace('/*INPUTS*/',cases.map(t=>JSON.stringify(t.data)).join(',\n'))
  const response=await execute(payload,signal)
  const result={passed:0,total:cases.length,status:'Accepted',messages:response.compiler_message}
  if(response.buildFailed){
    return {...result,status:'Compilation Error'}
  }
  const rows=response.program_message.split('\n')
  for(const [i,test] of cases.entries()){
    const row=/^@(\d+) (-?\d+) ([\da-f]*!?|-)$/.exec(rows[i]||'')
    if(!row || Number(row[1])!==i){
      if(response.timedOut||response.status==='137'||response.status==='142'){
        result.status='Time Limit Exceeded'
        break
      }
      throw Error('Сервис не вернул полный отчёт. Повторите проверку. '+rows[i]?.slice(0,160))
    }
    const code=Number(row[2])
    const missing=row[3]==='-'
    const text=missing?'Файл не создан':row[3].replace(/[\da-f]{2}/g,v=>String.fromCharCode(parseInt(v,16)))
    let failure
    if(code<0)failure=[-9,-14,-24].includes(code)?'Time Limit Exceeded':'Runtime Error'
    else if(test.code==='negative'){
      if(code<128)failure='Wrong Answer'
    }else if(code!==0)failure='Runtime Error'
    else if(missing||!matches(text,test.answer))failure='Wrong Answer'
    if(!failure)result.passed++
    else if(!result.first){
      result.status=failure
      result.first={test,number:i+1,text,code}
    }
    if(code<0)break
  }
  return result
}
