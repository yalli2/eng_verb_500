/* 공통 유틸: 데이터, 오디오, 저장소 */
(function(){
  const PER = 20;
  const entries = (window.EV_DATA||[]).map(r=>({id:r[0],pv:r[1],mean:r[2],en:r[3],ko:r[4],tip:r[5],w:r[6]}));
  const units = [];
  for(let i=0;i<entries.length;i+=PER){
    const list = entries.slice(i,i+PER);
    units.push({n:units.length+1, list, from:list[0].id, to:list[list.length-1].id});
  }
  const PARTICLES = ['up','down','out','off','on','in','away','back','over','by','for','into','with','about','through','around','after','ahead','apart','across','together','to','at','of','from','behind','forward','along'];

  /* ---------- text helpers ---------- */
  const esc = s => String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const plain = en => en.replace(/[\[\]]/g,'');
  const hl = en => esc(en).replace(/\[([^\]]+)\]/g,'<span class="hl">$1</span>');
  const brackets = en => [...en.matchAll(/\[([^\]]+)\]/g)].map(m=>m[1]);
  const shuffle = a => { a=a.slice(); for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
  const pad = n => String(n).padStart(2,'0');
  const norm = s => String(s).toLowerCase().replace(/[’‘`]/g,"'").replace(/\s+/g,' ').trim();

  /* ---------- storage ---------- */
  const KEY='ev500_v1';
  function load(){ try{ return JSON.parse(localStorage.getItem(KEY))||{}; }catch(e){ return {}; } }
  function save(d){ try{ localStorage.setItem(KEY,JSON.stringify(d)); }catch(e){} }
  function setScore(unit,ex,score,total){
    const d=load(); d['u'+unit]=d['u'+unit]||{};
    const prev=d['u'+unit][ex];
    if(!prev || score/total >= prev.s/prev.t) d['u'+unit][ex]={s:score,t:total,at:Date.now()};
    save(d);
  }
  function getUnit(unit){ return load()['u'+unit]||{}; }

  /* ---------- audio (원어민 뉴럴 음성 MP3, 실패 시 브라우저 음성) ---------- */
  const audio = new Audio();
  let curBtn=null, queue=null;
  let ttsVoice=null;
  function pickVoice(){
    if(!('speechSynthesis' in window)) return null;
    const vs=speechSynthesis.getVoices().filter(v=>/^en(-|_)?(US|GB)?/i.test(v.lang));
    const pref=[/Natural/i,/Google US English/i,/Samantha/i,/Aria/i,/Jenny/i,/Google UK English Female/i,/en-US/i];
    for(const p of pref){ const v=vs.find(v=>p.test(v.name)||p.test(v.lang)); if(v) return v; }
    return vs[0]||null;
  }
  if('speechSynthesis' in window){ speechSynthesis.onvoiceschanged=()=>{ttsVoice=pickVoice();}; ttsVoice=pickVoice(); }
  function mark(btn,on){ if(btn) btn.classList.toggle('playing',on); }
  function stop(){
    queue=null; audio.pause(); try{speechSynthesis.cancel();}catch(e){}
    mark(curBtn,false); curBtn=null;
  }
  function speakFallback(text,rate,done){
    try{
      const u=new SpeechSynthesisUtterance(text); u.lang='en-US'; u.rate=rate<1?0.75:0.95;
      if(ttsVoice) u.voice=ttsVoice;
      u.onend=done; u.onerror=done; speechSynthesis.speak(u);
    }catch(e){ done&&done(); }
  }
  function play(file,text,btn,rate=1,onend){
    if(btn && curBtn===btn && !audio.paused && !onend){ stop(); return; }
    if(!onend) queue=null;
    audio.pause(); try{speechSynthesis.cancel();}catch(e){}
    mark(curBtn,false); curBtn=btn; mark(btn,true);
    const done=()=>{ mark(btn,false); if(curBtn===btn) curBtn=null; onend&&onend(); };
    let fell=false; const fb=()=>{ if(fell) return; fell=true; speakFallback(text,rate,done); };
    audio.onended=done;
    audio.onerror=fb;
    audio.src='audio/'+file+'.mp3';
    audio.defaultPlaybackRate=rate; audio.playbackRate=rate; audio.preservesPitch=true;
    const p=audio.play(); if(p&&p.catch) p.catch(err=>{ if(err&&err.name==='AbortError') return; fb(); });
  }
  const playWord=(e,btn,rate)=>play('w_'+e.w,e.pv,btn,rate||1);
  const playSent=(e,btn,rate,onend)=>play('s'+String(e.id).padStart(3,'0'),plain(e.en),btn,rate||1,onend);
  function playList(list,onItem,onDone){
    stop(); const q={}; queue=q; let i=0;
    const next=()=>{
      if(queue!==q) return;
      if(i>=list.length){ queue=null; onDone&&onDone(); return; }
      const e=list[i]; onItem&&onItem(e,i);
      play('w_'+e.w,e.pv,null,1,()=>{ if(queue!==q) return; setTimeout(()=>{ if(queue!==q) return;
        play('s'+String(e.id).padStart(3,'0'),plain(e.en),null,1,()=>{ if(queue!==q) return; i++; setTimeout(next,700); }); },350); });
    };
    next();
  }
  const ICON='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>';

  function toast(msg){
    let t=document.querySelector('.toast'); if(!t){t=document.createElement('div');t.className='toast';document.body.appendChild(t);}
    t.textContent=msg; t.classList.add('show'); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove('show'),1800);
  }
  function bigToggle(btn){
    const k='ev500_big'; let on=false; try{on=localStorage.getItem(k)==='1';}catch(e){}
    const apply=()=>{document.documentElement.classList.toggle('big',on); if(btn) btn.classList.toggle('on',on);};
    apply();
    if(btn) btn.onclick=()=>{on=!on; try{localStorage.setItem(k,on?'1':'0');}catch(e){} apply();};
  }

  window.EV={entries,units,PER,PARTICLES,esc,plain,hl,brackets,shuffle,pad,norm,load,save,setScore,getUnit,play,playWord,playSent,playList,stop,ICON,toast,bigToggle};
})();
