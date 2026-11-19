/* Unit 페이지: 학습 · 플래시카드 · 연습문제 6종 · 점수 */
(function(){
  const {entries,units,PARTICLES,esc,plain,hl,brackets,shuffle,pad,norm,setScore,getUnit,load,save,playWord,playSent,playList,stop,ICON,toast,bigToggle}=EV;
  bigToggle(document.getElementById('bigBtn'));
  const $=s=>document.querySelector(s);
  let un=parseInt(new URLSearchParams(location.search).get('u'))||1;
  if(un<1||un>units.length) un=1;
  const U=units[un-1], L=U.list;
  const pvSet=new Set(entries.map(e=>e.pv.toLowerCase()));
  const pick=(arr,n)=>shuffle(arr).slice(0,n);
  const auBtn=(cls,attr)=>`<button class="au ${cls||''}" ${attr||''} aria-label="듣기">${ICON}</button>`;

  /* ---------- header ---------- */
  document.title=`Unit ${pad(un)} · Phrasal Verbs 500`;
  $('#crumb').textContent=`Unit ${pad(un)}`;
  $('#utitle').textContent=`Unit ${pad(un)}`;
  $('#usub').textContent=`No. ${U.from}–${U.to} · ${L[0].pv} → ${L[L.length-1].pv} · 구동사 ${L.length}개`;
  $('#selU').innerHTML=units.map(u=>`<option value="${u.n}" ${u.n===un?'selected':''}>Unit ${pad(u.n)} (${u.from}–${u.to})</option>`).join('');
  $('#selU').onchange=e=>location.href='unit.html?u='+e.target.value;
  const pv=$('#prevU'), nx=$('#nextU');
  if(un>1) pv.href='unit.html?u='+(un-1); else pv.style.display='none';
  if(un<units.length) nx.href='unit.html?u='+(un+1); else nx.style.display='none';

  /* ---------- tabs ---------- */
  const tabs=$('#tabs');
  function showTab(t){
    tabs.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
    document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('on',p.id==='p-'+t));
    stop();
    if(t==='result') renderResult();
  }
  tabs.onclick=e=>{const b=e.target.closest('button'); if(b) showTab(b.dataset.t);};

  /* =========================================================
     1. LEARN
     ========================================================= */
  $('#lcards').innerHTML=L.map((e,i)=>`
    <article class="lc" id="e${e.id}" data-i="${i}">
      <div class="no">${e.id}</div>
      <div>
        <div class="hd">${auBtn('','data-w="'+i+'"')}<span class="pv en">${esc(e.pv)}</span><span class="mn">${esc(e.mean)}</span></div>
        <div class="ex">${auBtn('sm','data-s="'+i+'"')}<button class="slowbtn" data-slow="${i}">🐢 0.7x</button><span class="s en">${hl(e.en)}</span></div>
        <div class="ko">${esc(e.ko)}</div>
        ${e.tip?`<div class="tip">💡 ${esc(e.tip)}</div>`:''}
      </div>
    </article>`).join('');
  $('#lcards').onclick=ev=>{
    const t=ev.target;
    const w=t.closest('[data-w]'); if(w) return playWord(L[w.dataset.w],w);
    const s=t.closest('[data-s]'); if(s) return playSent(L[s.dataset.s],s);
    const sl=t.closest('[data-slow]'); if(sl) return playSent(L[sl.dataset.slow],sl.previousElementSibling,0.7);
    const p=t.closest('.ko,.mn'); if(p) p.classList.toggle('peek');
  };
  const lc=$('#p-learn');
  $('#hideKo').onclick=function(){this.classList.toggle('on',lc.classList.toggle('hide-ko'));};
  $('#hideMn').onclick=function(){this.classList.toggle('on',lc.classList.toggle('hide-mn'));};
  $('#playAll').onclick=()=>{
    playList(L,(e,i)=>{
      document.querySelectorAll('.lc').forEach(c=>c.classList.toggle('cur',c.dataset.i==i));
      document.getElementById('e'+e.id).scrollIntoView({behavior:'smooth',block:'center'});
    },()=>{document.querySelectorAll('.lc.cur').forEach(c=>c.classList.remove('cur')); toast('전체 듣기 완료!');});
  };
  $('#stopAll').onclick=()=>{stop(); document.querySelectorAll('.lc.cur').forEach(c=>c.classList.remove('cur'));};
  if(location.hash && /^#e\d+$/.test(location.hash)){
    const el=document.querySelector(location.hash);
    if(el){ setTimeout(()=>{el.scrollIntoView({block:'center'}); el.classList.add('cur');},200); }
  }

  /* =========================================================
     2. FLASHCARDS
     ========================================================= */
  let fcList=L.slice(), fcI=0, fcFaceEn=true, fcOnly=false;
  const unknown=new Set();
  const fc=$('#fc');
  function fcRender(){
    if(!fcList.length){ fcList=L.slice(); fcOnly=false; }
    const e=fcList[fcI];
    fc.classList.remove('flip');
    const front=fcFaceEn
      ? `<div style="font-size:12px;color:var(--mute);font-weight:800;letter-spacing:.12em">No. ${e.id}</div><div class="big en">${esc(e.pv)}</div><div style="margin-top:14px">${auBtn('','id="fcAu"')}</div><div class="hint">눌러서 뜻 확인</div>`
      : `<div style="font-size:12px;color:var(--mute);font-weight:800;letter-spacing:.12em">No. ${e.id}</div><div class="big" style="font-size:30px">${esc(e.mean)}</div><div class="hint" style="margin-top:14px">${esc(e.ko)}</div><div class="hint">눌러서 구동사 확인</div>`;
    $('#fcF').innerHTML=front;
    $('#fcB').innerHTML=`<div class="en" style="font-size:30px;font-weight:800">${esc(e.pv)}</div><div class="mn">${esc(e.mean)}</div>
      <div class="s en">${hl(e.en)}</div><div class="ko">${esc(e.ko)}</div><div style="margin-top:14px">${auBtn('','id="fcAu2"')}</div>`;
    $('#fcCnt').textContent=`${fcI+1} / ${fcList.length}`;
    $('#fcBar').style.width=((fcI+1)/fcList.length*100)+'%';
    $('#fcOnly').textContent=`모르는 카드만 (${unknown.size})`;
    $('#fcOnly').classList.toggle('on',fcOnly);
  }
  fc.onclick=ev=>{
    const a=ev.target.closest('.au'); const e=fcList[fcI];
    if(a){ ev.stopPropagation(); return a.id==='fcAu'?playWord(e,a):playSent(e,a); }
    fc.classList.toggle('flip');
    if(fc.classList.contains('flip')) playSent(e,null);
  };
  const fcMove=d=>{fcI=(fcI+d+fcList.length)%fcList.length; fcRender();};
  $('#fcPrev').onclick=()=>fcMove(-1);
  $('#fcNext').onclick=()=>fcMove(1);
  $('#fcYes').onclick=()=>{unknown.delete(fcList[fcI].id); fcMove(1);};
  $('#fcNo').onclick=()=>{unknown.add(fcList[fcI].id); fcMove(1);};
  $('#fcShuffle').onclick=()=>{fcList=shuffle(fcList); fcI=0; fcRender(); toast('카드를 섞었어요');};
  $('#fcFace').onclick=function(){fcFaceEn=!fcFaceEn; this.textContent='앞면: '+(fcFaceEn?'영어':'한국어'); fcRender();};
  $('#fcOnly').onclick=()=>{
    if(fcOnly){ fcOnly=false; fcList=L.slice(); }
    else{ if(!unknown.size) return toast('먼저 "몰라요"로 카드를 표시해 보세요'); fcOnly=true; fcList=L.filter(e=>unknown.has(e.id)); }
    fcI=0; fcRender();
  };
  document.addEventListener('keydown',ev=>{
    if(!$('#p-flash').classList.contains('on')||ev.target.tagName==='INPUT') return;
    if(ev.key===' '){ev.preventDefault(); fc.click();}
    if(ev.key==='ArrowRight') fcMove(1);
    if(ev.key==='ArrowLeft') fcMove(-1);
  });
  fcRender();

  /* =========================================================
     3. EXERCISES
     ========================================================= */
  const EX=[
    {k:'A',t:'뜻 고르기',d:'문장 속 구동사의 뜻',inst:'예문 속 밑줄 친 구동사의 알맞은 뜻을 고르세요.'},
    {k:'B',t:'빈칸 채우기',d:'알맞은 전치사·부사',inst:'한국어 해석을 참고하여 빈칸에 들어갈 알맞은 말을 고르세요.'},
    {k:'C',t:'듣고 고르기',d:'원어민 문장 듣기',inst:'🔊 버튼을 눌러 문장을 듣고, 들린 구동사를 고르세요. (여러 번 들어도 돼요)'},
    {k:'D',t:'구동사 쓰기',d:'알맞은 형태로 직접 쓰기',inst:'해석을 보고 빈칸에 구동사를 알맞은 형태(시제·수)로 직접 쓰세요. 주황색 글씨는 기본형 힌트예요.'},
    {k:'E',t:'문장 배열',d:'단어를 순서대로',inst:'단어 카드를 순서대로 눌러 문장을 완성하세요. 만든 문장의 단어를 누르면 되돌아가요.'},
    {k:'F',t:'짝 맞추기',d:'구동사 ↔ 뜻 게임',inst:'왼쪽 구동사와 오른쪽 뜻을 차례로 눌러 짝을 맞추세요. 한 번에 맞힌 짝이 점수가 됩니다. (2라운드)'}
  ];
  let curEx='A', state=null;
  function renderExNav(){
    const sc=getUnit(un);
    $('#exnav').innerHTML=EX.map(x=>`<button data-k="${x.k}" class="${x.k===curEx?'on':''}">
      ${sc[x.k]?`<span class="sc">${sc[x.k].s}/${sc[x.k].t}</span>`:''}<b>${x.k}. ${x.t}</b><span>${x.d} · 20문항</span></button>`).join('');
  }
  $('#exnav').onclick=e=>{const b=e.target.closest('button'); if(!b) return; curEx=b.dataset.k; buildEx();};

  // ----- distractor helpers -----
  function meaningOpts(e){
    const pool=shuffle(L.filter(x=>x.pv!==e.pv)).concat(shuffle(entries.filter(x=>x.pv!==e.pv)).slice(0,40));
    // 비슷한 뜻(동의 구동사)은 오답 보기에서 제외
    const cores=m=>m.replace(/\([^)]*\)/g,'').split(/[,;]/).map(s=>s.trim().replace(/\s+/g,'')).filter(Boolean);
    const used=new Set(cores(e.mean));
    const clash=m=>cores(m).some(c=>[...used].some(u=>u===c||u.includes(c)||c.includes(u)));
    const out=[e.mean];
    for(const x of pool){ if(out.length>=4) break; if(out.includes(x.mean)||clash(x.mean)) continue; out.push(x.mean); cores(x.mean).forEach(c=>used.add(c)); }
    return shuffle(out);
  }
  function particleInfo(e){
    const br=brackets(e.en); const first=br[0].split(' ');
    const verb=first[0];
    const ans=(first.length>1?first.slice(1):br.slice(1).join(' ').split(' ')).join(' ');
    let i=0;
    const html=esc(e.en).replace(/\[([^\]]+)\]/g,(m,g)=>{
      i++;
      if(i===1){ const w=g.split(' '); return w.length>1? `${w[0]} <span class="blank" data-b>&nbsp;?&nbsp;</span>`: w[0]; }
      return `<span class="blank" data-b>&nbsp;?&nbsp;</span>`;
    });
    return {verb,ans,html};
  }
  function particleOpts(e,ans){
    const base=e.pv.split(' ')[0].toLowerCase();
    const toks=ans.split(' '); const last=toks[toks.length-1];
    const isP=PARTICLES.includes(last.toLowerCase());
    const out=[ans]; let guard=0;
    while(out.length<4 && guard++<200){
      const p=PARTICLES[Math.floor(Math.random()*PARTICLES.length)];
      let cand;
      if(isP) cand=toks.slice(0,-1).concat(p).join(' ');
      else cand=p;
      if(toks.length===2 && PARTICLES.includes(toks[0].toLowerCase()) && Math.random()<.5) cand=PARTICLES[Math.floor(Math.random()*PARTICLES.length)]+' '+last;
      const asPv=(base+' '+cand).toLowerCase();
      if(out.includes(cand)) continue;
      if(pvSet.has(asPv)) continue; // 다른 정답이 될 수 있는 조합은 제외
      out.push(cand);
    }
    return shuffle(out);
  }
  function pvOpts(e){
    const out=[e.pv]; const pool=shuffle(L).concat(shuffle(entries));
    for(const x of pool){ if(out.length>=4) break; if(!out.includes(x.pv)) out.push(x.pv); }
    return shuffle(out);
  }

  // ----- build -----
  function buildEx(){
    stop(); renderExNav();
    const x=EX.find(z=>z.k===curEx);
    $('#scorecard').classList.remove('show');
    const items=shuffle(L);
    state={k:curEx,items,checked:false,ans:{}};
    let body='';
    if(curEx==='A'){
      state.opts=items.map(meaningOpts);
      body=items.map((e,i)=>qWrap(i,`<div class="en">${hl(e.en)}</div><div class="qk">→ <b class="en" style="color:var(--navy)">${esc(e.pv)}</b> 의 뜻은?</div>`,
        optsHtml(i,state.opts[i]))).join('');
    }
    if(curEx==='B'){
      state.pi=items.map(particleInfo);
      state.opts=items.map((e,i)=>particleOpts(e,state.pi[i].ans));
      body=items.map((e,i)=>qWrap(i,`<div class="en">${state.pi[i].html}</div><div class="qk">${esc(e.ko)}</div>`,optsHtml(i,state.opts[i],true))).join('');
    }
    if(curEx==='C'){
      state.opts=items.map(pvOpts);
      body=items.map((e,i)=>qWrap(i,`<div style="display:flex;gap:10px;align-items:center">${auBtn('','data-ca="'+i+'"')}<span style="color:var(--mute)">문장을 듣고 구동사를 고르세요</span><button class="slowbtn" data-cs="${i}">🐢 천천히</button></div><div class="qk reveal" id="rv${i}" style="display:none"></div>`,optsHtml(i,state.opts[i],true))).join('');
    }
    if(curEx==='D'){
      body=items.map((e,i)=>{
        let j=0;
        const s=esc(e.en).replace(/\[([^\]]+)\]/g,(m,g)=>`<input class="tin" data-q="${i}" data-j="${j++}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="빈칸">`);
        return qWrap(i,`<div class="qk" style="margin:0 0 6px;color:var(--ink2)">${esc(e.ko)} <span class="base en">${esc(e.pv)}</span></div><div class="en" style="line-height:2.1">${s}</div>`,'');
      }).join('');
    }
    if(curEx==='E'){
      state.tok=items.map(e=>plain(e.en).split(' '));
      state.bank=state.tok.map(t=>{let s; do{ s=shuffle(t.map((w,k)=>({w,k}))); }while(t.length>2 && s.map(z=>z.w).join(' ')===t.join(' ')); return s;});
      state.built=items.map(()=>[]);
      body=items.map((e,i)=>qWrap(i,`<div class="qk" style="margin:0;color:var(--ink2);font-size:16px">${esc(e.ko)}</div><div class="qk">핵심 구동사: <b class="en">${esc(e.pv)}</b></div>`,
        `<div class="built" id="bt${i}"></div><div class="bank" id="bk${i}"></div>`)).join('');
    }
    if(curEx==='F'){ buildMatch(x); return; }
    $('#exbox').innerHTML=`<h3>${x.k}. ${x.t}</h3><p class="inst">${x.inst}</p>${body}
      <div class="exfoot"><span class="prog" id="prog">0 / 20 답함</span>
      <button class="tg" id="exRedo">↻ 새로 풀기</button><button class="tg acc" id="exCheck">채점하기</button></div>`;
    if(curEx==='E') items.forEach((e,i)=>renderTiles(i));
    $('#exCheck').onclick=checkEx;
    $('#exRedo').onclick=()=>{buildEx(); window.scrollTo({top:$('#p-ex').offsetTop-70,behavior:'smooth'});};
  }
  const qWrap=(i,head,rest)=>`<div class="q" id="q${i}"><div class="qh"><div class="qn">${i+1}</div><div class="qt">${head}</div></div>${rest}<div class="fb" id="fb${i}"></div></div>`;
  const optsHtml=(i,opts,en)=>`<div class="opts">${opts.map((o,j)=>`<button class="opt ${en?'en':''}" data-q="${i}" data-o="${j}">${esc(o)}</button>`).join('')}</div>`;

  function renderTiles(i){
    const bt=$('#bt'+i), bk=$('#bk'+i);
    const used=new Set(state.built[i]);
    bt.innerHTML=state.built[i].map((k,p)=>`<button class="tile en" data-q="${i}" data-rm="${p}">${esc(state.bank[i][k].w)}</button>`).join('');
    bk.innerHTML=state.bank[i].map((z,k)=>`<button class="tile en ${used.has(k)?'used':''}" data-q="${i}" data-add="${k}">${esc(z.w)}</button>`).join('');
  }
  function answered(){
    const n=state.items.length; let c=0;
    for(let i=0;i<n;i++){
      if(state.k==='D'){ const ins=[...document.querySelectorAll(`.tin[data-q="${i}"]`)]; if(ins.every(x=>x.value.trim())) c++; }
      else if(state.k==='E'){ if(state.built[i].length===state.tok[i].length) c++; }
      else if(state.ans[i]!==undefined) c++;
    }
    return c;
  }
  function updProg(){ const p=$('#prog'); if(p) p.textContent=`${answered()} / ${state.items.length} 답함`; }

  $('#exbox').addEventListener('click',ev=>{
    if(!state) return;
    const o=ev.target.closest('.opt');
    if(o && !state.checked){
      const i=+o.dataset.q; state.ans[i]=+o.dataset.o;
      o.parentNode.querySelectorAll('.opt').forEach(b=>b.classList.toggle('sel',b===o));
      if(state.k==='B'){ const b=$('#q'+i+' [data-b]'); if(b) b.textContent=state.opts[i][state.ans[i]]; }
      updProg(); return;
    }
    const ca=ev.target.closest('[data-ca]'); if(ca) return playSent(state.items[+ca.dataset.ca],ca);
    const cs=ev.target.closest('[data-cs]'); if(cs) return playSent(state.items[+cs.dataset.cs],cs.parentNode.querySelector('.au'),0.7);
    const fa=ev.target.closest('[data-fa]'); if(fa) return playSent(state.items[+fa.dataset.fa],fa);
    const t=ev.target.closest('.tile');
    if(t && !state.checked){
      const i=+t.dataset.q;
      if(t.dataset.add!==undefined) state.built[i].push(+t.dataset.add);
      else state.built[i].splice(+t.dataset.rm,1);
      renderTiles(i); updProg();
    }
  });
  $('#exbox').addEventListener('input',ev=>{ if(ev.target.classList.contains('tin')) updProg(); });
  $('#exbox').addEventListener('keydown',ev=>{
    if(ev.target.classList.contains('tin') && ev.key==='Enter'){
      const all=[...document.querySelectorAll('.tin')]; const k=all.indexOf(ev.target);
      if(all[k+1]) all[k+1].focus(); else $('#exCheck').focus();
    }
  });

  let confirmArm=0;
  function checkEx(){
    if(state.checked) return;
    const n=state.items.length, a=answered();
    if(a<n && Date.now()-confirmArm>4000){ confirmArm=Date.now(); toast(`아직 ${n-a}문항이 남았어요. 한 번 더 누르면 채점합니다.`); return; }
    state.checked=true; let score=0;
    state.items.forEach((e,i)=>{
      let ok=false, ansTxt='';
      const fb=$('#fb'+i);
      if(state.k==='A'||state.k==='B'||state.k==='C'){
        const correct = state.k==='A'?e.mean : state.k==='B'? state.pi[i].ans : e.pv;
        const ci=state.opts[i].indexOf(correct);
        ok=state.ans[i]===ci;
        document.querySelectorAll(`#q${i} .opt`).forEach((b,j)=>{ if(j===ci) b.classList.add('right'); else if(j===state.ans[i]) b.classList.add('wrong'); b.disabled=true; });
        if(state.k==='B'){ const b=$('#q'+i+' [data-b]'); if(b){ b.textContent=correct; b.style.color=ok?'var(--mint)':'var(--red)'; } }
        if(state.k==='C'){ const r=$('#rv'+i); r.style.display='block'; r.innerHTML=`<span class="en">${hl(e.en)}</span><br>${esc(e.ko)}`; }
        ansTxt = state.k==='A'? `<span class="en">${esc(e.pv)}</span> = ${esc(e.mean)}` : `<span class="en">${hl(e.en)}</span>`;
      }
      if(state.k==='D'){
        const br=brackets(e.en); ok=true;
        document.querySelectorAll(`.tin[data-q="${i}"]`).forEach((inp,j)=>{
          const good=norm(inp.value)===norm(br[j]); inp.classList.add(good?'right':'wrong'); inp.readOnly=true; if(!good) ok=false;
        });
        ansTxt=`<span class="en">${hl(e.en)}</span>`;
      }
      if(state.k==='E'){
        const made=state.built[i].map(k=>state.bank[i][k].w).join(' ');
        ok=norm(made)===norm(plain(e.en));
        $('#bk'+i).style.display='none';
        ansTxt=`<span class="en">${hl(e.en)}</span>`;
      }
      if(ok) score++;
      fb.className='fb show '+(ok?'ok':'no');
      fb.innerHTML=`${ok?'⭕ 정답!':'❌ 정답:'} ${ansTxt} ${auBtn('sm','data-fa="'+i+'" style="vertical-align:middle;margin-left:4px"')}${ok?'':(e.tip?`<div style="margin-top:4px;color:#7a5a12">💡 ${esc(e.tip)}</div>`:'')}`;
    });
    finish(score,n);
  }
  function finish(score,n){
    setScore(un,state.k,score,n); renderExNav();
    const pct=Math.round(score/n*100);
    const stars=pct>=90?3:pct>=70?2:pct>=40?1:0;
    const msg=pct===100?'완벽해요! 🎉':pct>=90?'아주 훌륭해요!':pct>=70?'잘했어요! 틀린 문제만 다시 확인해요.':pct>=40?'좋은 출발이에요. 학습 탭에서 복습해 보세요.':'학습 탭에서 다시 들어보고 도전해요!';
    const sc=$('#scorecard');
    sc.innerHTML=`<div class="big">${score}<small> / ${n}</small></div><div class="msg"><div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3-stars)}</div>${msg}<span>${pct}점 · 최고 점수는 '내 점수' 탭에 저장돼요</span></div>
      <span style="flex:1"></span><button class="tg" id="scRedo">↻ 다시 풀기</button>${curEx!=='F'?`<button class="tg acc" id="scNext">다음 연습문제 →</button>`:''}`;
    sc.classList.add('show');
    $('#scRedo').onclick=()=>buildEx();
    const nb=$('#scNext'); if(nb) nb.onclick=()=>{curEx=EX[EX.findIndex(z=>z.k===curEx)+1].k; buildEx(); window.scrollTo({top:$('#p-ex').offsetTop-70,behavior:'smooth'});};
    window.scrollTo({top:$('#p-ex').offsetTop-70,behavior:'smooth'});
  }

  // ----- F. matching game -----
  function buildMatch(x){
    const items=state.items; state.round=0; state.firstOk=0; state.miss=0; state.t0=Date.now();
    $('#exbox').innerHTML=`<h3>${x.k}. ${x.t}</h3><p class="inst">${x.inst}</p>
      <div class="mstat"><span id="mRound"></span><span>✅ 한 번에 맞힘: <b id="mOk">0</b></span><span>❌ 실수: <b id="mMiss">0</b></span><span>⏱ <b id="mTime">0</b>초</span><span style="flex:1"></span><button class="tg" id="exRedo">↻ 새로 시작</button></div>
      <div class="mgrid"><div class="mcol" id="mL"></div><div class="mcol" id="mR"></div></div>`;
    $('#exRedo').onclick=buildEx;
    clearInterval(state.tm); const st=state;
    state.tm=setInterval(()=>{ if(state!==st||!document.getElementById('mTime')) return clearInterval(st.tm); $('#mTime').textContent=Math.floor((Date.now()-st.t0)/1000); },500);
    matchRound();
  }
  function matchRound(){
    const r=state.round, set=state.items.slice(r*10,r*10+10);
    state.set=set; state.left=null; state.right=null; state.tried=new Set(); state.done=0;
    $('#mRound').textContent=`라운드 ${r+1} / 2`;
    $('#mL').innerHTML=shuffle(set.map((e,i)=>i)).map(i=>`<button class="mt en" data-l="${i}">${esc(set[i].pv)}</button>`).join('');
    $('#mR').innerHTML=shuffle(set.map((e,i)=>i)).map(i=>`<button class="mt" data-r="${i}">${esc(set[i].mean)}</button>`).join('');
    $('#mL').onclick=$('#mR').onclick=ev=>{
      const b=ev.target.closest('.mt'); if(!b||b.classList.contains('done')) return;
      if(b.dataset.l!==undefined){ document.querySelectorAll('#mL .mt').forEach(z=>z.classList.remove('sel')); b.classList.add('sel'); state.left=b; playWord(set[+b.dataset.l],null); }
      else { document.querySelectorAll('#mR .mt').forEach(z=>z.classList.remove('sel')); b.classList.add('sel'); state.right=b; }
      if(state.left&&state.right){
        const li=+state.left.dataset.l, ri=+state.right.dataset.r;
        const L1=state.left, R1=state.right; state.left=state.right=null;
        if(set[li].pv===set[ri].pv){
          [L1,R1].forEach(z=>{z.classList.remove('sel'); z.classList.add('done');});
          if(!state.tried.has(ri)){ state.firstOk++; $('#mOk').textContent=state.firstOk; }
          state.done++;
          if(state.done===set.length){
            if(state.round===0){ state.round=1; setTimeout(matchRound,600); toast('라운드 1 완료! 👏'); }
            else { clearInterval(state.tm); const sec=Math.floor((Date.now()-state.t0)/1000); state.checked=true; finish(state.firstOk,20); toast(`완료! ${sec}초 걸렸어요`); }
          }
        } else {
          state.tried.add(ri); set.forEach((e,k)=>{ if(e.pv===set[li].pv) state.tried.add(k); });
          state.miss++; $('#mMiss').textContent=state.miss;
          [L1,R1].forEach(z=>{z.classList.remove('sel'); z.classList.add('shake'); setTimeout(()=>z.classList.remove('shake'),400);});
        }
      }
    };
  }

  /* =========================================================
     4. RESULT
     ========================================================= */
  function renderResult(){
    const sc=getUnit(un);
    const tot=EX.reduce((a,x)=>a+(sc[x.k]?sc[x.k].s/sc[x.k].t:0),0)/EX.length*100;
    $('#resbox').innerHTML=`
      <div class="scorecard show" style="margin-bottom:18px"><div class="big">${Math.round(tot)}<small> 점</small></div>
      <div class="msg">Unit ${pad(un)} 종합 점수<span>6가지 연습문제 최고 점수의 평균이에요. 풀지 않은 문제는 0점으로 계산돼요.</span></div></div>
      <div class="sumgrid">${EX.map(x=>{const s=sc[x.k]; const p=s?Math.round(s.s/s.t*100):0;
        return `<div class="sumc"><b>${x.k}. ${x.t}</b><div class="v">${s?`${s.s}<small style="font-size:15px;color:var(--mute)">/${s.t}</small>`:'—'}</div><div class="bar"><i style="width:${p}%"></i></div>
        <button class="tg" style="margin-top:10px" data-go="${x.k}">${s?'다시 풀기':'풀러 가기'} →</button></div>`;}).join('')}</div>
      <p style="margin-top:22px;display:flex;gap:10px;flex-wrap:wrap">
        <button class="tg" id="resReset">이 Unit 점수 초기화</button>
        ${un<units.length?`<a class="tg acc" href="unit.html?u=${un+1}">Unit ${pad(un+1)}로 →</a>`:''}
      </p>`;
    $('#resbox').querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{curEx=b.dataset.go; showTab('ex'); buildEx();});
    $('#resReset').onclick=function(){
      if(this.dataset.arm){ const d=load(); delete d['u'+un]; save(d); renderResult(); renderExNav(); toast('초기화했어요'); }
      else { this.dataset.arm=1; this.textContent='한 번 더 누르면 초기화'; }
    };
  }

  window.EV_STATE=()=>state; // (테스트/디버그용)
  buildEx();
})();
