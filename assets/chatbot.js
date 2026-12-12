/* =========================================================
   구동사 도우미 챗봇 (브라우저 안에서만 동작 · API 키/서버 불필요)
   - 영어 구동사 뜻/예문/발음 · 한국어→영어 · 비교 · 전치사별 목록
   - Unit 안내 · 퀴즈 · 문법 Q&A(목적어 위치, 전치사 의미, 과거형 등)
   ========================================================= */
(function(){
  if(!window.EV) return;
  const {entries,esc,hl,brackets,shuffle,playWord,playSent,ICON}=EV;
  const unitOf=id=>Math.ceil(id/20);
  const curUnit=(()=>{const m=location.pathname.match(/unit\.html$/)&&new URLSearchParams(location.search).get('u'); return m?+m:0;})();
  const link=(id)=>`unit.html?u=${unitOf(id)}#e${id}`;

  /* ---------- 데이터 인덱스 ---------- */
  const groups=new Map();               // pv(lower) -> [entries]
  entries.forEach(e=>{const k=e.pv.toLowerCase(); if(!groups.has(k)) groups.set(k,[]); groups.get(k).push(e);});
  const pvList=[...groups.keys()];
  const verbs=new Set(pvList.map(p=>p.split(' ')[0]));
  const separable=new Set(entries.filter(e=>brackets(e.en).length>1).map(e=>e.pv.toLowerCase()));

  const IRR={go:['went','gone'],come:['came','come'],take:['took','taken'],get:['got','gotten'],give:['gave','given'],break:['broke','broken'],run:['ran','run'],put:['put','put'],set:['set','set'],cut:['cut','cut'],let:['let','let'],hold:['held','held'],keep:['kept','kept'],make:['made','made'],find:['found','found'],fall:['fell','fallen'],throw:['threw','thrown'],blow:['blew','blown'],bring:['brought','brought'],catch:['caught','caught'],think:['thought','thought'],tell:['told','told'],send:['sent','sent'],stand:['stood','stood'],sit:['sat','sat'],lie:['lay','lain'],eat:['ate','eaten'],write:['wrote','written'],tear:['tore','torn'],wear:['wore','worn'],show:['showed','shown'],grow:['grew','grown'],draw:['drew','drawn'],shake:['shook','shaken'],speak:['spoke','spoken'],wake:['woke','woken'],hang:['hung','hung'],light:['lit','lit'],leave:['left','left'],pay:['paid','paid'],lay:['laid','laid'],burst:['burst','burst'],hit:['hit','hit'],shut:['shut','shut'],sleep:['slept','slept'],deal:['dealt','dealt'],see:['saw','seen'],do:['did','done'],ring:['rang','rung'],wring:['wrung','wrung'],stick:['stuck','stuck'],kneel:['knelt','knelt'],build:['built','built'],swing:['swung','swung'],burn:['burned/burnt','burned/burnt'],sign:['signed','signed'],lead:['led','led'],stir:['stirred','stirred'],drop:['dropped','dropped'],stop:['stopped','stopped'],plan:['planned','planned'],step:['stepped','stepped'],rip:['ripped','ripped'],chip:['chipped','chipped'],ship:['shipped','shipped']};
  const REV={}; Object.entries(IRR).forEach(([b,[p,pp]])=>{p.split('/').concat(pp.split('/')).forEach(f=>{REV[f]=REV[f]||b;});});

  function bases(w){
    const c=new Set([w]);
    if(REV[w]) c.add(REV[w]);
    const add=s=>{ if(s&&s.length>1) c.add(s); };
    if(/ies$/.test(w)) add(w.slice(0,-3)+'y');
    if(/es$/.test(w)) { add(w.slice(0,-2)); add(w.slice(0,-1)); }
    if(/s$/.test(w)) add(w.slice(0,-1));
    if(/ied$/.test(w)) add(w.slice(0,-3)+'y');
    if(/ed$/.test(w)) { add(w.slice(0,-2)); add(w.slice(0,-1)); if(/(.)\1ed$/.test(w)) add(w.slice(0,-3)); }
    if(/ing$/.test(w)) { add(w.slice(0,-3)); add(w.slice(0,-3)+'e'); if(/(.)\1ing$/.test(w)) add(w.slice(0,-4)); }
    return c;
  }
  const toks=t=>t.toLowerCase().replace(/[’‘]/g,"'").replace(/[^a-z' ]+/g,' ').split(/\s+/).filter(Boolean);

  // 문장 속 구동사 찾기 (활용형·목적어 끼움 허용)
  function findPVs(text){
    const T=toks(text), B=T.map(bases), hits=[];
    pvList.forEach(pv=>{
      const w=pv.split(' ');
      for(let i=0;i<T.length;i++){
        if(!B[i].has(w[0])) continue;
        let j=i, gaps=0, ok=true;
        for(let k=1;k<w.length;k++){
          let f=-1;
          for(let m=j+1;m<=Math.min(T.length-1,j+4);m++){ if(T[m]===w[k]){f=m;break;} }
          if(f<0){ok=false;break;} gaps+=f-j-1; j=f;
        }
        if(ok){ hits.push({pv,start:i,end:j,score:w.length*10-gaps}); break; }
      }
    });
    hits.sort((a,b)=>b.score-a.score);
    const out=[];
    for(const h of hits){ if(out.some(o=>h.start<=o.end&&o.start<=h.end)) continue; out.push(h); }
    return out.sort((a,b)=>a.start-b.start).map(h=>h.pv);
  }
  // "A vs B", "A, B" 처럼 나뉜 질문은 구간별로 찾기
  function findAll(text){
    const parts=text.split(/\s+(?:vs\.?|versus|or|and)\s+|[,/·|]|(?<=[a-z])\s*(?:와|과|랑|하고|이랑)\s/i);
    const seen=[]; parts.forEach(p=>findPVs(p).forEach(v=>{ if(!seen.includes(v)) seen.push(v); }));
    return seen;
  }

  function lev(a,b){ const d=Array.from({length:a.length+1},(_,i)=>[i]); for(let j=1;j<=b.length;j++) d[0][j]=j;
    for(let i=1;i<=a.length;i++) for(let j=1;j<=b.length;j++) d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
    return d[a.length][b.length]; }

  // 한국어 뜻으로 찾기
  const KO_STOP=/(영어로는?|영어|뭐라고|뭐야|뭐예요|뭔가요|뭐지|어떻게|말해요?|말하나요|표현은?|표현|구동사|알려\s*줘|알려주세요|가르쳐\s*줘|좀|뜻이?|의미|싶어|싶은데|라는|라고|\?|!|\.)/g;
  function searchKo(text){
    let words=text.replace(KO_STOP,' ').split(/\s+/).map(w=>w.replace(/(하다|해요|했어|했다|하는|하기|할|한|해|다|요|을|를|이|가|은|는|에서|에|으로|로|와|과|도)$/,'')).filter(Boolean);
    if(words.some(w=>w.length>=2)) words=words.filter(w=>w.length>=2);
    if(!words.length) return [];
    const sc=new Map();
    entries.forEach(e=>{
      let s=0; const m=e.mean.replace(/\s/g,'');
      words.forEach(w=>{ if(m.includes(w)) s+=3; else if(e.ko.replace(/\s/g,'').includes(w)) s+=1; });
      if(s>0){ const k=e.pv.toLowerCase(); sc.set(k,Math.max(sc.get(k)||0,s)); }
    });
    return [...sc.entries()].sort((a,b)=>b[1]-a[1]).filter((x,i,arr)=>x[1]>=Math.min(3,arr[0][1])).slice(0,8).map(x=>x[0]);
  }

  /* ---------- 지식 베이스 ---------- */
  const PART={
    up:['위로 · 완전히/끝까지 · 증가 · 나타남','eat up(다 먹다), use up(다 쓰다), show up(나타나다), speed up(속도를 높이다)'],
    down:['아래로 · 감소 · 기록 · 진정','calm down(진정하다), write down(적다), turn down(줄이다/거절하다), slow down(늦추다)'],
    out:['밖으로 · 끝까지 · 없어짐 · 알아냄','find out(알아내다), run out of(다 떨어지다), figure out(해결하다), take out(꺼내다)'],
    off:['떨어짐/분리 · 중단 · 출발','take off(벗다/이륙하다), turn off(끄다), call off(취소하다), set off(출발하다)'],
    on:['접촉 · 계속 · 착용 · 작동','keep on(계속하다), go on(계속하다), put on(입다), turn on(켜다)'],
    in:['안으로 · 제출 · 참여','hand in(제출하다), check in(체크인하다), come in(들어오다), jump in(끼어들다)'],
    back:['되돌림 · 뒤로 · 응답','call back(다시 전화하다), pay back(갚다), come back(돌아오다), give back(돌려주다)'],
    away:['멀리 · 사라짐 · 제거','throw away(버리다), run away(도망치다), go away(사라지다), give away(나눠 주다)'],
    over:['넘어서 · 처음부터 다시 · 방문','get over(극복하다), do over(다시 하다), come over(놀러 오다), turn over(뒤집다)'],
    around:['주변 · 이곳저곳 · 빙 돌아','shop around(비교해 보다), ask around(여기저기 묻다), turn around(돌아서다)'],
    for:['목적 · 추구','look for(찾다), apply for(지원하다), go for(도전하다), pay for(값을 내다)'],
    into:['안으로 · 변화 · 충돌/마주침','run into(우연히 만나다), bump into(마주치다), talk into(설득하다), look into(조사하다)'],
    with:['함께 · 대상','deal with(처리하다), come up with(생각해 내다), put up with(참다)'],
    by:['곁을 지나 · 잠깐 들름','stop by(들르다), go by(지나가다), get by(그럭저럭 지내다), stand by(대기하다)'],
    apart:['분리 · 조각조각','fall apart(무너지다), take apart(분해하다), tell apart(구별하다), grow apart(멀어지다)'],
    through:['통과 · 끝까지 겪음','go through(겪다)'],
    after:['뒤를 따라 · 돌봄','look after(돌보다), take after(닮다), go after(뒤쫓다)'],
    across:['가로질러 · 전달','come across(우연히 발견하다), get across(전달하다), run across(우연히 만나다)'],
    along:['함께 · 진행','get along(잘 지내다)'],
    ahead:['앞으로 · 먼저','go ahead(먼저 하다/진행하다)'],
    to:['방향 · 도달 · 대상','get to(도착하다), stick to(지키다), look forward to(고대하다)'],
    at:['겨냥 · 지점','aim at(겨냥하다), look at(보다), get at(의도하다)'],
    of:['~의 · 대상','run out of(다 떨어지다), take care of(돌보다), let go of(놓다)']
  };
  const FAQ=[
    {k:/(구동사(가|란|는|이)?\s*(뭐|무엇|란)|phrasal\s*verbs?\s*(이|가|란|는)?\s*(뭐|what))/i, a:()=>`<b>구동사(phrasal verb)</b>는 <b>동사 + 전치사/부사</b>가 합쳐져 새로운 뜻을 만드는 표현이에요.<br>예: <i>give</i>(주다) + <i>up</i> → <b>give up</b>(포기하다)<br><br>각 단어의 뜻을 더해도 전체 뜻이 바로 나오지 않는 경우가 많아서, <b>덩어리째 예문과 함께</b> 외우는 게 가장 좋아요. 원어민은 일상 대화에서 어려운 단어(postpone) 대신 구동사(put off)를 훨씬 많이 써요.`},
    {k:/(목적어|분리|어순|it\s*(위치|어디)|사이에|pick\s+it\s+up|separable)/i, a:()=>{
      const ex=shuffle([...separable]).slice(0,10).map(p=>`<span class="cb-chip" data-q="${esc(p)}">${esc(p)}</span>`).join('');
      return `<b>목적어는 어디에 둘까요?</b><br>① <b>분리 가능한 구동사</b>: 목적어를 가운데에 넣을 수 있어요.<br>&nbsp;&nbsp;pick up the phone ⭕ / pick the phone up ⭕<br>&nbsp;&nbsp;⚠️ <b>대명사(it, them, me…)는 반드시 가운데!</b> pick <b>it</b> up ⭕ / pick up it ❌<br>② <b>분리할 수 없는 구동사</b>: 항상 붙여 써요.<br>&nbsp;&nbsp;look after <b>him</b> ⭕ / look him after ❌ (run into, get over, deal with 등)<br><br>이 사이트 예문에서 목적어를 가운데에 넣은 구동사들:<div class="cb-chips">${ex}</div>`;}},
    {k:/(강세|발음|연음|stress|pronounc)/i, a:()=>`<b>구동사 발음 팁</b> 🔊<br>• 강세는 보통 <b>뒤의 전치사/부사</b>에 와요: give <b>UP</b>, turn <b>OFF</b>, find <b>OUT</b><br>• 단어가 이어서 발음돼요: pick it up → "피-키-럽", check it out → "체-키-라웃"<br>• 명사형은 강세가 앞으로 가요: a <b>TAKE</b>out (포장 음식), a <b>WORK</b>out (운동)<br><br>학습 탭에서 🐢 0.7x 버튼으로 천천히 들어 보세요!`},
    {k:/(공부|외우|암기|study|tip|팁|잘하)/i, a:()=>`<b>구동사 공부법 5단계</b> 📚<br>1. <b>학습</b> 탭에서 소리 내어 따라 읽기 (전체 듣기 ▶)<br>2. <b>뜻 가리기·해석 가리기</b>로 스스로 점검<br>3. <b>플래시카드</b>에서 "몰라요" 카드만 모아 반복<br>4. <b>연습문제 6종</b>을 모두 풀고 틀린 문제의 💡 팁 읽기<br>5. 나만의 문장 만들기 — 오늘 있었던 일을 구동사로 말해 보세요!<br><br>저에게 "퀴즈"라고 말하면 바로 문제를 낼게요.`},
    {k:/(점수|저장|기록|진도|초기화)/i, a:()=>`점수는 <b>지금 쓰는 브라우저</b>에 자동 저장돼요. 연습문제마다 <b>최고 점수</b>가 남고, 메인 페이지 Unit 카드의 원에 평균 점수가 표시돼요.<br>⚠️ 다른 기기·다른 브라우저·시크릿 창에서는 점수가 따로 저장돼요. 초기화는 각 Unit의 <b>🏆 내 점수</b> 탭에서 할 수 있어요.`},
    {k:/(전치사|부사|particle).*(의미|뜻|차이|종류)|(의미|뜻).*(전치사|부사)/i, a:()=>`<b>자주 나오는 전치사·부사의 핵심 느낌</b><br>${['up','down','out','off','on','in','back','away','over'].map(p=>`• <b>${p}</b>: ${PART[p][0]}`).join('<br>')}<br><br>특정 단어를 입력하면 더 자세히 알려 줘요 (예: "off의 의미").`},
    {k:/(고마|감사|thank|땡큐)/i, a:()=>`천만에요! 😊 궁금한 구동사가 있으면 언제든 물어보세요.`},
    {k:/^(안녕|hi|hello|hey|하이|헬로)/i, a:()=>`안녕하세요! 👋 저는 <b>구동사 도우미</b>예요. 구동사 뜻·예문·비교·퀴즈 무엇이든 물어보세요.`}
  ];

  /* ---------- 답변 블록 ---------- */
  function card(pv, focusEx){
    const list=groups.get(pv); const e0=list[0];
    const senses=list.map(e=>`<div class="cb-sense"><div class="cb-mn">${list.length>1?`<b>${list.indexOf(e)+1}.</b> `:''}${esc(e.mean)}</div>
      <div class="cb-ex"><button class="cb-au" data-s="${e.id}" aria-label="예문 듣기">${ICON}</button><span>${hl(e.en)}</span></div>
      <div class="cb-ko">${esc(e.ko)}</div>${e.tip&&!focusEx?`<div class="cb-tip">💡 ${esc(e.tip)}</div>`:''}
      <a class="cb-go" href="${link(e.id)}">Unit ${unitOf(e.id)} · No.${e.id}에서 보기 →</a></div>`).join('');
    const sep=separable.has(pv)?`<div class="cb-note">✂️ 목적어를 가운데에 넣을 수 있어요 (예: ${esc(list.find(e=>brackets(e.en).length>1).en.replace(/\[|\]/g,''))})</div>`:'';
    return `<div class="cb-card"><div class="cb-hd"><button class="cb-au" data-w="${e0.id}" aria-label="발음 듣기">${ICON}</button><b class="cb-pv">${esc(e0.pv)}</b>${list.length>1?`<span class="cb-badge">뜻 ${list.length}개</span>`:''}</div>${senses}${sep}</div>`;
  }
  const chips=arr=>`<div class="cb-chips">${arr.map(t=>`<span class="cb-chip" data-q="${esc(t)}">${esc(t)}</span>`).join('')}</div>`;
  const pvChips=arr=>`<div class="cb-chips">${arr.map(p=>`<span class="cb-chip" data-q="${esc(p)}">${esc(p)} <small>${esc(groups.get(p)[0].mean.replace(/\([^)]*\)\s*/g,'').split(',')[0])}</small></span>`).join('')}</div>`;

  /* ---------- 퀴즈 ---------- */
  let quiz=null; const qs={n:0,ok:0};
  function quizPool(){ return curUnit? entries.filter(e=>unitOf(e.id)===curUnit) : entries; }
  function newQuiz(){
    const e=shuffle(quizPool())[0];
    const type=Math.random()<.5?'mean':'part';
    if(type==='mean'){
      const opts=[e.mean]; for(const x of shuffle(entries)){ if(opts.length>=4) break; if(x.pv!==e.pv&&!opts.includes(x.mean)) opts.push(x.mean); }
      const o=shuffle(opts); quiz={e,opts:o,ans:o.indexOf(e.mean)};
      return `🧩 <b>퀴즈 ${qs.n+1}</b>${curUnit?` (Unit ${curUnit})`:''}<br><b class="cb-pv">${esc(e.pv)}</b> 의 뜻은?<br><span class="cb-ko">${hl(e.en)}</span>${optBtns(o)}`;
    }
    const br=brackets(e.en), first=br[0].split(' ');
    const ans=(first.length>1?first.slice(1):br.slice(1).join(' ').split(' ')).join(' ');
    let i=0; const s=esc(e.en).replace(/\[([^\]]+)\]/g,(m,g)=>{i++; if(i===1){const w=g.split(' '); return w.length>1?`${w[0]} <b class="cb-blank">____</b>`:w[0];} return '<b class="cb-blank">____</b>';});
    const pool=['up','down','out','off','on','in','away','back','over','for','into','with','by','around','after'];
    const opts=[ans]; for(const p of shuffle(pool)){ if(opts.length>=4) break; const c=ans.includes(' ')?ans.split(' ').slice(0,-1).concat(p).join(' '):p; if(!opts.includes(c)&&!groups.has((e.pv.split(' ')[0]+' '+c).toLowerCase())) opts.push(c); }
    const o=shuffle(opts); quiz={e,opts:o,ans:o.indexOf(ans)};
    return `🧩 <b>퀴즈 ${qs.n+1}</b>${curUnit?` (Unit ${curUnit})`:''} — 빈칸에 알맞은 말은?<br>${s}<br><span class="cb-ko">${esc(e.ko)}</span>${optBtns(o)}`;
  }
  const optBtns=o=>`<div class="cb-opts">${o.map((t,i)=>`<button class="cb-opt" data-q="${i+1}">${i+1}. ${esc(t)}</button>`).join('')}</div><div class="cb-small">번호를 누르거나 입력하세요 · "그만"이라고 하면 끝나요</div>`;
  function gradeQuiz(text){
    const t=text.trim().toLowerCase();
    let pick=-1;
    const m=t.match(/^([1-4])/); if(m) pick=+m[1]-1;
    else pick=quiz.opts.findIndex(o=>o.toLowerCase()===t);
    if(pick<0) return null;
    const {e,opts,ans}=quiz; qs.n++; const ok=pick===ans; if(ok) qs.ok++;
    quiz=null;
    return `${ok?'⭕ <b>정답!</b> 🎉':`❌ 아쉬워요. 정답은 <b>${ans+1}. ${esc(opts[ans])}</b>`}<br>
      <div class="cb-ex"><button class="cb-au" data-s="${e.id}">${ICON}</button><span>${hl(e.en)}</span></div><div class="cb-ko">${esc(e.ko)}</div>
      <div class="cb-score">현재 점수: <b>${qs.ok} / ${qs.n}</b></div>${chips(['다음 문제','그만'])}`;
  }

  /* ---------- 의도 판단 ---------- */
  function respond(raw){
    const text=raw.trim(); if(!text) return '';
    const low=text.toLowerCase();

    const engPV = !/[가-힣]/.test(text) && toks(text).length>2 ? findAll(text) : [];
    if(quiz && engPV.length===0){ const g=gradeQuiz(text); if(g) return g; }
    if(engPV.length && !/(\bvs\.?\b|versus)/i.test(text)){
      return `문장 속 구동사를 찾았어요 🔍`+engPV.slice(0,3).map(p=>card(p)).join('')+(engPV.length>3?pvChips(engPV.slice(3)):'');
    }
    if(/^(그만|종료|stop|끝|quit)\s*[.!]?$/i.test(text)){ const r=quiz||qs.n?`퀴즈 끝! 최종 점수 <b>${qs.ok} / ${qs.n}</b> 👏`:'알겠어요!'; quiz=null; qs.n=qs.ok=0; return r+chips(['퀴즈 내줘','오늘의 구동사','도움말']); }
    if(/(다음\s*문제|퀴즈|문제\s*(내|줘)|quiz|테스트|시험\s*(내|봐))/i.test(text)) return newQuiz();
    if(/(도움|도와|help|사용법|뭘?\s*할\s*수|기능|무엇을|뭐\s*물어)/i.test(text)) return helpMsg();
    if(/(오늘의|랜덤|random|아무거나|추천|하나만)/i.test(text)){ const e=shuffle(curUnit?quizPool():entries)[0]; return `✨ <b>오늘의 구동사</b>${card(e.pv.toLowerCase())}${chips(['하나 더 추천','퀴즈 내줘'])}`; }

    // Unit 안내
    const um=low.match(/(?:unit|유닛|단원)\s*(\d{1,2})|(\d{1,2})\s*(?:과|단원|유닛)/);
    if(um){ const n=+(um[1]||um[2]); if(n>=1&&n<=25){ const L=entries.filter(e=>unitOf(e.id)===n); const u=[...new Set(L.map(e=>e.pv.toLowerCase()))];
      return `📘 <b>Unit ${n}</b> (No.${L[0].id}–${L[L.length-1].id}) 구동사 ${u.length}종${pvChips(u)}<a class="cb-go" href="unit.html?u=${n}">Unit ${n}로 이동 →</a>`; }
      return 'Unit은 1부터 25까지 있어요. 예: "Unit 3"'; }

    // 과거형 질문
    if(/(과거형|과거분사|past|변화형|활용)/i.test(text)){
      const T=toks(text); const v=T.map(w=>[...bases(w)].find(b=>IRR[b]||verbs.has(b))).find(Boolean);
      if(v){ const f=IRR[v]; return f? `<b>${v}</b> → 과거형 <b>${f[0]}</b> · 과거분사 <b>${f[1]}</b> (불규칙)<br>예: give up → <b>${IRR.give[0]} up</b> 처럼 <b>동사 부분만</b> 바뀌고 전치사/부사는 그대로예요.`
        : `<b>${v}</b>는 규칙동사예요 → <b>${v.replace(/e$/,'')}ed</b><br>구동사의 시제는 <b>동사 부분만</b> 바꿔요. 예: pick up → picked up`; }
    }

    // 문법 FAQ
    for(const f of FAQ){ if(f.k.test(text)) return f.a(); }

    // 전치사/부사 하나만 물을 때
    const pw=Object.keys(PART).find(p=>new RegExp(`(^|[^a-z])${p}([^a-z]|$)`).test(low));
    const found=findAll(text);
    if(pw && !found.length && (/(의미|뜻|느낌|들어간|구동사|목록|모아|list|전부|다\s*보여)/i.test(text) || toks(text).length===1)){
      const list=pvList.filter(p=>p.split(' ').slice(1).includes(pw));
      return `🔎 <b>${pw}</b>의 핵심 느낌: ${PART[pw][0]}<br><span class="cb-small">${PART[pw][1]}</span><br><br>이 사이트에서 <b>${pw}</b>가 들어간 구동사 ${list.length}종:${pvChips(list.slice(0,30))}${list.length>30?`<div class="cb-small">…외 ${list.length-30}개 (메인 페이지 검색에서 전체 보기)</div>`:''}`;
    }

    // 비교
    if(found.length>=2 && /(vs|차이|비교|다른|구별|헷갈|와|과|랑)/i.test(text)){
      const [a,b]=found;
      return `⚖️ <b>${esc(a)}</b> vs <b>${esc(b)}</b>${compareRow(a)}${compareRow(b)}<div class="cb-small">💡 뜻이 비슷하면 예문 속 상황(누가, 언제, 어떤 느낌)을 비교해 보세요.</div>`;
    }

    // 영어 구동사 찾기
    if(found.length){
      const wantEx=/(예문|example|문장)/i.test(text);
      return found.slice(0,3).map(p=>card(p,wantEx)).join('')+(found.length>3?pvChips(found.slice(3)):'')+chips(['퀴즈 내줘','목적어는 어디에?']);
    }

    // 동사 하나만 입력 (예: give)
    const T=toks(text);
    if(T.length && T.length<=3 && /^[a-z' ]+$/i.test(text.replace(/(로|으로|시작|구동사|들어간|뜻|은|는|\?)/g,'').trim())){
      const v=T.map(w=>[...bases(w)].find(b=>verbs.has(b))).find(Boolean);
      if(v){ const list=pvList.filter(p=>p.split(' ')[0]===v); return `<b>${v}</b>로 시작하는 구동사 ${list.length}종이에요. 눌러서 자세히 보세요!${pvChips(list)}`; }
    }

    // 한국어 뜻으로 찾기
    if(/[가-힣]/.test(text)){
      const ko=searchKo(text);
      if(ko.length===1) return `이렇게 말해요 👇${card(ko[0])}`;
      if(ko.length) return `"${esc(text.replace(KO_STOP,' ').trim())}"와 관련된 구동사예요. 눌러서 자세히 보세요!${pvChips(ko)}`;
    }

    // 철자 비슷한 것 추천
    if(/[a-z]/i.test(text)){
      const q=T.join(' ');
      const near=pvList.map(p=>[p,lev(q,p)]).sort((a,b)=>a[1]-b[1]).filter(x=>x[1]<=Math.max(2,Math.floor(q.length/3))).slice(0,5).map(x=>x[0]);
      if(near.length) return `혹시 이걸 찾으셨나요? 🤔${pvChips(near)}`;
      return `"${esc(text)}"은(는) 이 교재의 500개 구동사에 없어요 😅<br>철자를 확인하거나, 동사만 입력해 보세요 (예: <b>take</b>).${chips(['take','get','look','도움말'])}`;
    }
    return `음… 잘 이해하지 못했어요 😅 이렇게 물어보세요:${chips(['give up 뜻','포기하다 영어로','pick up vs drop off','up이 들어간 구동사','퀴즈 내줘','도움말'])}`;
  }
  function compareRow(p){ const L=groups.get(p); return `<div class="cb-cmp"><div class="cb-hd"><button class="cb-au" data-w="${L[0].id}">${ICON}</button><b class="cb-pv">${esc(L[0].pv)}</b></div>${L.map(e=>`<div class="cb-mn">• ${esc(e.mean)}</div><div class="cb-ex"><button class="cb-au" data-s="${e.id}">${ICON}</button><span>${hl(e.en)}</span></div>`).join('')}</div>`; }
  function helpMsg(){
    return `저는 이 사이트의 <b>구동사 500개</b>를 모두 알고 있는 도우미예요 🤖<br>이렇게 물어보세요:<br>
      • 뜻·예문·발음: <i>give up 뜻</i>, <i>take off 예문</i><br>
      • 문장 속 구동사 찾기: <i>She picked it up yesterday</i><br>
      • 한국어→영어: <i>포기하다 영어로</i><br>
      • 비교: <i>look for vs find out</i><br>
      • 전치사별: <i>off의 의미</i>, <i>up이 들어간 구동사</i><br>
      • 동사별: <i>take</i><br>
      • Unit 목록: <i>Unit 5</i><br>
      • 문법: <i>목적어는 어디에?</i>, <i>get 과거형</i>, <i>발음 팁</i><br>
      • 퀴즈: <i>퀴즈 내줘</i>${chips(['give up 뜻','포기하다 영어로','look for vs find out','퀴즈 내줘','목적어는 어디에?','오늘의 구동사'])}`;
  }

  /* ---------- UI ---------- */
  const css=`
  .cb-fab{position:fixed;right:20px;bottom:20px;z-index:90;display:flex;align-items:center;gap:8px;background:var(--navy,#1d2b53);color:#fff;border:0;border-radius:999px;padding:12px 18px 12px 14px;font-weight:800;font-size:15px;box-shadow:0 10px 30px rgba(22,33,58,.3);cursor:pointer;transition:.2s}
  .cb-fab:hover{transform:translateY(-2px);background:#2c3e78}
  .cb-fab .ic{width:30px;height:30px;border-radius:50%;background:var(--accent,#ff6b4a);display:grid;place-items:center;font-size:17px}
  .cb-fab.hide{opacity:0;pointer-events:none;transform:scale(.8)}
  .cb-panel{position:fixed;right:20px;bottom:20px;z-index:91;width:400px;max-width:calc(100vw - 24px);height:620px;max-height:calc(100vh - 40px);background:#fff;border-radius:22px;box-shadow:0 20px 60px rgba(22,33,58,.28);display:flex;flex-direction:column;overflow:hidden;transform:translateY(20px) scale(.97);opacity:0;pointer-events:none;transition:.22s}
  .cb-panel.open{transform:none;opacity:1;pointer-events:auto}
  .cb-top{background:var(--navy,#1d2b53);color:#fff;padding:14px 14px 14px 16px;display:flex;align-items:center;gap:10px}
  .cb-top .av{width:38px;height:38px;border-radius:12px;background:var(--accent,#ff6b4a);display:grid;place-items:center;font-size:20px}
  .cb-top b{display:block;font-size:16px}.cb-top small{color:#aab6d6;font-size:12px}
  .cb-top .sp{flex:1}
  .cb-top button{background:rgba(255,255,255,.12);border:0;color:#fff;border-radius:10px;width:34px;height:34px;font-size:15px;cursor:pointer}
  .cb-top button:hover{background:rgba(255,255,255,.24)}
  .cb-body{flex:1;overflow-y:auto;padding:16px 14px;background:#f6f4ef;display:flex;flex-direction:column;gap:10px;scroll-behavior:smooth}
  .cb-m{max-width:88%;font-size:14.5px;line-height:1.6;border-radius:16px;padding:10px 13px;word-break:keep-all;overflow-wrap:anywhere}
  .cb-m.bot{background:#fff;align-self:flex-start;border-top-left-radius:4px;box-shadow:0 1px 3px rgba(22,33,58,.08)}
  .cb-m.me{background:var(--navy,#1d2b53);color:#fff;align-self:flex-end;border-top-right-radius:4px}
  .cb-typing span{display:inline-block;width:7px;height:7px;border-radius:50%;background:#b8c0d4;margin:0 2px;animation:cbt 1s infinite}
  .cb-typing span:nth-child(2){animation-delay:.15s}.cb-typing span:nth-child(3){animation-delay:.3s}
  @keyframes cbt{50%{transform:translateY(-4px);opacity:.5}}
  .cb-card,.cb-cmp{border:1px solid #e3e7ef;border-radius:12px;padding:10px 11px;margin-top:8px;background:#fbfcfe}
  .cb-hd{display:flex;align-items:center;gap:8px}
  .cb-pv{font-size:17px;color:var(--navy,#1d2b53)}
  .cb-badge{font-size:11px;font-weight:800;background:#fff1ec;color:var(--accent,#ff6b4a);border-radius:999px;padding:1px 8px}
  .cb-sense{border-top:1px dashed #e3e7ef;margin-top:8px;padding-top:7px}
  .cb-sense:first-of-type{border-top:0;margin-top:4px;padding-top:0}
  .cb-mn{font-weight:700;color:#3d4a66}
  .cb-ex{display:flex;gap:7px;align-items:flex-start;margin-top:4px}
  .cb-ex span{padding-top:2px}
  .cb-ko{color:#7a849b;font-size:13px}
  .cb-tip{font-size:12.5px;color:#7a5a12;background:#fff7e6;border-radius:7px;padding:3px 8px;margin-top:5px;display:inline-block}
  .cb-note{font-size:12.5px;color:#245;background:#eef4ff;border-radius:7px;padding:4px 8px;margin-top:8px}
  .cb-go{display:inline-block;font-size:12px;font-weight:800;color:#3b82f6;margin-top:5px}
  .cb-au{flex:0 0 26px;width:26px;height:26px;border-radius:50%;border:0;background:#eef1f8;color:var(--navy,#1d2b53);display:inline-grid;place-items:center;cursor:pointer}
  .cb-au svg{width:12px;height:12px}.cb-au:hover,.cb-au.playing{background:var(--accent,#ff6b4a);color:#fff}
  .cb-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
  .cb-chip{font-size:13px;border:1.5px solid #dfe4ef;background:#fff;border-radius:999px;padding:4px 11px;cursor:pointer;font-weight:700;color:#2c3e78}
  .cb-chip small{font-weight:500;color:#7a849b}
  .cb-chip:hover{border-color:var(--accent,#ff6b4a);color:var(--accent,#ff6b4a)}
  .cb-opts{display:grid;gap:6px;margin-top:8px}
  .cb-opt{text-align:left;border:1.5px solid #dfe4ef;background:#fff;border-radius:10px;padding:7px 10px;font:inherit;font-size:14px;cursor:pointer}
  .cb-opt:hover{border-color:var(--navy,#1d2b53);background:#f3f6fc}
  .cb-blank{color:var(--accent,#ff6b4a)}
  .cb-small{font-size:12px;color:#7a849b;margin-top:4px}
  .cb-score{margin-top:6px;font-size:13px}
  .cb-in{display:flex;gap:8px;padding:10px;border-top:1px solid #e3e7ef;background:#fff}
  .cb-in input{flex:1;border:1.5px solid #e3e7ef;border-radius:12px;padding:10px 12px;font:inherit;font-size:15px;outline:none;min-width:0}
  .cb-in input:focus{border-color:var(--navy,#1d2b53)}
  .cb-in button{border:0;background:var(--accent,#ff6b4a);color:#fff;border-radius:12px;padding:0 16px;font-weight:800;cursor:pointer}
  .cb-m .hl{background:linear-gradient(transparent 55%,#ffe2b8 55%);font-weight:700;color:#000}
  .cb-m.me .hl{color:#fff;background:none}
  @media (max-width:640px){
    .cb-panel{right:0;bottom:0;width:100vw;max-width:100vw;height:100%;max-height:100%;border-radius:0}
    .cb-fab{right:14px;bottom:14px;padding:10px 14px 10px 10px;font-size:14px}
  }`;
  const st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);

  const fab=document.createElement('button'); fab.className='cb-fab'; fab.innerHTML='<span class="ic">💬</span>구동사 도우미'; fab.setAttribute('aria-label','구동사 도우미 챗봇 열기');
  const panel=document.createElement('div'); panel.className='cb-panel'; panel.setAttribute('role','dialog'); panel.setAttribute('aria-label','구동사 도우미 챗봇');
  panel.innerHTML=`<div class="cb-top"><div class="av">🤖</div><div><b>구동사 도우미</b><small>500개 구동사 무엇이든 물어보세요</small></div><span class="sp"></span>
    <button id="cbReset" title="대화 지우기">↺</button><button id="cbClose" title="닫기">✕</button></div>
    <div class="cb-body" id="cbBody"></div>
    <form class="cb-in" id="cbForm"><input id="cbInput" placeholder="예: give up 뜻 / 포기하다 영어로" autocomplete="off" enterkeyhint="send"><button type="submit">전송</button></form>`;
  document.body.appendChild(fab); document.body.appendChild(panel);
  const body=panel.querySelector('#cbBody'), input=panel.querySelector('#cbInput');

  function add(html,who){ const d=document.createElement('div'); d.className='cb-m '+who; d.innerHTML=html; body.appendChild(d); body.scrollTop=body.scrollHeight; return d; }
  function welcome(){
    body.innerHTML='';
    add(`안녕하세요! 👋 저는 <b>구동사 도우미</b>예요.<br>이 사이트의 구동사 500개의 뜻·예문·발음을 알려 주고, 퀴즈도 낼 수 있어요.${curUnit?`<br>지금은 <b>Unit ${curUnit}</b>을 공부 중이네요! "퀴즈"라고 하면 이 Unit에서 문제를 낼게요.`:''}
      ${chips(['give up 뜻','포기하다 영어로','look for vs find out','up이 들어간 구동사','목적어는 어디에?','퀴즈 내줘','오늘의 구동사','도움말'])}`,'bot');
  }
  function send(text){
    text=String(text).trim(); if(!text) return;
    add(esc(text),'me'); input.value='';
    const t=add('<span class="cb-typing"><span></span><span></span><span></span></span>','bot');
    setTimeout(()=>{ let r; try{ r=respond(text==='하나 더 추천'?'오늘의 구동사':text); }catch(err){ r='앗, 오류가 났어요. 다시 한 번 물어봐 주세요 🙏'; console.error(err); }
      const miss=/이 교재의 500개 구동사에 없어요|잘 이해하지 못했어요/.test(r);
      if(!miss){ t.innerHTML=r; body.scrollTop=body.scrollHeight; return; }
      askAI(text).then(a=>{ t.innerHTML=a; }).catch(()=>{ t.innerHTML=r; }).then(()=>{ body.scrollTop=body.scrollHeight; }); },380);
  }
  /* 교재에 없는 질문은 공용 AI 서버(dainedu-chat)가 답해요 */
  const AI_URL='https://dainedu-chat.buyeon-hwang.workers.dev', AI_HIST=[];
  async function askAI(q){
    AI_HIST.push({role:'user',content:q});
    const page=(document.querySelector('main')||document.body).innerText.slice(0,3000);
    const res=await fetch(AI_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({site:'eng_verb_500',cat:'en',lang:'en',uiLang:'ko',name:'구동사 500',title:document.title,page,persona:'너의 이름은 "구동사 도우미". 영어 구동사(phrasal verb) 학습 도우미로, 한국인 학습자에게 한국어로 짧게 설명하고 영어 예문과 뜻을 붙인다.',messages:AI_HIST.slice(-10)})});
    const j=await res.json().catch(()=>({}));
    if(!res.ok||!j.reply){ AI_HIST.pop(); throw new Error('ai'); }
    AI_HIST.push({role:'assistant',content:j.reply});
    return j.reply.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/^[-*] (.*)$/gm,'• $1').replace(/\n/g,'<br>')+'<br><small style="opacity:.6">🤖 AI 답변 — 교재 500개 목록 밖의 내용일 수 있어요.</small>';
  }
  function open(){ panel.classList.add('open'); fab.classList.add('hide'); if(!body.children.length) welcome(); setTimeout(()=>input.focus(),200); }
  function close(){ panel.classList.remove('open'); fab.classList.remove('hide'); }
  fab.onclick=open;
  panel.querySelector('#cbClose').onclick=close;
  panel.querySelector('#cbReset').onclick=()=>{ quiz=null; qs.n=qs.ok=0; welcome(); };
  panel.querySelector('#cbForm').onsubmit=ev=>{ev.preventDefault(); send(input.value);};
  document.addEventListener('keydown',ev=>{ if(ev.key==='Escape'&&panel.classList.contains('open')) close(); });
  panel.addEventListener('keydown',ev=>{ if(ev.key==='Escape') close(); });
  body.addEventListener('click',ev=>{
    const a=ev.target.closest('.cb-au');
    if(a){ const id=+(a.dataset.w||a.dataset.s); const e=entries[id-1]; return a.dataset.w?playWord(e,a):playSent(e,a); }
    const c=ev.target.closest('[data-q]'); if(c) return send(c.dataset.q);
    // 같은 Unit 안의 링크는 페이지 이동 없이 해당 카드로 스크롤
    const g=ev.target.closest('a.cb-go');
    if(g && curUnit){
      const m=g.getAttribute('href').match(/u=(\d+)(?:#e(\d+))?/);
      if(m && +m[1]===curUnit){
        ev.preventDefault();
        const tab=document.querySelector('#tabs button[data-t="learn"]'); if(tab) tab.click();
        if(m[2]){ const el=document.getElementById('e'+m[2]); if(el){ document.querySelectorAll('.lc.cur').forEach(x=>x.classList.remove('cur')); el.classList.add('cur'); el.scrollIntoView({behavior:'smooth',block:'center'}); } }
        if(window.innerWidth<=640) close();
      }
    }
  });
  // 키 입력이 다른 페이지 단축키(플래시카드 등)로 새지 않게
  panel.addEventListener('keydown',ev=>ev.stopPropagation());

  window.EV_CHAT={respond,open,send};
})();
