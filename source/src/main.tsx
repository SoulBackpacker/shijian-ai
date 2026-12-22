import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/app.css';
import './styles/edition.css';
import './styles/research.css';
import App from './App';

if(import.meta.env.MODE==='pages'){
  const old=location.hash;
  if(old.startsWith('#library')||old.startsWith('#map')||old.startsWith('#read/')){
    const path=old.startsWith('#map')?'/learn':'/research/library';
    const suffix=old.startsWith('#read/')?'#read=lib%3A'+old.slice(6):old.includes('?')?'?'+old.split('?')[1].replace('field=','area='):'';
    history.replaceState(null,'','#'+path+suffix);
  }
  try{
    const saved=JSON.parse(localStorage.getItem('shijian.public.v1')||'null');
    if(saved&&!localStorage.getItem('shijian.learn.v1.done')){
      localStorage.setItem('shijian.learn.v1.done',JSON.stringify(saved.done||[]));
      localStorage.setItem('shijian.learn.v1.location',new URLSearchParams({topic:saved.topic||'',path:saved.path||''}).toString());
    }
  }catch{}
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
import './styles/learning.css';
