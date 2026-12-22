import {useRef,useState} from 'react';

export const modelConfig={endpoint:'',key:'',model:'claude-opus-5'};
export function AssistantSettings(){
  const ref=useRef<HTMLDialogElement>(null);
  const [label,setLabel]=useState(modelConfig.endpoint?modelConfig.model:'连接模型');
  const [error,show]=useState('');
  return <>
    <button className="model-trigger" onClick={()=>{
      const form=ref.current!.querySelector('form')!;
      for(const k of ['key','endpoint','model'] as const)(form.elements.namedItem(k) as HTMLInputElement).value=modelConfig[k];
      ref.current?.showModal();
    }}>{label}</button>
    <dialog className="model-settings" ref={ref} aria-label="连接自己的模型" onKeyDown={e=>e.stopPropagation()}>
      <form onSubmit={e=>{
        e.preventDefault();
        const f=new FormData(e.currentTarget);
        const endpoint=String(f.get('endpoint')).trim(),key=String(f.get('key')).trim(),model=String(f.get('model')).trim();
        try{
          const u=new URL(endpoint);
          if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||!model)throw Error();
        }catch{show('请填写 HTTPS 接口完整地址与模型名。');return}
        Object.assign(modelConfig,{endpoint,key,model});setLabel(model);show('');ref.current?.close()
      }}>
        <h3>连接自己的模型</h3>
        <p>支持允许浏览器跨域访问的 Chat Completions 接口。请只用可信服务和限额密钥。提问时会发送材料片段、选文、问题和最近四轮对话，费用由你的服务商收取。</p>
        <label>完整接口地址<input type="url" required name="endpoint" onChange={e=>{(e.currentTarget.form?.elements.namedItem("key") as HTMLInputElement).value=""}} placeholder="https://example.com/v1/chat/completions" defaultValue={modelConfig.endpoint}/></label>
        <label>模型名<input name="model" required defaultValue={modelConfig.model}/></label>
        <label>临时密钥<input name="key" type="password" autoComplete="off"  placeholder="仅保存在页面内存，刷新后清除"/></label>
        <p>未配置时可使用浏览器已安装的本地语言模型。它与 Claude 是不同的模型。</p>
        {error&&<p role="alert">{error}</p>}
        <div><button type="button" onClick={e=>{modelConfig.endpoint='';modelConfig.key='';setLabel('连接模型');const f=e.currentTarget.form!;for(const k of ['endpoint','key'])(f.elements.namedItem(k) as HTMLInputElement).value='';ref.current?.close()}}>断开并清除</button>
        <button type="button" onClick={()=>ref.current?.close()}>取消</button><button type="submit">连接</button></div>
      </form>
    </dialog>
  </>
}
