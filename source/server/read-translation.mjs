import {translateTextToZh,isMostlyChinese} from './translator.mjs';
import {issue} from './tutor.mjs';
const saved=new Map();
let running=0;
function chunks(text){
  const out=[];
  while(text.length>420){
    let stop=420;
    const match=text.slice(0,420).match(/[.!?]\s+(?=[^.!?]*$)/g);
    if(match)stop=text.lastIndexOf(match.at(-1),419)+match.at(-1).length;
    if(stop<210)stop=text.lastIndexOf(' ',419);
    if(stop<180)stop=420;
    out.push(text.slice(0,stop).trim());text=text.slice(stop).trim();
  }
  if(text)out.push(text);
  return out;
}
export async function translateBlock(doc,index){
  if(!Number.isInteger(index)||index< -1||index>=doc.blocks.length)throw issue(400,'请选择要翻译的段落。');
  const block=index<0?{text:doc.title}:doc.blocks[index];
  const raw=block.text;
  if(block.style==='code'||isMostlyChinese(raw)||!/[a-zA-Z]{2}/.test(raw))return {text:raw,provider:'original'};
  if(saved.has(raw))return saved.get(raw);
  if(running>=8)throw issue(429,'翻译队列已满，稍后可重试。');
  running++;
  const job=(async()=>{
    const parts=[];let provider='';
    for(const part of (process.env.RADAR_TRANSLATE_PROVIDER==='mymemory'?chunks(raw):[raw])){
      const result=await translateTextToZh(part);
      if(!result.text||/MYMEMORY WARNING|QUOTA EXCEEDED|QUERY LENGTH LIMIT|PLEASE SELECT TWO DISTINCT|INVALID LANGUAGE PAIR/i.test(result.text))throw issue(503,'翻译服务暂不可用，请稍后再试。');
      parts.push(result.text);provider=result.provider;
    }
    return {text:parts.join(''),provider};
  })();
  if(saved.size>=2500)saved.delete(saved.keys().next().value);
  saved.set(raw,job);
  try{return await job}catch{saved.delete(raw);throw issue(503,'本段翻译暂不可用，原文仍可阅读。')}finally{running--}
}
