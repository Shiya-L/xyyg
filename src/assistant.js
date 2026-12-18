import {extractGoto, matchLocalFaq} from './assistant-knowledge.js';

const $=s=>document.querySelector(s);

export function createAssistant({dialog,prepare,onClosed,getContext,onNavigateSpot,canNavigate,toast}){
  const list=$('#as-messages'),form=$('#as-form'),input=$('#as-input'),sendBtn=$('#as-send');
  const clearBtn=$('#as-clear'),badge=$('#as-badge'),statusEl=$('#as-status'),chips=$('#as-chips');
  const localOnly=!['http:','https:'].includes(location.protocol);
  const history=[];
  let busy=false,statusLoaded=false,abortCtrl=null;

  function scrollBottom(){
    list.scrollTop=list.scrollHeight;
  }

  function appendBubble(role,text,gotoName=null){
    const li=document.createElement('li');
    li.className='as-msg as-'+role;
    const body=document.createElement('div');
    body.className='as-bubble';
    const p=document.createElement('p');
    p.textContent=text;
    body.append(p);
    if(gotoName)attachGoto(body,gotoName);
    li.append(body);
    list.append(li);
    scrollBottom();
    return {li,body,p};
  }

  function attachGoto(container,spotName){
    const old=container.querySelector('.as-goto');
    if(old)old.remove();
    const btn=document.createElement('button');
    btn.type='button';
    btn.className='as-goto';
    btn.textContent=`带我去「${spotName}」 →`;
    btn.onclick=()=>{
      if(canNavigate&&!canNavigate()){
        toast('当前模式禁止瞬移传送');
        return;
      }
      dialog.close();
      onNavigateSpot?.(spotName);
    };
    container.append(btn);
  }

  function renderWelcome(){
    list.replaceChildren();
    appendBubble('assistant','你好呀同学！我是新野一高校园导览小助手「小新」。想了解哪栋教学楼、19 班番茄钟、深夜躲猫猫玩法，或者想找路都可以直接问我～');
  }

  async function refreshStatus(){
    if(statusLoaded)return;
    statusLoaded=true;
    if(localOnly){
      badge.textContent='本地导览';
      badge.dataset.mode='local';
      return;
    }
    try{
      const res=await fetch('/api/assistant',{cache:'no-store'});
      if(!res.ok)return;
      const data=await res.json();
      badge.textContent=data.enabled?'DeepSeek 在线':'本地导览（未配 Key）';
      badge.dataset.mode=data.enabled?'deepseek':'local';
    }catch{
      badge.textContent='本地导览';
      badge.dataset.mode='local';
    }
  }

  async function ask(rawQuestion){
    const question=String(rawQuestion||'').trim().slice(0,160);
    if(!question||busy)return;
    busy=true;
    sendBtn.disabled=true;
    input.value='';
    statusEl.textContent='';
    appendBubble('user',question);
    const bot=appendBubble('assistant','正在思考…');
    bot.li.classList.add('streaming');

    const prevHistory=history.slice(-8);
    if(localOnly){
      const local=matchLocalFaq(question);
      bot.p.textContent=local.reply;
      if(local.goto)attachGoto(bot.body,local.goto);
      bot.li.classList.remove('streaming');
      history.push({role:'user',content:question},{role:'assistant',content:local.reply});
      busy=false;sendBtn.disabled=false;
      scrollBottom();
      return;
    }

    abortCtrl=new AbortController();
    let streamed='',finalText='',finalGoto=null;
    try{
      const res=await fetch('/api/assistant',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({message:question,history:prevHistory,context:getContext?.()||{}}),
        signal:abortCtrl.signal,
      });
      if(!res.ok){
        let errMsg='提问暂时失败，请稍后再试。';
        try{const j=await res.json();if(j?.error)errMsg=j.error}catch{}
        bot.p.textContent=errMsg;
        bot.li.classList.remove('streaming');
        return;
      }
      const ct=res.headers.get('content-type')||'';
      if(ct.includes('text/event-stream')&&res.body){
        const reader=res.body.getReader();
        const decoder=new TextDecoder();
        let buf='';
        while(true){
          const {value,done}=await reader.read();
          if(done)break;
          buf+=decoder.decode(value,{stream:true});
          const lines=buf.split('\n');
          buf=lines.pop()||'';
          for(const line of lines){
            const t=line.trim();
            if(!t.startsWith('data:'))continue;
            let msg;try{msg=JSON.parse(t.slice(5).trim())}catch{continue}
            if(msg.delta){
              streamed=msg.replace?msg.delta:(streamed+msg.delta);
              // Hide any in-progress [前往:...] tag while streaming
              const shown=streamed.replace(/\[前往[:：]?[^\]]*$/,'').replace(/\[前往[:：][^\]]+\]/g,'').trim();
              bot.p.textContent=shown||'…';
              scrollBottom();
            }
            if(msg.done){
              finalText=msg.clean??extractGoto(streamed).clean;
              finalGoto=msg.goto??extractGoto(streamed).goto;
              if(msg.source==='deepseek'){badge.textContent='DeepSeek 在线';badge.dataset.mode='deepseek'}
            }
          }
        }
      }else{
        const j=await res.json();
        const parsed=extractGoto(j.reply||'');
        finalText=parsed.clean;finalGoto=j.goto||parsed.goto;
      }
      if(!finalText)finalText=extractGoto(streamed).clean||'暂时没收到回答，换个问题试试吧～';
      bot.p.textContent=finalText;
      if(finalGoto)attachGoto(bot.body,finalGoto);
      history.push({role:'user',content:question},{role:'assistant',content:finalText});
      if(history.length>12)history.splice(0,history.length-12);
    }catch(err){
      if(err?.name==='AbortError'){
        bot.p.textContent=streamed?extractGoto(streamed).clean:'已取消本次提问。';
      }else{
        const fallback=matchLocalFaq(question);
        bot.p.textContent=fallback.reply;
        if(fallback.goto)attachGoto(bot.body,fallback.goto);
      }
    }finally{
      abortCtrl=null;
      bot.li.classList.remove('streaming');
      busy=false;sendBtn.disabled=false;
      scrollBottom();
    }
  }

  form.addEventListener('submit',e=>{
    e.preventDefault();
    ask(input.value);
  });
  chips.addEventListener('click',e=>{
    const btn=e.target.closest('button[data-q]');
    if(btn)ask(btn.dataset.q);
  });
  clearBtn.addEventListener('click',()=>{
    if(abortCtrl)abortCtrl.abort();
    history.length=0;
    statusEl.textContent='已清空对话';
    renderWelcome();
  });
  dialog.addEventListener('click',e=>{
    if(e.target===dialog){
      const b=dialog.getBoundingClientRect();
      if(e.clientY<b.top||e.clientY>b.bottom||e.clientX<b.left||e.clientX>b.right)dialog.close();
    }
  });
  dialog.addEventListener('close',()=>{
    if(abortCtrl)abortCtrl.abort();
    onClosed?.();
  });

  renderWelcome();

  return {
    open(){
      prepare?.();
      refreshStatus();
      dialog.showModal();
      scrollBottom();
      queueMicrotask(()=>input.focus({preventScroll:true}));
    },
    isOpen:()=>dialog.open,
  };
}
