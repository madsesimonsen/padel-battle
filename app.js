// Padel Battle
{
// ---------- Tilstand og lagring ----------
// Alt ligger på telefonen først og sendes derefter til databasen. Har to telefoner
// rettet i det samme, flettes ændringerne kamp for kamp.
const $=q=>document.querySelector(q),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const LKEY='pb-link-v1',MKEY='pb-telefon-v1',DKEY='pb-kladde-v1';
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}},del(k){try{localStorage.removeItem(k)}catch{}}};
const CFG=window.PADEL_BATTLE||{};
// Et tilfældigt nummer, så appen kan se, om det er en anden telefon, der tæller. Det siger intet om, hvem man er.
const ME=ls.get(MKEY)||Math.random().toString(36).slice(2,10);ls.set(MKEY,ME);
const WKEY='pb-mig-v1';let MIG=ls.get(WKEY);
// Hvem styrer point: på én bane og i double én telefon ad gangen, på flere baner gerne flere.
const multi=g=>g.k!=='d'&&g.c>1;
const holders=g=>{const h=Object.entries(g?.ctl||{}).map(([id,x])=>({id,...x})).sort((x,y)=>y.at-x.at);return multi(g)?h:h.slice(0,1)};
const isCtl=g=>!!g&&holders(g).some(h=>h.id===ME),hname=h=>h.p&&byId(h.p)?.n||h.n,hnames=g=>holders(g).map(hname).join(' og ');
const grip=g=>{g.ctl={...(multi(g)?g.ctl:{}),[ME]:{p:MIG?.p||null,n:MIG?.n||'En telefon',at:Date.now()}}};
const other=(m,g=T())=>!!(m.log&&m.by&&m.by.id!==ME&&holders(g).some(h=>h.id===m.by.id)),claim=m=>{m.by={id:ME,at:Date.now()}};
function parseLink(s){const g=/[#&?]g=([\w-]{6,40})/.exec(s||''),k=/[#&?]k=([\w-]{8,60})/.exec(s||'');return g?{g:g[1],k:k?k[1]:null}:null}
function readLink(){ // et taste-link på telefonen bliver ikke glemt, fordi man åbner følg-linket
  const u=parseLink(location.hash),old=ls.get(LKEY);
  const l=u?(u.k||old?.g!==u.g?u:old):old;if(l)ls.set(LKEY,l);return l}
let LINK=null,RO=false,all=[],meta={},since=0,dirty=new Set(),sync='start',STORE='';
const clone=x=>JSON.parse(JSON.stringify(x)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function persist(){ls.set(STORE,{all,meta,since,dirty:[...dirty]})}
function loadLocal(){STORE='pb-data-'+LINK.g;const d=ls.get(STORE);if(d){all=d.all||[];meta=d.meta||{};since=d.since||0;dirty=new Set(d.dirty||[])}else{all=[];meta={};since=0;dirty=new Set()}}
function merge3(b,m,t){ // b: fælles udgangspunkt, m: min, t: den andens
  if(same(m,t)||same(b,m))return t;if(same(b,t))return m;
  if(Array.isArray(m)&&Array.isArray(t)){
    const B=Array.isArray(b)?b:[];if(m.length!==t.length&&(m.length<B.length||t.length<B.length))return m;
    const n=Math.max(m.length,t.length),o=[];for(let i=0;i<n;i++)o.push(i>=m.length?t[i]:i>=t.length?m[i]:i>=B.length?t[i]:merge3(B[i],m[i],t[i]));return o}
  if(m&&t&&typeof m==='object'&&typeof t==='object'&&!Array.isArray(m)&&!Array.isArray(t)){const o={};for(const k of new Set([...Object.keys(m),...Object.keys(t)])){const v=k in m&&k in t?merge3(b?.[k],m[k],t[k]):k in m?(b&&k in b&&same(b[k],m[k])?undefined:m[k]):(b&&k in b&&same(b[k],t[k])?undefined:t[k]);if(v!==undefined)o[k]=v}return o}
  return m}
// Et resultat er ét tal-par, og en boldlog er én tekst: de flettes aldrig halvt.
function mergeDoc(b,m,t){
  const atom=d=>{const c=clone(d);(c.rounds||[]).forEach(r=>r.m.forEach(x=>{x.s=JSON.stringify(x.s)}));if(c.sets!==undefined)c.sets=JSON.stringify(c.sets);return c};
  m=clone(m);t=clone(t);b=b&&clone(b);
  const one=(x,y,z)=>{const c=q=>JSON.stringify([q?.log||'',q?.by||null]);if(!x||!y||x.log===undefined||c(x)===c(y)||z&&(c(x)===c(z)||c(y)===c(z)))return;
    const[w,l]=(y.by?.at||0)>(x.by?.at||0)?[y,x]:[x,y];l.log=w.log;l.by=w.by;l.sv=w.sv};
  one(m,t,b);(m.rounds||[]).forEach((r,i)=>r.m.forEach((x,j)=>one(x,t.rounds?.[i]?.m[j],b?.rounds?.[i]?.m[j])));
  // en udskiftning vinder altid over et pladsbytte
  const hv=p=>JSON.stringify([...p].sort()),ud=(q,r,z)=>{if(q&&r&&z)for(const k of ['a','b'])if(q[k]&&r[k]&&z[k]){const o=hv(z[k]);if(hv(q[k])===o&&hv(r[k])!==o)q[k]=z[k];else if(hv(r[k])===o&&hv(q[k])!==o)r[k]=z[k]}};
  ud(m,t,b);(m.rounds||[]).forEach((r,i)=>r.m.forEach((x,j)=>ud(x,t.rounds?.[i]?.m[j],b?.rounds?.[i]?.m[j])));
  // et makkerpar flettes altid samlet, så to telefoner aldrig kan blande navnene
  const par=(d,f)=>{[d,...(d.rounds||[]).flatMap(r=>r.m)].forEach(q=>{for(const k of ['a','b'])if(k in q)q[k]=f(q[k])});return d},P=d=>par(clone(d),JSON.stringify);
  const o=par(merge3(b?P(atom(b)):{},P(atom(m)),P(atom(t))),s=>typeof s==='string'?JSON.parse(s):s);(o.rounds||[]).forEach(r=>r.m.forEach(x=>{x.s=JSON.parse(x.s)}));if(o.sets!==undefined)o.sets=JSON.parse(o.sets);
  if(o.rounds&&!o.del&&o.rounds.some(r=>!done(r)))o.done=false;o.upd=Math.max(m.upd||0,t.upd||0);return clone(o)}
function put(d){const i=all.findIndex(x=>x.id===d.id);if(i<0)all.push(d);else all[i]=d}
let ft;
function save(d){d.upd=Date.now();put(d);dirty.add(d.id);persist();clearTimeout(ft);ft=setTimeout(flush,180)}
async function rpc(fn,body){
  const h={apikey:CFG.key,'Content-Type':'application/json'};if(/^eyJ/.test(CFG.key))h.Authorization='Bearer '+CFG.key;
  const c=new AbortController(),to=setTimeout(()=>c.abort(),12000);
  try{const r=await fetch(CFG.url+'/rest/v1/rpc/'+fn,{method:'POST',headers:h,body:JSON.stringify(body),signal:c.signal});if(!r.ok)throw Error('http '+r.status);return await r.json()}finally{clearTimeout(to)}}
let busy=false;
async function flush(){
  if(busy||!dirty.size)return;busy=true;let sent=false,tries=0;
  try{while(dirty.size&&tries++<40){
    const id=[...dirty][0],d=all.find(x=>x.id===id);if(!d){dirty.delete(id);continue}
    const snap=clone(d),r=await rpc('pb_save',{p_view:LINK.g,p_key:LINK.k,p_id:id,p_rev:meta[id]?.rev||0,p_data:snap});
    const now=all.find(x=>x.id===id);
    if(r.ok){meta[id]={rev:r.rev,base:snap};if(same(now,snap))dirty.delete(id);sent=true;setSync('ok')}
    else if(r.error==='conflict'){const mg=mergeDoc(meta[id]?.base,now,r.data);meta[id]={rev:r.rev,base:clone(r.data)};put(mg);if(mg.rounds&&!mg.del)mexAdd(mg);if(same(mg,r.data))dirty.delete(id);changed()}
    else{setSync(r.error==='key'||r.error==='link'?'link':'fejl');break}
    persist()}
  }catch{setSync('fejl')}
  busy=false;persist();if(sent)ping()}
let pulling=false;
async function pull(){
  if(pulling||!LINK||!CFG.url)return;pulling=true;
  try{const r=await rpc('pb_read',{p_view:LINK.g,p_since:since});
    if(!r.ok){setSync('link');return}
    let ch=false;
    for(const x of r.docs){if((meta[x.id]?.rev||0)>=x.rev)continue;const mine=all.find(d=>d.id===x.id);ch=true;
      if(dirty.has(x.id)&&mine){const mg=mergeDoc(meta[x.id]?.base,mine,x.data);put(mg);if(mg.rounds&&!mg.del)mexAdd(mg);if(same(mg,x.data))dirty.delete(x.id)}else put(clone(x.data));
      meta[x.id]={rev:x.rev,base:x.data}}
    const first=sync==='start';since=Math.max(since,r.rev);persist();setSync('ok');if(ch||first)changed();flush()
  }catch{setSync('fejl')}finally{pulling=false}}
function setSync(s){sync=s;const e=$('.sync');if(e)e.textContent=syncTxt()}
const syncTxt=()=>sync==='link'?'Linket virker ikke længere. Bed om et nyt.':sync==='fejl'?(dirty.size?'Ingen forbindelse. Gemt på telefonen og sendes, når der er net.':'Ingen forbindelse. Viser det seneste, telefonen har hentet.'):'';
// Live: et lille "der er nyt"-signal får de andre telefoner til at hente ændringerne.
let chan=null;
function ping(){try{chan?.send({type:'broadcast',event:'nyt',payload:{}})}catch{}}
function goLive(){if(!window.supabase||chan)return;try{const c=window.supabase.createClient(CFG.url,CFG.key,{auth:{persistSession:false,autoRefreshToken:false}});
  chan=c.channel('pb-'+LINK.g).on('broadcast',{event:'nyt'},()=>pull()).subscribe(s=>{if(s==='SUBSCRIBED')pull()})}catch(e){console.warn(e)}}
setInterval(()=>{if(!document.hidden){if(dirty.size)flush();pull()}},12000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)pull()});addEventListener('online',()=>{flush();pull()});
// ---------- Kampprogram ----------
// Startere for perfekt fordelte programmer: alle er makkere én gang og modstandere to gange.
const START={4:[[-1,1,0,2]],5:[[1,4,2,3]],8:[[-1,0,4,6],[1,5,2,3]],9:[[1,2,3,6],[4,8,7,5]],12:[[-1,6,7,10],[0,2,4,5],[1,8,3,9]],13:[[1,11,5,12],[2,10,3,7],[4,6,8,9]],16:[[-1,5,7,14],[0,11,8,10],[1,6,9,12],[2,3,4,13]],17:[[1,11,3,15],[2,4,13,14],[5,9,8,16],[6,12,7,10]],20:[[-1,10,3,7],[0,5,1,18],[2,8,12,13],[4,16,11,14],[6,15,9,17]],21:[[1,16,2,10],[3,7,11,13],[4,20,6,9],[5,17,8,18],[12,19,14,15]],24:[[-1,18,15,17],[0,14,9,10],[1,5,7,12],[2,22,11,19],[3,20,4,16],[6,13,8,21]]};
const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const range=n=>[...Array(n).keys()];

// Tæller makkere, modstandere og oversiddere i de runder, der allerede ligger fast.
function tally(past,max){
  const P=range(max).map(()=>Array(max).fill(0)),O=range(max).map(()=>Array(max).fill(0)),rest=Array(max).fill(0),last=Array(max).fill(-9);
  past.forEach((r,i)=>{r.m.forEach(m=>addMatch(P,O,m.a,m.b));r.rest.forEach(x=>{rest[x]++;last[x]=i})});
  return{P,O,rest,last};
}
function addMatch(P,O,a,b){
  for(const s of[a,b])if(s.length>1){P[s[0]][s[1]]++;P[s[1]][s[0]]++}
  for(const x of a)for(const y of b){O[x][y]++;O[y][x]++}
}
function pickRest(ids,k,h,loose){
  if(!k)return[];
  return shuf(ids).sort((a,b)=>h.rest[a]-h.rest[b]||(loose?0:h.last[a]-h.last[b])).slice(0,k);
}
// Nye spillere skal ikke sidde over flere gange i træk for at "indhente" de andre.
function levelRests(h,ids,past){
  const seen=new Set(past.flatMap(r=>[...r.rest,...r.m.flatMap(m=>[...m.a,...m.b])]));
  const old=ids.filter(x=>seen.has(x));if(!old.length)return;
  const top=Math.max(...old.map(x=>h.rest[x]));
  ids.forEach(x=>{if(!seen.has(x))h.rest[x]=top});
}
// ids: spillere (eller hold), c: baner, R: antal runder, team: faste makkere, past: låste runder
function schedule({ids,c,R,team=false,past=[],ms=140}){
  const g=team?2:4,u=ids.length;c=Math.min(c,Math.floor(u/g));
  if(c<1||R<1)return[];
  if(!past.length&&c===Math.floor(u/g)){
    const s=shuf(ids);
    if(team){ // alle mod alle
      const a=u%2?[...s,-1]:s,N=a.length,out=[];
      for(let r=0;r<R;r++){const k=r%(N-1),w=[a[0],...range(N-1).map(i=>a[1+(i+k)%(N-1)])],m=[],rest=[];
        for(let i=0;i<N/2;i++){const x=w[i],y=w[N-1-i];if(x<0||y<0)rest.push(x<0?y:x);else m.push((r+i)%2?{a:[y],b:[x]}:{a:[x],b:[y]})}
        out.push({m:shuf(m),rest})}
      return out;
    }
    if(START[u]){
      const N=u%4?u:u-1,add=(x,r)=>x<0?u-1:u===9?(x%3+r%3)%3+3*(((x/3|0)+(r/3|0))%3):(x+r)%N;
      return range(R).map(i=>{const r=i%N;return{m:shuf(START[u].map(q=>{const[a,b,d,e]=q.map(x=>s[add(x,r)]);return{a:[a,b],b:[d,e]}})),rest:u%4?[s[add(0,r)]]:[]}});
    }
  }
  const max=Math.max(...ids,...past.flatMap(r=>[...r.rest,...r.m.flatMap(m=>[...m.a,...m.b])]))+1;
  const end=Date.now()+ms;let best=null,bc=Infinity;
  do{
    const h=tally(past,max);levelRests(h,ids,past);
    const out=[],loose=Math.random()<.6;let back=0;
    const cost=w=>{ // w: 4 pladser (2 for hold) i én kamp
      if(team){const o=h.O[w[0]][w[1]];return o*o*10+o}
      const p=h.P[w[0]][w[1]],q=h.P[w[2]][w[3]];let s=40*(p+p*p+q+q*q);
      for(const x of[w[0],w[1]])for(const y of[w[2],w[3]]){const o=h.O[x][y];s+=2*o+3*o*o}
      return s};
    for(let r=0;r<R;r++){
      const rest=pickRest(ids,u-c*g,h,loose),play=shuf(ids.filter(x=>!rest.includes(x)));
      const M=range(c).map(i=>play.slice(i*g,i*g+g)),K=M.map(cost);
      for(let t=0;t<60*c*g;t++){
        const i=Math.random()*c|0,j=Math.random()*c|0,a=Math.random()*g|0,b=Math.random()*g|0;
        if(i===j&&a===b)continue;
        const sw=()=>{const v=M[i][a];M[i][a]=M[j][b];M[j][b]=v};sw();
        const ci=cost(M[i]),cj=cost(M[j]),d=i===j?ci-K[i]:ci+cj-K[i]-K[j];
        if(d<=0){K[i]=ci;K[j]=cj}else sw();
      }
      const m=M.map(w=>({a:w.slice(0,g/2),b:w.slice(g/2)}));
      m.forEach(x=>addMatch(h.P,h.O,x.a,x.b));rest.forEach(x=>{if(h.last[x]===past.length+r-1)back++;h.rest[x]++;h.last[x]=past.length+r});
      out.push({m,rest});
    }
    let s=u>2*c*g?0:back*6;for(const x of ids)for(const y of ids)if(x<y){const p=h.P[x][y],o=h.O[x][y];s+=40*p*p+3*o*o}
    if(s<bc){bc=s;best=out}
  }while(Date.now()<end);
  return best;
}
// Mexicano: næste runde efter stillingen. order = spillere, bedste først.
function mexNext({order,c,past}){
  const u=order.length;c=Math.min(c,Math.floor(u/4));
  const h=tally(past,Math.max(...order,...past.flatMap(r=>[...r.rest,...r.m.flatMap(m=>[...m.a,...m.b])]))+1);levelRests(h,order,past);
  const rest=pickRest(order,u-c*4,h),p=(past.length?order:shuf(order)).filter(x=>!rest.includes(x));
  return{m:range(c).map(i=>{const q=p.slice(i*4,i*4+4);return{a:[q[0],q[3]],b:[q[1],q[2]]}}),rest};
}
// Antal runder: full = alle har spillet med (eller mod) alle, even = alle sidder over lige meget
const gcd=(a,b)=>b?gcd(b,a%b):a;
function roundHints(mode,n,c){
  const team=mode==='hold',u=team?n/2:n,g=team?2:4;c=Math.min(c,Math.floor(u/g));
  const step=u/gcd(u,c*g),need=Math.ceil(u*(u-1)/2/(c*(team?1:2)));
  const full=Math.ceil(need/step)*step;
  let rec=mode==='mex'?Math.max(1,Math.round(7/step))*step:full;
  if(rec>12)rec=step>12?8:Math.floor(12/step)*step;
  return{step,full,rec};
}
// ---------- Stilling ----------
const done=r=>r.m.every(m=>m.s);
const comp=t=>t.bye?Math.ceil(t.pts/2):0;
function table(t,upto=t.rounds.length){
  const team=t.mode==='hold';
  const rows=(team?t.teams:t.players).map((x,i)=>({i,name:team?x.map(k=>pname(t.players[k])).join(' / '):pname(x),out:team?false:x.left!=null,p:0,k:0,w:0,d:0,l:0,by:0}));
  const key=s=>team?[t.teams.findIndex(x=>x.includes(s[0]))]:s;
  t.rounds.slice(0,upto).forEach((r,ri)=>{
    const on=new Set();
    r.m.forEach(m=>{for(const[s,me,ot]of[[m.a,0,1],[m.b,1,0]])for(const k of key(s)){on.add(k);if(!m.s)continue;const q=rows[k];q.p+=m.s[me];q.k++;m.s[me]>m.s[ot]?q.w++:m.s[me]<m.s[ot]?q.l++:q.d++}});
    if(done(r)&&comp(t))rows.forEach(q=>{const left=team?null:t.players[q.i].left;if(!on.has(q.i)&&!r.drop?.includes(q.i)&&(left==null||ri<left)){q.p+=comp(t);q.by++}});
  });
  rows.sort((a,b)=>b.p-a.p||b.w-a.w||b.p/(b.k||1)-a.p/(a.k||1)||a.name.localeCompare(b.name,'da'));
  rows.forEach((q,i)=>{const o=rows[i-1];q.pos=o&&o.p===q.p&&o.w===q.w?o.pos:i+1});
  return rows;
}
// Serv: k bolde i træk
const serveRun=p=>p%16===0?4:p>24&&p%8===0?p/8:p%4===0&&p<=28?p/4:4;
// ---------- Double: rigtig padelscore ----------
// log er én tekst med a og b for hver vunden bold. Alt andet regnes ud fra den.
function dcalc(d){
  const need=(d.best+1)/2,sets=[],won=[0,0];let g=[0,0],p=[0,0],tot=0,win=null;
  for(const c of d.log||''){if(win!=null)break;const i=c==='a'?0:1,o=1-i,tb=g[0]===6&&g[1]===6;p[i]++;
    if(tb?p[i]>=7&&p[i]-p[o]>=2:p[i]>=4&&(d.gp||p[i]-p[o]>=2)){g[i]++;tot++;p=[0,0];
      if(g[i]===7||g[i]>=6&&g[i]-g[o]>=2){sets.push(g);won[i]++;g=[0,0];if(won[i]===need)win=i}}}
  const tb=g[0]===6&&g[1]===6,k=p[0]+p[1],N=['0','15','30','40'];
  const lab=i=>tb?p[i]:p[i]<4&&p[1-i]<4?N[p[i]]:p[i]===p[1-i]?'40':p[i]>p[1-i]?'F':'40';
  return{sets,won,g,p,tb,win,lab,gold:d.gp&&!tb&&p[0]===3&&p[1]===3,serve:tb?tot+Math.floor((k+1)/2):tot,right:k%2===0}}
const okSet=([a,b])=>{const h=Math.max(a,b),l=Math.min(a,b);return h===6&&l<=4||h===7&&(l===5||l===6)};
// Resultat af tastede sæt. Kun en kamp, der er spillet færdig, får en vinder.
function setsResult(sets,best){const need=(best+1)/2,w=[0,0];
  for(let i=0;i<sets.length;i++){if(!okSet(sets[i])||Math.max(...w)===need)return{won:w,win:null,bad:i};w[sets[i][0]>sets[i][1]?0:1]++}
  return{won:w,win:w[0]===need?0:w[1]===need?1:null,bad:-1}}
function dview(d){ // det, der vises: sæt, vundne sæt og vinder
  if(d.sets){const w=[0,0];d.sets.forEach(s=>{if(okSet(s))w[s[0]>s[1]?0:1]++});return{sets:d.sets,won:w,win:d.win,live:false}}
  const c=dcalc(d),open=c.win==null&&(c.g[0]||c.g[1]);return{sets:open?[...c.sets,c.g]:c.sets,won:c.won,win:c.win,live:!d.done,c}}
// ---------- Statistik ----------
function stats(){
  const S={},P=id=>S[id]??={d:0,w:0,l:0,un:0,form:[],mate:{},vs:{},t:0,tw:0,bw:0,bt:0,mw:0,mu:0,mn:0,tm:{},last:0},bump=(o,k,w,n=1)=>{const x=o[k]??={w:0,n:0};x.w+=w;x.n+=n};
  for(const d of games()){const at=d.start;
    if(d.k==='d'){if(!d.done)continue;[[d.a,d.b,0],[d.b,d.a,1]].forEach(([me,ot,i])=>me.forEach(id=>{const s=P(id);s.last=Math.max(s.last,at);if(d.win==null){s.un++;return}
      const w=d.win===i?1:0;s.d++;w?s.w++:s.l++;s.form.push([at,w]);bump(s.mate,me.find(x=>x!==id),w);ot.forEach(o=>bump(s.vs,o,w))}))}
    else{const id=i=>d.players[i].pid;
      if(d.done){const R=table(d);R.forEach(q=>(d.teams?d.teams[q.i]:[q.i]).forEach(i=>{if(!q.k)return;const s=P(id(i));s.t++;s.last=Math.max(s.last,at);if(q.pos===1)s.tw++}))}
      d.rounds.forEach(r=>r.m.forEach(m=>{if(!m.s)return;[[m.a,0],[m.b,1]].forEach(([x,i])=>x.forEach(y=>{const s=P(id(y));s.bw+=m.s[i];s.bt+=d.pts;s.mn++;if(m.s[i]>m.s[1-i])s.mw++;else if(m.s[i]===m.s[1-i])s.mu++;const k=id(x.find(z=>z!==y));bump(s.tm,k,m.s[i],d.pts);s.tm[k].g=(s.tm[k].g||0)+1;s.tm[k].v=(s.tm[k].v||0)+(m.s[i]>m.s[1-i]?1:0)}))}))}}
  Object.values(S).forEach(s=>s.form=s.form.sort((a,b)=>b[0]-a[0]).slice(0,5).map(x=>x[1]).reverse());return S}
// ---------- 3D-arena ----------
// Banen er bygget i meter: 10 x 20, net i z=0, servelinjer 6,95 m fra nettet.
let scene3=null;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const VIEW={home:{p:[8.2,10.5,20.5],l:[0,-.6,-.8],f:50},setup:{p:[-7,15,18],l:[0,0,-1],f:52},play:{p:[5,19,15],l:[0,0,0],f:52},result:{p:[-5.5,3.4,15],l:[0,2.6,0],f:58},live:{p:[0,24.500,10.5],l:[0,0,1.1],f:50}};
function makeScene(){
  const X=THREE,cv=$('#gl'),R=new X.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});
  R.outputEncoding=X.sRGBEncoding;R.toneMapping=X.LinearToneMapping;R.toneMappingExposure=.92;R.shadowMap.enabled=true;R.shadowMap.type=X.PCFSoftShadowMap;
  const S3=new X.Scene();S3.background=new X.Color('#0b0d12');S3.fog=new X.Fog('#0b0d12',34,75);
  const cam=new X.PerspectiveCamera(50,1,.1,150);
  const tex=(w,h,draw,o={})=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new X.CanvasTexture(c);if(!o.raw)t.encoding=X.sRGBEncoding;t.anisotropy=8;if(o.rep){t.wrapS=t.wrapT=X.RepeatWrapping;t.repeat.set(...o.rep)}return t};
  const std=o=>new X.MeshStandardMaterial(o),add=(g,m,x=0,y=0,z=0)=>{const q=new X.Mesh(g,m);q.position.set(x,y,z);S3.add(q);return q};
  // Omgivelser, som glas og stål spejler
  const env=new X.Scene();env.background=new X.Color('#1b1e26');[[0,9,-9,14,1.2],[0,9,9,14,1.2],[-9,6,0,1.5,9],[9,6,0,1.5,9]].forEach(([x,y,z,w,h])=>{const m=new X.Mesh(new X.PlaneGeometry(w,h),new X.MeshBasicMaterial({color:new X.Color(7,8,10),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);env.add(m)});
  const pm=new X.PMREMGenerator(R),em=pm.fromScene(env,.03).texture;S3.environment=em;
  // Gulv og kunstgræs
  const ground=add(new X.PlaneGeometry(120,120),std({color:'#14171d',roughness:.6,metalness:.1,envMapIntensity:.2}),0,-.03,0);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;
  const turf=tex(1024,2048,(c,w,h)=>{c.fillStyle='#1450e6';c.fillRect(0,0,w,h);for(let i=0;i<90000;i++){c.fillStyle=Math.random()<.5?'rgba(255,255,255,.07)':'rgba(0,10,80,.12)';c.fillRect(Math.random()*w,Math.random()*h,1.500,4)}
    const k=w/10;c.fillStyle='#fff';const ln=(x,y,a,b)=>c.fillRect(x*k,y*k,a*k,b*k);ln(0,3.02,10,.07);ln(0,16.91,10,.07);ln(4.965,3.05,.07,13.9)});
  const t=add(new X.PlaneGeometry(10,20),std({map:turf,roughness:.95,envMapIntensity:.12}));t.rotation.x=-Math.PI/2;t.receiveShadow=true;
  // Glas, stål og trådnet
  const sheen=tex(128,192,(c,w,h)=>{c.fillStyle='rgba(215,222,235,.14)';c.fillRect(0,0,w,h);c.fillStyle='rgba(255,255,255,.3)';c.beginPath();c.moveTo(w*.1,h);c.lineTo(w*.62,0);c.lineTo(w*.92,0);c.lineTo(w*.4,h);c.fill();c.fillStyle='rgba(255,255,255,.16)';c.beginPath();c.moveTo(w*.5,h);c.lineTo(w,h*.02);c.lineTo(w,h*.16);c.lineTo(w*.58,h);c.fill();c.strokeStyle='rgba(235,244,255,.95)';c.lineWidth=3;c.strokeRect(0,0,w,h)}),
    gm=new X.MeshPhysicalMaterial({map:sheen,emissive:'#8d939f',emissiveIntensity:.22,transparent:true,opacity:.95,roughness:.04,metalness:.1,clearcoat:1,envMapIntensity:1.9,side:2,depthWrite:false}),st=std({color:'#eceef2',metalness:.55,roughness:.35,envMapIntensity:.8}),edge=new X.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.75});
  const wire=tex(64,64,(c,w)=>{c.strokeStyle='#fff';c.lineWidth=8;c.strokeRect(0,0,w,w)},{rep:[1,1]});
  const fence=(w,h)=>{const q=wire.clone();q.needsUpdate=true;q.repeat.set(w*5,h*5);return new X.MeshBasicMaterial({map:q,alphaMap:q,color:'#e6e9f0',transparent:true,opacity:.5,side:2,depthWrite:false})};
  const wall=(x,z,w,h,ry,y=0,mesh)=>{const m=add(new X.PlaneGeometry(w-.04,h),mesh?fence(w,h):gm,x,y+h/2,z);m.rotation.y=ry;if(!mesh){const e=add(new X.BoxGeometry(w-.04,.045,.045),edge,x,y+h,z);e.rotation.y=ry;e.userData.side=x}m.userData.side=x;return m};
  const post=(x,z,h)=>{const m=add(new X.BoxGeometry(.09,h,.09),st,x,h/2,z);m.castShadow=true;m.userData.side=x;m.userData.post=true};
  for(const s of[-1,1]){for(let i=0;i<5;i++)wall(-4+i*2,s*10,2,3,0);for(let i=0;i<=5;i++)post(-5+i*2,s*10,4);wall(0,s*10,10,1,0,3,true);
    for(const q of[-1,1]){wall(q*5,s*9,2,3,Math.PI/2);wall(q*5,s*7,2,2,Math.PI/2);wall(q*5,s*9,2,1,Math.PI/2,3,true);wall(q*5,s*7,2,1,Math.PI/2,2,true);wall(q*5,s*3.6,4.8,3,Math.PI/2,0,true);for(const[z,h]of[[8,4],[6,3],[3.6,3],[1.2,3]])post(q*5,s*z,h)}}
  // Net
  const nt=tex(64,64,(c,w)=>{c.strokeStyle='#fff';c.lineWidth=7;c.strokeRect(0,0,w,w)},{rep:[90,8]});
  const net=add(new X.PlaneGeometry(10,.86),new X.MeshBasicMaterial({map:nt,alphaMap:nt,color:'#15181f',transparent:true,opacity:.85,side:2}),0,.43,0);
  add(new X.BoxGeometry(10,.08,.05),std({color:'#fff',roughness:.5}),0,.88,0).castShadow=true;for(const q of[-1,1]){const m=add(new X.CylinderGeometry(.06,.06,1,16),st,q*5,.5,0);m.castShadow=true}
  S3.add(new X.HemisphereLight('#ffffff','#2a2d36',.42));
  const sp=(x,z,i,sh)=>{const l=new X.SpotLight('#fffaf0',i,60,.85,.6,1);l.position.set(x,15,z);l.target.position.set(0,0,z*.2);S3.add(l,l.target);if(sh){l.castShadow=true;l.shadow.mapSize.set(1024,1024);l.shadow.bias=-.0006;l.shadow.radius=5}};sp(-8,-7,.95,true);sp(8,8,.6,false);
  // Bold med rigtig søm
  const seam=[];for(let i=0;i<260;i++){const a=i/260*Math.PI*2;seam.push([.75*Math.cos(a)+.25*Math.cos(3*a),.75*Math.sin(a)-.25*Math.sin(3*a),.866*Math.sin(2*a)])}
  const bt=tex(320,160,(c,w,h)=>{const d=c.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const th=(y+.5)/h*Math.PI,ph=x/w*Math.PI*2,px=-Math.cos(ph)*Math.sin(th),py=Math.cos(th),pz=Math.sin(ph)*Math.sin(th);let m=-1;for(const s of seam){const v=s[0]*px+s[1]*py+s[2]*pz;if(v>m)m=v}
    const e=Math.acos(Math.min(1,m)),k=Math.max(0,Math.min(1,(.085-e)/.03)),n=.86+Math.random()*.2,i=(y*w+x)*4;d.data[i]=(214*n)*(1-k)+250*k;d.data[i+1]=(238*n)*(1-k)+250*k;d.data[i+2]=(38*n)*(1-k)+240*k;d.data[i+3]=255}c.putImageData(d,0,0)});
  const ball=add(new X.SphereGeometry(1,40,28),std({map:bt,roughness:.85,envMapIntensity:.5}));ball.castShadow=true;
  // Kampkortenes bane fotograferes én gang fra siden
  const near=S3.children.filter(o=>o.userData.side===5||o.userData.post);near.forEach(o=>o.visible=false);ball.visible=false;
  R.setPixelRatio(1);R.setSize(1000,645,false);cam.aspect=1000/645;cam.fov=29;cam.position.set(15.5,25,0);cam.lookAt(.1,0,0);cam.updateProjectionMatrix();S3.fog.far=200;R.render(S3,cam);
  document.documentElement.style.setProperty('--court',`url(${cv.toDataURL('image/jpeg',.88)})`);near.forEach(o=>o.visible=true);ball.visible=true;S3.fog.far=75;
  // Konfetti
  const N=170,cf=new X.InstancedMesh(new X.PlaneGeometry(.16,.1),new X.MeshStandardMaterial({side:2,roughness:.4}),N),cd=range(N).map(()=>({x:(Math.random()-.5)*13,y:4+Math.random()*11,z:(Math.random()-.3)*12,v:1.1+Math.random()*1.3,a:Math.random()*6,s:2+Math.random()*4}));cd.forEach((_,i)=>cf.setColorAt(i,new X.Color(['#d8f020','#ffffff','#2a6cf5','#ffffff'][i%4])));cf.visible=false;cf.frustumCulled=false;S3.add(cf);
  const ob=new X.Object3D(),V3=a=>new X.Vector3(...a);
  let cur={p:V3(calm?VIEW.home.p:[14,5,26]),l:V3([0,1,0]),f:58},goal=VIEW.home,view='home',shot=null,bp=V3([0,1,0]),last=0,run=false,still=0,cfT=0,serve=null;
  function size(){const w=innerWidth,h=innerHeight;R.setPixelRatio(Math.min(devicePixelRatio||1,2));R.setSize(w,h,false);cam.aspect=w/h;wake()}
  function frame(now){
    if(document.hidden){run=false;return}
    const dt=Math.min(.05,(now-last)/1000||.016);last=now;const k=calm?1:1-Math.exp(-dt*3.4);
    cur.p.lerp(V3(goal.p),k);cur.l.lerp(V3(goal.l),k);cur.f+=(goal.f-cur.f)*k;
    let move=cur.p.distanceTo(V3(goal.p))>.01;
    const wide=Math.max(1,(390/844)/cam.aspect),zoom=cam.aspect>.75?1.1:1;
    cam.fov=Math.min(80,cur.f*wide*zoom);cam.position.copy(cur.p);
    if(view==='home'&&!calm){const s=now/1000;cam.position.applyAxisAngle(new X.Vector3(0,1,0),Math.sin(s*.16)*.2);const c=(s*.62)%1,y=.62+Math.abs(4*c*(1-c))*3.1;bp.set(.3,y,3.4);ball.scale.setScalar(.62);ball.rotation.set(s*1.300,s*.9,.4);move=true}
    else if(view==='home'){bp.set(.3,1.9,3.4);ball.scale.setScalar(.62)}
    else if(view==='live'){ball.scale.setScalar(.42);if(shot){shot.t=Math.min(1,shot.t+dt*(calm?99:1.9));const q=shot.t;bp.lerpVectors(shot.a,shot.b,q);bp.y=.42+Math.sin(q*Math.PI)*3.2;ball.rotation.x+=dt*14*shot.d;move=true;if(q>=1)shot=null}}
    else if(view==='result'){bp.set(0,.7,4);ball.scale.setScalar(.7);ball.rotation.y+=dt*.8;
      cfT+=dt;if(cfT<9&&!calm){cf.visible=true;cd.forEach((c,i)=>{const y=c.y-cfT*c.v;ob.position.set(c.x+Math.sin(cfT*2+c.a)*.35,Math.max(.02,y),c.z);const f=y>.02?1:0;ob.rotation.set(f*(cfT*c.s+c.a)+(f?0:Math.PI/2),f*cfT*c.s*.7,c.a);ob.updateMatrix();cf.setMatrixAt(i,ob.matrix)});cf.instanceMatrix.needsUpdate=true;move=true}}
    else{bp.set(2.2,.42,5);ball.scale.setScalar(.42)}
    ball.position.copy(bp);cam.lookAt(cur.l);cam.updateProjectionMatrix();R.render(S3,cam);
    still=move?0:still+1;if(still>3){run=false;return}requestAnimationFrame(frame)}
  function wake(){still=0;if(!run){run=true;last=performance.now();requestAnimationFrame(frame)}}
  addEventListener('resize',size);document.addEventListener('visibilitychange',()=>document.hidden||wake());
  document.body.classList.add('gl');size();
  return{go(v){if(v!==view){view=v;goal=VIEW[v];cfT=0;cf.visible=false;if(v==='live')bp.set(...(serve||[2,.42,8]));wake()}},
    hit(s){const z=s==='a'?6.2:-6.2;shot={a:new X.Vector3((Math.random()-.5)*5,.42,-Math.sign(-z)*-1*0+(s==='a'?6.5:-6.5)),b:new X.Vector3((Math.random()<.5?-1:1)*(1.8+Math.random()*2),.42,0),t:0,d:s==='a'?-1:1};shot.a.copy(bp);shot.a.y=.42;shot.b.z=s==='a'?5+Math.random()*3.400:-5-Math.random()*3.4;
      if(Math.sign(shot.a.z)===Math.sign(shot.b.z))shot.a.z*=-1;wake()}};
}
const viewOf=()=>V.p==='who'?'home':V.p==='play'?(V.tab==='resultat'?'result':'play'):['home','setup','live'].includes(V.p)?V.p:'play';
function load3(){const s=document.createElement('script');s.src='lib/three.min.js';s.onload=()=>{try{scene3=makeScene();scene3.go(viewOf())}catch(e){document.body.classList.remove('gl');console.warn(e)}};document.head.append(s)}
// ---------- App ----------
const MODE={am:['Americano','Ny makker hver runde. Alle samler egne point.'],mex:['Mexicano','Kampene sættes efter stillingen. Nr.\u00a01 og 4 møder nr.\u00a02 og\u00a03.'],hold:['Hold-Americano','Faste makkere. Holdene møder hinanden på skift.'],dbl:['Double','To hold og rigtig score med partier og sæt.']};
const nyKladde=()=>({mode:'am',names:[],c:1,cn:[],pts:24,own:false,R:0,auto:true,bye:true,best:3,gp:true,date:''});
let D=nyKladde(),V={p:'home'},sh=null,pv=null,pick=null;
const T=()=>all.find(t=>t.id===V.id),byId=id=>all.find(x=>x.id===id),games=()=>all.filter(x=>!x.del&&x.k!=='p').sort((a,b)=>b.start-a.start),people=()=>all.filter(x=>x.k==='p'&&!x.del).sort((a,b)=>a.n.localeCompare(b.n,'da'));
const pname=p=>p.pid&&byId(p.pid)?.n||p.n||'Ukendt',pn_=id=>byId(id)?.n||'Ukendt',uid=c=>c+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function person(n){const x=people().find(p=>p.n.toLowerCase()===n.toLowerCase());if(x)return x;const p={id:uid('p'),k:'p',n};save(p);return p}

// ---------- Tegninger ----------
const S=(d,x='')=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${x}>${d}</svg>`;
const I={swap:S('<path d="M4 9h15M15 5l4 4-4 4M20 15H5M9 11l-4 4 4 4" transform="translate(0 0)"/>'),ends:S('<path d="M8 20V5M4 9l4-4 4 4M16 4v15M12 15l4 4 4-4"/>'),ok:S('<path d="M5 12.500l4.500 4.500L19 7.500"/>'),eye:S('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>'),share:S('<path d="M12 15V3M8 6.500L12 3l4 3.500M6 11H5v10h14V11h-1"/>'),pen:S('<path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19z"/>'),back:S('<path d="M15 5l-7 7 7 7"/>'),plus:S('<path d="M12 5v14M5 12h14"/>'),minus:S('<path d="M5 12h14"/>'),x:S('<path d="M6 6l12 12M18 6L6 18"/>'),more:S('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.6"/>'),undo:S('<path d="M9 7L4 12l5 5M4 12h10a6 6 0 010 12" transform="translate(0 -3)"/>'),
court:S('<path d="M3 5h18v14H3zM12 3v18M7 5v14M17 5v14M7 12h10"/>'),list:S('<path d="M4 20V11h5v9M9 20V5h6v15M15 20v-7h5v7"/>'),cal:S('<path d="M5 6h14M5 12h14M5 18h9"/>'),
people:S('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 5a3.500 3.500 0 010 6.500M18 14.500c2.200.8 3.500 2.700 3.500 5.500"/>'),flag:S('<path d="M5 21V4h13l-3 4.500 3 4.500H5"/>'),trash:S('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),copy:S('<path d="M8 8h12v12H8zM4 16V4h12"/>')};
// Padelbane set ovenfra i rigtige mål: 20 x 10 m, servelinje 6,95 m fra nettet.
const topCourt=`<svg viewBox="0 0 200 106" preserveAspectRatio="none" aria-hidden="true"><g stroke="#fff" stroke-width="1.1" opacity=".92"><path d="M30.500 0v106M169.500 0v106M30.500 53h139"/></g><path d="M100 -2v110" stroke="#08226b" stroke-width="3.4"/><path d="M100 -2v110" stroke="#fff" stroke-width="1.500"/></svg>`;
const mini={am:'<path d="M14 9l24 18M14 27l24-18" stroke="#fff" stroke-width="2"/>',mex:'<path d="M14 9v18M38 9v18" stroke="#fff" stroke-width="0"/>',hold:'<path d="M14 9v18M38 9v18" stroke="#fff" stroke-width="3"/>',dbl:'<path d="M8 0v36M44 0v36M8 18h36" stroke="#fff" stroke-opacity=".55" stroke-width="1.2"/>'};
const modePic=m=>`<svg viewBox="0 0 52 39" aria-hidden="true"><rect y="2.500" width="52" height="36" rx="7" fill="#0d1017"/><rect width="52" height="36" rx="7" fill="#2a6cf5"/><path d="M1 8q0-7.500 7-7.500h36q7 0 7 7.500" stroke="#fff" stroke-opacity=".7" fill="none"/><path d="M26 0v36" stroke="#fff" stroke-width="1.500"/>${mini[m]}${[[14,9],[14,27],[38,9],[38,27]].map(([x,y],i)=>m==='mex'?`<circle cx="${x}" cy="${y}" r="7" fill="#fff"/><text x="${x}" y="${y+4}" text-anchor="middle" font-size="11" font-weight="800" fill="#14171f" font-family="Sofia Sans,sans-serif">${[1,4,2,3][i]}</text>`:`<circle cx="${x}" cy="${y}" r="5" fill="${m==='hold'||m==='dbl'?(x<26?'#dff24a':'#fff'):['#dff24a','#fff','#fff','#fff'][i]}"/>`).join('')}</svg>`;

// ---------- Hjælpere ----------
const nm=(t,i)=>pname(t.players[i]),side=(t,s)=>s.map(i=>nm(t,i));
const cname=(t,i)=>t.cn[i]||'Bane '+(i+1);
const cur=t=>{const i=t.rounds.findIndex(r=>!done(r));return i<0?t.rounds.length-1:i};
const played=t=>t.rounds.flatMap(r=>r.m).filter(m=>m.s).length;
const touched=r=>r.m.some(m=>m.s||m.log);
const perRound=t=>{const u=t.mode==='hold'?t.teams.length:t.players.filter(p=>p.left==null).length;return Math.min(t.c,Math.floor(u/(t.mode==='hold'?2:4)))};
const totalM=t=>t.rounds.reduce((a,r)=>a+r.m.length,0)+(t.R-t.rounds.length)*perRound(t);
const allDone=t=>t.rounds.length>=t.R&&t.rounds.every(done);
const dur=m=>m<60?`${Math.max(5,Math.round(m/5)*5)} min.`:`${Math.floor(Math.round(m/5)*5/60)} t. ${Math.round(m/5)*5%60||''}${Math.round(m/5)*5%60?' min.':''}`.trim();
const dato=d=>new Date(d).toLocaleDateString('da-DK',{weekday:'long',day:'numeric',month:'long'});
let tt;const toast=s=>{const e=$('#toast');e.textContent=s;clearTimeout(tt);tt=setTimeout(()=>e.textContent='',2600)};
const go=(v)=>{pick=null;$('#toast').textContent='';V=v;sh=null;render();scrollTo(0,0)};

// ---------- Opsætning ----------
const minP=m=>m==='hold'?6:4,teamy=()=>D.mode==='hold'||D.mode==='dbl';
function setupInfo(){
  const n=D.names.length,hold=D.mode==='hold',u=hold?Math.floor(n/2):n,mx=Math.max(1,Math.floor(n/4));
  D.c=Math.min(Math.max(1,D.c),mx);
  const ok=n>=minP(D.mode)&&!(hold&&n%2)&&n<=24&&!(D.mode==='dbl'&&n!==4),h=ok&&D.mode!=='dbl'?roundHints(D.mode,n,D.c):null;
  if(h&&(D.auto||!D.R))D.R=h.rec;
  const rest=ok?u-D.c*(hold?2:4):0;
  const why=n<minP(D.mode)?`Tilføj mindst ${minP(D.mode)-n} ${minP(D.mode)-n===1?'spiller':'spillere'} mere`:hold&&n%2?'Faste hold kræver et lige antal spillere':D.mode==='dbl'&&n>4?'Double er for 4. Fjern '+(n-4)+(n===5?' spiller':' spillere'):'';
  return{n,u,hold,mx,ok,h,rest,why};
}
function preview(x){ // det viste program er det, der bliver spillet
  const k=[D.mode,x.n,D.c,D.R].join();
  if(D.mode==='mex')return null;
  if(pv?.k!==k)pv={k,r:schedule({ids:range(x.u),c:D.c,R:D.R,team:x.hold})};
  return pv.r;
}
function fairness(x){
  if(!x.ok)return'';const un=x.hold?'Hvert hold':'Hver spiller';
  const H=D.mode==='mex'?null:tally(preview(x),x.u),out=[];
  const ply=D.R*D.c*(x.hold?2:4)/x.u,lo=Math.floor(ply),hi=Math.ceil(ply);
  out.push(`${un} får ${lo===hi?lo:lo+' eller '+hi} ${hi===1?'kamp':'kampe'}.`);
  if(lo!==hi)out.push(`Vælg ${[x.h.step*Math.max(1,Math.floor(D.R/x.h.step)),x.h.step*Math.ceil(D.R/x.h.step)].filter((v,i,a)=>a.indexOf(v)===i&&v!==D.R&&v<=30).join(' eller ')} runder, hvis alle skal spille lige meget.`);
  if(H){const M=x.hold?H.O:H.P,v=[];for(let a=0;a<x.u;a++)for(let b=0;b<a;b++)v.push(M[a][b]);
    const mi=Math.min(...v),ma=Math.max(...v);
    out.push(mi===1&&ma===1?(x.hold?'Alle hold møder hinanden præcis én gang.':'Alle spiller sammen med alle præcis én gang.'):mi>=1?(x.hold?'Alle hold når at møde hinanden.':'Alle når at spille sammen med alle.'):ma<=1?(x.hold?'Ingen hold mødes to gange.':'Ingen får den samme makker to gange.'):(x.hold?'Nogle hold mødes flere gange.':'Nogle får den samme makker igen.'));
  }else if(x.n<8)out.push('Mexicano er sjovest fra 8 spillere, for med færre møder I de samme igen og igen.');
  return out.join(' ');
}
const stepper=(k,v,lo,hi,lab)=>`<div class="step"><button data-a="${k}" data-v="-1" aria-label="Færre ${lab}" ${v<=lo?'disabled':''}>${I.minus}</button><output>${v}</output><button data-a="${k}" data-v="1" aria-label="Flere ${lab}" ${v>=hi?'disabled':''}>${I.plus}</button></div>`;
function setup(){
  $('#app').innerHTML=`<div class="top"><button class="ic glass" data-a="home" aria-label="Tilbage">${I.back}</button><h1>Nyt spil</h1><span class="ic"></span></div>
<section class="sec bare"><div class="modes" id="s-mode" role="radiogroup" aria-label="Spilform"></div></section>
<section class="sec"><h2>Spillere <span id="s-n"></span></h2><form class="add" id="f-add"><input id="i-name" placeholder="Navn, eller flere med komma" aria-label="Navn på spiller" autocomplete="off" autocapitalize="words" enterkeyhint="done" maxlength="300"><button class="go" aria-label="Tilføj">${I.plus}</button></form><p class="err" id="s-err" role="alert"></p><div id="s-names"></div></section>
<section class="sec" id="s-dbl"></section>
<section class="sec" id="s-date"><h2>Dato</h2><input class="fld" type="date" id="i-date" aria-label="Dato"><p class="hint">Lad den stå på i dag, eller vælg en tidligere dag for at få en gammel kamp med i historikken.</p></section>
<section class="sec am"><h2>Point pr. kamp</h2><div id="s-pts"></div></section>
<section class="sec am"><h2>Baner</h2><div id="s-c"></div></section>
<section class="sec am"><h2>Runder</h2><div id="s-r"></div></section>
<section class="sec" id="s-bye"></section>
<div class="gapb"></div><div class="cta glass" id="s-cta"></div><div class="foot cf"></div>`;$('#i-date').value=D.date||today();$('#i-date').max=today();upd();
}
const today=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
function upd(){
  const x=setupInfo(),q=(s,h)=>{$(s).innerHTML=h};ls.set(DKEY,D);
  q('#s-mode',Object.keys(MODE).map(m=>`<button class="mode glass" role="radio" aria-checked="${D.mode===m}" data-a="mode" data-v="${m}">${modePic(m)}<span><b>${MODE[m][0]}</b><small>${MODE[m][1]}</small></span></button>`).join(''));
  $('#s-n').textContent=x.n||'';
  const dbl=D.mode==='dbl',use={};games().forEach(g=>(g.k==='d'?[...g.a,...g.b]:g.players.map(p=>p.pid)).forEach(id=>use[id]=(use[id]||0)+1));
  const known=people().filter(p=>!D.names.some(y=>y.toLowerCase()===p.n.toLowerCase())).sort((a,b)=>(use[b.id]||0)-(use[a.id]||0)).map(p=>p.n).slice(0,24);
  document.querySelectorAll('.sec.am').forEach(e=>e.hidden=dbl);$('#s-date').hidden=$('#s-dbl').hidden=!dbl;
  q('#s-dbl',`<h2>Kampen</h2><div class="pts two2" role="radiogroup" aria-label="Kamplængde">${[[1,'Ét sæt'],[3,'Bedst af tre']].map(([b,l])=>`<button class="tx" role="radio" aria-checked="${D.best===b}" data-a="best" data-v="${b}">${l}</button>`).join('')}</div><button class="sw" style="margin-top:14px" role="switch" aria-checked="${D.gp}" data-a="gp"><span><b>Golden point</b><small>${D.gp?'Ved 40-40 afgør næste bold partiet.':'Ved 40-40 skal partiet vindes med to bolde.'}</small></span><i></i></button>`);
  q('#s-names',`${x.n?`<ul class="names">${D.names.map((n,i)=>`${teamy()&&i%2===0?`<li class="tm">Hold ${i/2+1}</li>`:''}<li><em>${i+1}</em>${teamy()?`<button class="swp ${pick===i?'on':''}" data-a="swap" data-v="${i}" aria-pressed="${pick===i}">${esc(n)}</button>`:`<span>${esc(n)}</span>`}<button class="ic" data-a="del" data-v="${i}" aria-label="Fjern ${esc(n)}">${I.x}</button></li>`).join('')}</ul>`:''}
${teamy()&&x.n>2?'<p class="hint">Tryk på to navne for at bytte dem om.</p><div class="chips"><button class="chip" data-a="mix">Bland holdene</button></div>':''}
${known.length&&x.n<(dbl?4:24)?`<p class="hint">Spillere</p><div class="chips" style="margin-top:8px">${known.map(n=>`<button class="chip" data-a="known" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>`:''}`);
  const own=D.own||![16,24,32].includes(D.pts),k=serveRun(D.pts),each=D.pts/k/4;
  q('#s-pts',`<div class="pts" role="radiogroup" aria-label="Point pr. kamp">${[16,24,32].map(p=>`<button role="radio" aria-checked="${!own&&D.pts===p}" data-a="pts" data-v="${p}">${p}</button>`).join('')}<button class="tx" role="radio" aria-checked="${own}" data-a="own">Andet</button></div>${own?'<div style="margin-top:8px">'+stepper('ownp',D.pts,8,60,'point')+'</div>':''}<p class="hint">${Number.isInteger(each)?`Hver spiller server ${k} bolde i træk, ${each===1?'én gang':each+' gange'} pr. kamp.`:`Der serves ${k} bolde i træk. Med ${D.pts} point server I ikke lige meget.`}</p>`);
  q('#s-c',stepper('courts',D.c,1,x.mx,'baner')+`<div class="courts">${range(D.c).map(i=>`<input class="fld" id="c-${i}" data-c="${i}" value="${esc(D.cn[i]||'Bane '+(i+1))}" maxlength="16" aria-label="Navn på bane ${i+1}">`).join('')}</div>${x.rest>0?`<p class="hint">${x.rest} ${x.hold?(x.rest===1?'hold':'hold'):x.rest===1?'spiller':'spillere'} sidder over i hver runde.</p>`:''}`);
  if(!dbl)q('#s-r',x.ok?stepper('rounds',D.R,1,30,'runder')+`<p class="hint">${fairness(x)}</p>${!D.auto&&D.R!==x.h.rec?`<div class="chips"><button class="chip" data-a="auto">Brug ${x.h.rec} runder</button></div>`:''}`:'<p class="hint" style="margin:0">Appen foreslår et antal, når spillerne er på plads.</p>');
  const b=$('#s-bye');b.hidden=dbl||!(x.ok&&x.rest>0);
  b.innerHTML=`<button class="sw" role="switch" aria-checked="${D.bye}" data-a="bye"><span><b>Point for at sidde over</b><small>${D.bye?`${x.hold?'Holdet':'Spilleren'} får ${Math.ceil(D.pts/2)} point for en runde på bænken.`:'En runde på bænken giver 0 point.'}</small></span><i></i></button>`;
  q('#s-cta',x.ok&&dbl?`<div class="two" style="margin:0"><button class="btn go" data-a="dstart" data-v="live">Live Point</button><button class="btn ln" data-a="dstart" data-v="tast">Færdigt Resultat</button></div>`:x.ok?`<p>${D.R} ${D.R===1?'runde':'runder'} à ${D.pts} point. Regn med ca. ${dur(D.R*(D.pts*.5+2))}</p><button class="btn go" data-a="start">Start turnering</button>`:`<button class="btn" disabled>${x.why}</button>`);
}
function addNames(s){
  const e=$('#s-err');let er='';
  for(let n of s.split(/[,;\n]+/)){n=n.trim().replace(/\s+/g,' ').slice(0,18).trim();if(!n)continue;
    if(D.names.length>=24){er='Der er plads til højst 24 spillere.';break}
    if(D.names.some(y=>y.toLowerCase()===n.toLowerCase())){er=`${n} er allerede med. Tilføj et bogstav eller efternavn, så I kan kende forskel.`;continue}
    D.names.push(n)}
  D.auto=true;D.c=Math.max(D.c,1);e.textContent=er;upd();
}
function start(){
  const x=setupInfo();if(!x.ok)return;const now=Date.now();
  const t={id:uid('t'),k:'t',mode:D.mode,pts:D.pts,c:D.c,cn:range(D.c).map(i=>(D.cn[i]||'').trim()||'Bane '+(i+1)),R:D.R,bye:D.bye,start:now,upd:now,done:false,players:D.names.map(n=>{const p=person(n);return{pid:p.id,n:p.n,left:null}}),teams:x.hold?range(x.u).map(i=>[2*i,2*i+1]):null,rounds:[]};
  const ex=r=>fresh(t,r);
  if(D.mode==='mex')t.rounds=[ex(mexNext({order:range(x.n),c:t.c,past:[]}))];else t.rounds=preview(x).map(ex);
  pv=null;grip(t);save(t);D={...nyKladde(),names:D.names,mode:D.mode,pts:D.pts,c:D.c,cn:D.cn,bye:D.bye};ls.set(DKEY,D);go({p:'play',id:t.id,tab:'kampe',r:0});
}
// Omsæt hold til spillere og giv hver kamp plads til resultat
const fresh=(t,r)=>({m:r.m.map(m=>({a:t.teams?t.teams[m.a[0]]:m.a,b:t.teams?t.teams[m.b[0]]:m.b,s:null,log:'',sv:0,at:0})),rest:r.rest});
const active=t=>range(t.players.length).filter(i=>t.players[i].left==null);
function mexAdd(t){ // læg næste Mexicano-runde til, når den forrige er færdig
  if(t.mode!=='mex'||t.rounds.length>=t.R||!t.rounds.every(done))return;
  const a=active(t);t.rounds.push(fresh(t,mexNext({order:table(t).map(q=>q.i).filter(i=>a.includes(i)),c:t.c,past:t.rounds})));
}
function setScore(t,ri,mi,s){
  const m=t.rounds[ri].m[mi];m.s=s;m.log='';m.at=s?(m.at||Date.now()):0;
  if(t.mode==='mex'){const L=t.rounds.length-1;if(L>ri&&!touched(t.rounds[L]))t.rounds.pop();mexAdd(t)}
  if(!s)t.done=false;save(t);
}
function replan(t){ // nyt program for de runder, ingen er begyndt på
  let k=t.rounds.length;while(k>0&&!touched(t.rounds[k-1]))k--;
  const past=t.rounds.slice(0,k);
  if(t.mode==='mex'){t.rounds=past;if(!past.length)t.rounds=[fresh(t,mexNext({order:active(t),c:t.c,past:[]}))];else mexAdd(t)}
  else{const conv=t.teams?past.map(r=>({rest:r.rest,m:r.m.map(m=>({a:[t.teams.findIndex(x=>x.includes(m.a[0]))],b:[t.teams.findIndex(x=>x.includes(m.b[0]))]}))})):past;
    t.rounds=[...past,...schedule({ids:t.teams?range(t.teams.length):active(t),c:t.c,R:t.R-k,team:!!t.teams,past:conv}).map(r=>fresh(t,r))]}
}

function dstart(v){
  const x=setupInfo();if(!x.ok)return;const p=D.names.map(n=>person(n).id),old=D.date&&D.date!==today();
  const d={id:uid('d'),k:'d',start:old?new Date(D.date+'T12:00').getTime():Date.now(),a:p.slice(0,2),b:p.slice(2),best:D.best,gp:D.gp,log:'',sv:0,sets:null,win:null,done:false};
  grip(d);save(d);D={...D,date:''};ls.set(DKEY,D);V={p:'dbl',id:d.id};if(v==='live')go({p:'live',id:d.id});else{go({p:'dbl',id:d.id});openSets(d)}}
function openSets(d){const s=dview(d).sets,c=range(d.best).map(i=>s[i]?[...s[i]]:[null,null]);open({k:'sets',c,at:0})}

// ---------- Visninger ----------
const dag=d=>new Date(d).toLocaleDateString('da-DK',{day:'numeric',month:'short',...(new Date(d).getFullYear()!==new Date().getFullYear()?{year:'numeric'}:{})});
const dteam=(d,i,j=' og ')=>d[i?'b':'a'].map(pn_).join(j);
const isRun=g=>g.k==='d'?!g.done:!g.done;
const nav=on=>`<div class="gapb"></div><nav class="tabs glass" style="--i:${on}">${[['home','Spil',I.court],['hist','Historik',I.cal],['ppl','Spillere',I.people]].map(([a,l,i],k)=>`<button aria-current="${k===on?'page':'false'}" aria-selected="${k===on}" data-a="${a}">${i}${l}</button>`).join('')}</nav><div class="foot"></div>`;
const who_=g=>{if(g.done)return'';const h=holders(g);return`<span class="ctl">${isCtl(g)?'<i class="dot"></i>Du styrer point'+(h.length>1?' sammen med '+esc(h.filter(x=>x.id!==ME).map(hname).join(' og ')):''):h.length?`<i class="dot"></i>${esc(hnames(g))} styrer point`:'Ingen styrer point'}</span>`};
const styr=g=>`<div class="next"><button class="btn ln glass" data-a="ctl">${I.pen}${g.done?'Ret resultater':'Styr point'}</button></div>`;
function gameRow(g){
  let t,u,v;
  if(g.k==='d'){const r=dview(g);t=r.win!=null?`${esc(dteam(g,r.win))} vandt`:`${esc(dteam(g,0,' / '))} mod ${esc(dteam(g,1,' / '))}`;
    u=r.win!=null?`Double mod ${esc(dteam(g,1-r.win))}`:g.done?'Double, ufærdig':'Double, i gang';v=r.sets.map(s=>r.win===1?`${s[1]}-${s[0]}`:`${s[0]}-${s[1]}`).join(' ')||'0-0'}
  else if(g.done){const R=table(g),w=R.filter(q=>q.pos===1);t=w.map(q=>esc(q.name)).join(' og ')+' vandt';u=`${MODE[g.mode][0]} med ${g.players.length}`;v=w[0].p}
  else{t=`${MODE[g.mode][0]} med ${g.players.length}`;u=`Runde ${cur(g)+1} af ${g.R}`;v=''}
  return`<button class="tl" data-a="open" data-v="${esc(g.id)}"><span><b>${t}</b><small>${isRun(g)?'<i class="dot"></i>':''}${u}, ${!g.done&&holders(g).length?(isCtl(g)?'du styrer':esc(hnames(g))+' styrer'):dag(g.start)}</small></span><span class="pc ${g.k==='d'?'sm':''}">${v}</span></button>`}
const myName=()=>MIG?.p&&byId(MIG.p)?.n||MIG?.n||'ukendt';
function setMe(m){if(!m)return;MIG=m;ls.set(WKEY,m);
  all.forEach(g=>{if(!g.done&&g.ctl?.[ME]){g.ctl[ME].p=m.p;g.ctl[ME].n=m.n;save(g)}});go({p:'home'});toast(`Hej ${myName()}`)}
function whoView(){const P=people();$('#app').innerHTML=`<main class="home who">${MIG?`<button class="ic glass corner me" data-a="home" aria-label="Tilbage">${I.back}</button>`:''}<h1 class="logo"><img src="logo.svg" alt="Padel Battle" width="1668" height="472"></h1><div class="gap"></div><div class="card glass"><h2>Hvem er du?</h2>${P.length?`<div class="chips">${P.map(p=>`<button class="chip ${MIG?.p===p.id?'on':''}" data-a="me" data-v="${esc(p.id)}">${esc(p.n)}</button>`).join('')}</div><p class="hint">Står du ikke på listen, så skriv dit navn.</p>`:'<p class="hint">Skriv dit navn. Telefonen husker det fremover.</p>'}<form class="add" id="f-me"><input id="i-me" placeholder="Dit navn" aria-label="Dit navn" maxlength="18" autocomplete="given-name" autocapitalize="words" enterkeyhint="done"><button class="go" aria-label="Fortsæt">${I.ok}</button></form></div></main>`}
function welcome(){document.body.classList.remove('soft');$('#app').innerHTML=`<main class="home"><h1 class="logo"><img src="logo.svg" alt="Padel Battle" width="1668" height="472"></h1><div class="gap"></div><div class="card glass"><p class="sub">Åbn linket, du har fået af gruppen, eller sæt det ind her.</p><form id="f-link"><input class="fld" id="i-link" placeholder="Link til gruppen" aria-label="Link til gruppen" autocomplete="off" autocapitalize="off"><p class="err" id="l-err" role="alert"></p><button class="btn go" style="margin-top:10px">Åbn gruppen</button></form></div></main>`}
function home(){
  const G=games(),run=G.filter(isRun);
  $('#app').innerHTML=`<main class="home ${run.length?'has':''}"><button class="ic glass corner me" data-a="mig" aria-label="Du er ${esc(myName())}. Åbn din profil">${esc([...myName()][0].toUpperCase())}</button><button class="ic glass corner" data-a="share" aria-label="Del">${I.share}</button><h1 class="logo"><img src="logo.svg" alt="Padel Battle" width="1668" height="472"></h1><div class="gap"></div>${run.length?`<div class="runs">${run.slice(0,4).map(g=>`<div class="card glass run">${gameRow(g)}${run.length===1?`<button class="btn go" data-a="open" data-v="${esc(g.id)}">${isCtl(g)?'Fortsæt':'Følg med'}</button>`:''}</div>`).join('')}</div><button class="btn ln glass nyt" data-a="new">${I.plus}Nyt spil</button>`:`<div class="card glass"><p class="sub">${G.length?'Klar til næste battle?':'Spil Americano, Mexicano eller almindelig double.'}</p><button class="btn go" data-a="new">Nyt spil</button></div>`}<p class="sync">${syncTxt()}</p></main>${nav(0)}`}
const trashed=()=>all.filter(g=>g.del&&g.k!=='p'&&(g.a?.length||g.players?.length)).sort((a,b)=>(b.delAt||0)-(a.delAt||0));
function hist(){
  if(V.f==='del'){const X=trashed();$('#app').innerHTML=`<div class="top"><button class="ic glass" data-a="hist" aria-label="Tilbage">${I.back}</button><h1>Historik</h1><span class="ic"></span></div><div class="prog big1"><h2>Papirkurv</h2></div><div class="old glass">${X.length?X.map(g=>{const t=g.k==='d'?esc(dteam(g,0,' / '))+' mod '+esc(dteam(g,1,' / ')):MODE[g.mode][0]+' med '+g.players.length;return`<div class="tl"><span><b>${t}</b><small>Spillet ${dag(g.start)}</small></span><button class="chip" data-a="restore" data-v="${esc(g.id)}">Gendan</button></div>`}).join(''):'<p class="tom">Papirkurven er tom.</p>'}</div>${nav(1)}`;return}
  const f=V.f||'alle',G=games().filter(g=>g.done&&(f==='alle'||(f==='d')===(g.k==='d'))),M=[];
  G.forEach(g=>{const m=new Date(g.start).toLocaleDateString('da-DK',{month:'long',year:'numeric'});if(M.at(-1)?.m!==m)M.push({m,g:[]});M.at(-1).g.push(g)});
  $('#app').innerHTML=`<div class="prog big1"><h2>Historik</h2></div><div class="seg glass" role="radiogroup" aria-label="Vis">${[['alle','Alle'],['d','Double'],['t','Turneringer']].map(([k,l])=>`<button role="radio" aria-checked="${f===k}" data-a="filt" data-v="${k}">${l}</button>`).join('')}</div>${M.length?M.map(x=>`<h3 class="mon">${x.m[0].toUpperCase()+x.m.slice(1)}</h3><div class="old glass">${x.g.map(gameRow).join('')}</div>`).join(''):`<div class="old glass"><p class="tom">${f==='d'?'Ingen færdige doublekampe endnu.':f==='t'?'Ingen færdige turneringer endnu.':'Færdige kampe og turneringer kommer her.'}</p></div>`}${trashed().length?`<button class="trs" data-a="trash">${I.trash}Papirkurv (${trashed().length})</button>`:''}${nav(1)}`}
const pct=(a,b)=>b?Math.round(a/b*100)+' %':'–';
function ppl(){
  const S=stats(),P=people().map(p=>{const s=S[p.id],n=(s?.mn||0)+(s?.d||0),w=(s?.mw||0)+(s?.w||0);return{...p,g:n,w}}).sort((a,b)=>b.w-a.w||(b.g?b.w/b.g:-1)-(a.g?a.w/a.g:-1)||a.n.localeCompare(b.n,'da'));
  $('#app').innerHTML=`<div class="prog big1"><h2>Spillere</h2></div>${P.length?`<div class="old glass">${P.map(p=>`<button class="tl" data-a="person" data-v="${esc(p.id)}"><span><b>${esc(p.n)}</b><small>${p.g?`${p.g} ${p.g===1?'kamp':'kampe'} spillet`:'Har ikke spillet endnu'}</small></span>${p.g?`<span class="rec"><b>${p.w}</b><small>${p.w===1?'sejr':'sejre'}</small></span>`:''}</button>`).join('')}</div>`:'<p class="note">Tilføj dem, der plejer at spille med.</p>'}<section class="sec"><form class="add" id="f-pl"><input id="i-pl" placeholder="Tilføj spiller, flere med komma" aria-label="Tilføj spillere" autocomplete="off" autocapitalize="words" enterkeyhint="done" maxlength="400"><button class="go" aria-label="Tilføj">${I.plus}</button></form><p class="err" id="pl-err" role="alert"></p></section>${nav(2)}`}
function personView(){ // kun tre ting: kampe spillet, kampe vundet og bedste makker
  const id=V.id,s=stats()[id],any=games().some(g=>g.k==='d'?[...g.a,...g.b].includes(id):g.players.some(p=>p.pid===id));
  const num=(n,l)=>`<div><strong>${n}</strong><small>${l}</small></div>`;
  // bedste makker: størst andel vundne kampe, mindst to kampe sammen. Ved lighed afgør vundne bolde og så flest kampe.
  const top=L=>L.filter(x=>x.n>=2).sort((a,b)=>b.v/b.n-a.v/a.n||b.q-a.q||b.n-a.n)[0];
  const box=(t,n,v,m)=>`<section class="sec"><h2>${t}</h2><div class="nums n2">${num(n,n===1?'kamp spillet':'kampe spillet')}${num(v,v===1?'kamp vundet':'kampe vundet')}</div><p class="lbl">Bedste makker</p>${m?`<p class="val">${esc(pn_(m.id))}<span>${m.v} af ${m.n} kampe vundet</span></p>`:'<p class="hint" style="margin-top:0">Vises efter to kampe med den samme makker.</p>'}</section>`;
  const dm=s&&top(Object.entries(s.mate).map(([id,x])=>({id,n:x.n,v:x.w,q:0}))),am=s&&top(Object.entries(s.tm).map(([id,x])=>({id,n:x.g,v:x.v,q:x.w/x.n})));
  $('#app').innerHTML=`<div class="top"><button class="ic glass" data-a="ppl" aria-label="Tilbage">${I.back}</button><h1>Spiller</h1><button class="ic glass" data-a="ren" aria-label="Ret navn">${I.pen}</button></div><div class="prog big1"><h2>${esc(pn_(id))}</h2></div>
${s?.mn?box('Americano og Mexicano',s.mn,s.mw,am):''}${s?.d?box('Double',s.d,s.w,dm):''}${!s?.mn&&!s?.d?'<div class="old glass"><p class="tom">Ingen resultater endnu.</p></div>':''}${!any?'<div class="next"><button class="btn ln" data-a="askpdel">Slet spiller</button></div>':''}${nav(2)}`}
function dbl(){
  const d=T(),r=dview(d),c=r.c,play=r.live&&d.log;
  const half=(k,i)=>`<span class="half ${k} ${r.win===i?'win':''}"><span class="pill">${esc(pn_(d[k][0]))}</span><strong class="${r.sets.length||play?'':'no'}">${r.won[i]}</strong><span class="pill">${esc(pn_(d[k][1]))}</span></span>`;
  $('#app').innerHTML=`<div class="top"><button class="ic glass" data-a="back" aria-label="Tilbage">${I.back}</button><h1>${dato(d.start)}</h1>${RO?'<span class="ic"></span>':`<button class="ic glass" data-a="dmenu" aria-label="Flere valg">${I.more}</button>`}</div>
<div class="prog big1"><div class="big"><h2>Double</h2><p>${who_(d)}</p></div></div><article class="crt glass"><header><b>${r.win!=null?'Færdig':d.done?'Ufærdig':play?'I gang':'Klar til start'}</b><span>${d.best===1?'Ét sæt':'Bedst af tre sæt'}${d.gp?', golden point':''}</span></header><div class="court">${topCourt}${r.sets.length||play?half('a',0)+half('b',1):['a','b'].map(k=>`<span class="half duo ${k}">${d[k].map(i=>`<b>${esc(pn_(i))}</b>`).join('')}</span>`).join('')}</div>
${r.sets.length||play?`<table class="brd"><tbody>${[0,1].map(i=>`<tr class="${r.win===i?'w':''}"><th>${esc(dteam(d,i,' / '))}</th>${r.sets.map(s=>`<td class="${s[i]>s[1-i]?'hi':''}">${s[i]}</td>`).join('')}${play&&c.win==null?`<td class="pt">${c.lab(i)}</td>`:''}</tr>`).join('')}</tbody></table>`:''}
${d.done?(RO?'':`<button class="btn ln" style="margin-top:8px" data-a="sets">Ret sæt</button>`):RO?(play?'<button class="btn go" style="margin-top:8px" data-a="live">Se live</button>':''):`<div class="two"><button class="btn go" data-a="live">${play?(other(d)?'Se live':'Fortsæt live'):'Live Point'}</button><button class="btn ln" data-a="sets">Færdigt Resultat</button></div>`}</article>${RO?styr(d):''}${d.done?'<div class="next"><button class="btn wht" data-a="new">Nyt spil</button></div>':''}${nav(V.from==='home'||!V.from?0:V.from==='hist'?1:2)}`}
const FOLG=g=>`<p class="oth">${holders(g).length?esc(hnames(g))+' styrer point':'Ingen styrer point'}</p><button class="btn ln" data-a="ctl">Styr point</button>`;
const TAKE='<p class="oth">En anden telefon tæller</p><button class="btn go" data-a="take">Overtag tælling</button>';
function dlive(d){
  if(d.done){V={...V,p:'dbl'};return dbl()}
  if(!RO&&!d.log&&!d.go)return lineup(d,d);const E=ends(d);
  const ps=RO||other(d),c=dcalc(d),ord=order(d),sv=ord[(c.serve+d.sv)%4],full=c.win!=null,n=d.log.length,all2=full?c.sets:[...c.sets,c.g];
  const pn=s=>`<span class="pn">${s.map(i=>`<span class="pill ${!full&&i===sv?'on':''}">${!full&&i===sv?'<i class="bl"></i>':''}${esc(pn_(i))}</span>`).join('')}</span>`,big=i=>full?c.won[i]:c.lab(i);
  $('#app').innerHTML=`<div class="live"><div class="lt"><button class="ic glass" data-a="exit" aria-label="Luk tælling">${I.x}</button><div class="sst glass">${all2.map((s,i)=>`<span class="${!full&&i===all2.length-1?'on':''}">${E.map(([k])=>`<b>${s[k==='a'?0:1]}</b>`).join('')}</span>`).join('')}</div><button class="ic glass" data-a="vend" aria-label="Byt ender">${I.ends}</button></div>
<div class="lc">${E.map(([k,p],x)=>{const q=k==='a'?0:1,N=`<strong class="n3">${big(q)}</strong>`;return`<button class="${x?'dn':'up'}" data-a="pt" data-v="${k}" aria-label="Point til ${esc(dteam(d,q))}, har ${big(q)}">${x?N+pn(p):pn(p)+N}</button>`}).join('')}</div>
<div class="lp glass"><div class="sv">${full?`<b>${esc(dteam(d,c.win))} vandt</b><small>${c.sets.map(s=>s.join('-')).join(', ')}</small>`:c.gold?`<b>Golden point</b><small>${esc(pn_(sv))} server. Modtagerne vælger side</small>`:n?`<b>${esc(pn_(sv))} server fra ${c.right?'højre':'venstre'}</b><small>${c.tb?'Tiebreak til 7':`Parti ${c.g[0]+c.g[1]+1} i ${c.sets.length+1}. sæt`}</small>`:`<b>${esc(pn_(sv))} server først</b><small>${RO?'Kampen er ikke i gang endnu':'Tryk på den halvdel, der vinder bolden'}</small>`}</div>
${RO?FOLG(T()):ps&&!full?TAKE:`<div class="lb"><button class="btn ln" data-a="undo" ${n?'':'disabled'}>Fortryd</button>${full?'<button class="btn go" data-a="dsave">Gem resultat</button>':n?'<button class="btn ln" data-a="exit">Pause</button>':'<button class="btn ln" data-a="opst">Opstilling</button>'}</div>`}</div></div>`}
function readSets(c,best){const s=[];let end=false;for(const x of c){const a=x[0]!=null,b=x[1]!=null;if(!a&&!b){end=true;continue}if(a!==b)return{err:'Der mangler et tal i et sæt.'};if(end)return{err:'Udfyld sættene i rækkefølge.'};s.push(x)}
  if(!s.length)return{err:'Tast det første sæt.'};const r=setsResult(s,best);
  if(r.bad>=0&&r.bad<s.length-1)return{err:`${r.bad+1}. sæt kan ikke ende ${s[r.bad].join('-')}.`};
  if(r.bad>=0&&Math.max(...r.won)===(best+1)/2)return{err:`Kampen var slut efter ${r.bad}. sæt. Fjern det sidste.`};
  const l=s.at(-1);if(r.bad>=0&&(Math.max(...l)>6&&!okSet(l)))return{err:`Et sæt kan ikke ende ${l.join('-')}.`};
  return{sets:s,win:r.win}}
function setsSheet(d,hd){const r=readSets(sh.c,d.best);
  return hd('Tast sæt')+`<div class="stg" style="--n:${d.best}"><span></span>${range(d.best).map(i=>`<small>${i+1}. sæt</small>`).join('')}${[0,1].map(t=>`<span class="tn">${d[t?'b':'a'].map(x=>`<b>${esc(pn_(x))}</b>`).join('')}</span>${range(d.best).map(i=>{const k=i*2+t,v=sh.c[i][t];return`<button class="${sh.at===k?'on':''}" data-a="cell" data-v="${k}" aria-label="${i+1}. sæt, hold ${t+1}">${v??''}</button>`}).join('')}`).join('')}</div><div class="grid g9">${range(8).map(i=>`<button data-a="key" data-v="${i}">${i}</button>`).join('')}<button data-a="key" data-v="" aria-label="Slet tal">${I.x}</button></div><button class="btn go" data-a="setsave" ${r.err?'disabled':''}>${r.err||(r.win==null?'Gem som ufærdig':'Gem resultat')}</button>${!r.err&&r.win==null?'<p>En ufærdig kamp kommer i historikken, men tæller ikke i statistikken.</p>':''}`}
const shareSheet=hd=>hd('Del Padel Battle')+`<div class="mn"><button data-a="shl" data-v="g">${I.share}<span>Del gruppens link<small>Alle med linket kan følge med og styre point</small></span></button></div>`;
function courtCard(t,r,ri,m,mi){
  const s=m.s,lv=!s&&m.log,a=s?s[0]:m.log.split('a').length-1,b=s?s[1]:m.log.split('b').length-1;
  const half=(c,p,v,w)=>`<span class="half ${c} ${w?'win':''}"><span class="pill">${esc(nm(t,p[0]))}</span><strong class="${s||lv?'':'no'}">${s||lv?v:0}</strong><span class="pill">${esc(nm(t,p[1]))}</span></span>`;
  const own=t.c>1||cname(t,mi)!=='Bane 1',pre=!s&&!lv,duo=(c,p)=>`<span class="half duo ${c}">${p.map(i=>`<b>${esc(nm(t,i))}</b>`).join('')}</span>`;
  return`<article class="crt glass">${own||!pre?`<header><b>${own?esc(cname(t,mi)):s?'Færdig':'I gang'}</b><span>${s?(RO?(own?'Færdig':''):'Tryk for at rette'):lv?`Bold ${a+b} af ${t.pts}`:''}</span></header>`:''}
<button class="court" data-a="${RO?(lv?'live':'nop'):'score'}" data-r="${ri}" data-m="${mi}" aria-label="${esc(side(t,m.a).join(' og ')+(s||lv?` ${a}, `:' mod ')+side(t,m.b).join(' og ')+(s||lv?` ${b}`:''))}">${topCourt}${pre?duo('a',m.a)+duo('b',m.b):half('a',m.a,a,s&&a>b)+half('b',m.b,b,s&&b>a)}</button>
${s?'':RO?(lv?`<button class="btn ln" style="margin-top:8px" data-a="live" data-r="${ri}" data-m="${mi}">Se live</button>`:''):`<div class="two"><button class="btn go" data-a="live" data-r="${ri}" data-m="${mi}">${lv?(other(m)?'Se live':'Fortsæt live'):'Live Point'}</button><button class="btn ln" data-a="score" data-r="${ri}" data-m="${mi}">Færdigt Resultat</button></div>`}</article>`;
}
function play(){
  const t=T();if(!t||t.del)return go({p:'home'});
  V.tab??='kampe';V.r=Math.max(0,Math.min(V.r??cur(t),t.R-1));
  const body=V.tab==='stilling'?standing(t):V.tab==='program'?program(t):V.tab==='resultat'?result(t):matches(t);
  $('#app').innerHTML=`<div class="top"><button class="ic glass" data-a="back" aria-label="Tilbage">${I.back}</button><h1>${MODE[t.mode][0]} til ${t.pts}</h1>${RO?'<span class="ic"></span>':`<button class="ic glass" data-a="menu" aria-label="Flere valg">${I.more}</button>`}</div>${body}<div class="gapb"></div>
<nav class="tabs glass" role="tablist" style="--i:${V.tab==='program'?2:V.tab==='kampe'?0:1}">${[['kampe','Kampe',I.court],['stilling',t.done?'Resultat':'Stilling',I.list],['program','Program',I.cal]].map(([k,l,i])=>`<button role="tab" aria-selected="${V.tab===k||(k==='stilling'&&V.tab==='resultat')}" data-a="tab" data-v="${k}">${i}${l}</button>`).join('')}</nav><div class="foot"></div>`;
}
function matches(t){
  const ri=V.r,r=t.rounds[ri],c=cur(t),fin=r&&done(r);
  const segs=t.R>1?`<div class="segs">${range(t.R).map(i=>{const q=t.rounds[i],f=q?q.m.filter(m=>m.s).length/q.m.length*100:0;return`<button data-a="round" data-v="${i}" class="${i===ri?'cur':''}" aria-label="Runde ${i+1}" ${i===ri?'aria-current="true"':''}><i><u style="width:${f}%"></u></i></button>`}).join('')}</div>`:'<div style="height:14px"></div>';
  const head=`<div class="prog"><div class="big"><h2>Runde ${ri+1}<small>af ${t.R}</small></h2><p>${t.done?'Turneringen er slut':who_(t)}</p></div>${segs}</div>`;
  if(!r)return head+`<p class="note">Kampene i runde ${ri+1} sættes efter stillingen, når runde ${ri} er færdig.</p><div class="next"><button class="btn wht" data-a="round" data-v="${c}">Gå til runde ${c+1}</button></div>`;
  const pts=comp(t),rest=r.rest.length?`<p class="sit"><b>${r.rest.map(x=>esc(t.teams?side(t,t.teams[x]).join(' / '):nm(t,x))).join(', ')}</b> sidder over${pts?` og ${fin?'fik':'får'} ${pts} point`:''}</p>`:'';
  const nx=allDone(t)?`<div class="next"><button class="btn go" data-a="finish">Se resultatet</button></div>`:fin?`<div class="next"><button class="btn go" data-a="round" data-v="${ri+1<t.R&&!(t.rounds[ri+1]&&done(t.rounds[ri+1]))?ri+1:c}">Videre til runde ${(ri+1<t.R&&!(t.rounds[ri+1]&&done(t.rounds[ri+1]))?ri+1:c)+1}</button></div>`:'';
  return head+(fin?nx:'')+r.m.map((m,i)=>courtCard(t,r,ri,m,i)).join('')+rest+(fin?'':nx)+(RO?styr(t):'');
}
function rowsHtml(t){const R=table(t);return`<ol class="lead">${R.map(q=>`<li class="${q.out?'out':''}"><em>${q.pos}</em><div><b>${esc(q.name)}</b><small>${q.k?`${q.w} af ${q.k} ${q.k===1?'kamp':'kampe'} vundet`:'Har ikke spillet endnu'}${q.out?', gået hjem':''}</small></div><strong>${q.p}</strong></li>`).join('')}</ol>`}
const tie=t=>`Flest point vinder. Ved lige mange point afgør antal vundne kampe.${comp(t)&&t.rounds.some(r=>r.rest.length)?` En runde på bænken giver ${comp(t)} point.`:''}`;
function standing(t){
  return`<div class="prog"><div class="big"><h2>Stilling</h2><p>${t.done?'Turneringen er slut':`Efter ${played(t)} af ${totalM(t)} kampe`}</p></div></div>${rowsHtml(t)}<p class="note">${tie(t)}</p>${allDone(t)?'<div class="next"><button class="btn go" data-a="finish">Se resultatet</button></div>':''}`;
}
function program(t){
  const c=cur(t);
  return`<div class="prog"><div class="big"><h2>Program</h2><p>${t.R} runder à ${t.pts} point</p></div></div><div class="pr">${range(t.R).map(i=>{const r=t.rounds[i];return`<section><h3>Runde ${i+1}${!r?'':i===c&&!done(r)&&!t.done?'<small class="now">I gang</small>':done(r)?'<small>Færdig</small>':''}</h3>${r?r.m.map((m,j)=>`<button class="row" data-a="round" data-v="${i}"><span>${side(t,m.a).map(esc).join('<br>')}</span>${m.s?`<b>${m.s[0]}–${m.s[1]}</b>`:`<b class="v">${esc(cname(t,j))}</b>`}<span>${side(t,m.b).map(esc).join('<br>')}</span></button>`).join('')+(r.rest.length?`<p>Sidder over: ${r.rest.map(x=>esc(t.teams?side(t,t.teams[x]).join(' / '):nm(t,x))).join(', ')}</p>`:''):'<p>Sættes efter stillingen, når runden før er færdig.</p>'}</section>`}).join('')}</div>`;
}
function result(t){
  const R=table(t),w=R.filter(q=>q.pos===1),p=i=>{const q=R[i];return q?`<div class="p${i+1}"><span>${esc(q.name)}</span><u>${q.p}<small>Nr. ${q.pos}</small></u></div>`:'<div></div>'};
  return`<div class="vind"><h2>${w.map(q=>esc(q.name)).join(' og ')}</h2><p>${w.length>1?'deler sejren':'vinder'} med ${w[0].p} point${played(t)<totalM(t)?' efter '+played(t)+' kampe':''}</p></div><div class="pod">${p(1)}${p(0)}${p(2)}</div>${rowsHtml(t)}<p class="note">${tie(t)}</p><div class="next"><button class="btn wht" data-a="copy">${I.copy.replace('<svg','<svg width="22"')}Kopiér resultatet</button></div>`;
}
const lm=()=>{const t=T();return t?.k==='d'?t:t?.rounds?.[V.r]?.m[V.m]},FKEY='pb-vend-v1';
const fk=()=>V.id+(T()?.k==='d'?'':`:${V.r}:${V.m}`),vendt=()=>!!ls.get(FKEY)?.[fk()];
// øverste og nederste hold. Ses banen fra den anden ende, bytter venstre og højre også.
const ends=m=>{const f=vendt(),q=k=>f?[...m[k]].reverse():m[k];return f?[['b',q('b')],['a',q('a')]]:[['a',q('a')],['b',q('b')]]};
const order=m=>[m.a[0],m.b[0],m.a[1],m.b[1]];
const ballTo=v=>scene3?.hit((v==='a')!==vendt()?'b':'a'); // bolden flyver over til dem, der tabte den
function lineup(t,m){ // opstilling: hvem server først, og hvem står hvor
  const o=order(m),nr=i=>(o.indexOf(i)-m.sv+4)%4+1,n=i=>esc(t.k==='d'?pn_(i):nm(t,i)),E=ends(m);
  const row=([k,p])=>`<div class="lu">${[p[0],p[1]].map((i,x)=>`<button class="pill ${nr(i)===1?'on':''}" data-a="srv" data-v="${o.indexOf(i)}" aria-label="${n(i)} server som nummer ${nr(i)}. Tryk, så ${n(i)} server først"><i class="no">${nr(i)}</i><span>${n(i)}</span></button>${x?'':`<button class="ic glass sw2" data-a="bytp" data-v="${k}" aria-label="Byt plads på ${n(p[0])} og ${n(p[1])}">${I.swap}</button>`}`).join('')}</div>`;
  $('#app').innerHTML=`<div class="live opst"><div class="lt"><button class="ic glass" data-a="exit" aria-label="Luk">${I.x}</button><p><b>Opstilling</b><small>${t.k==='d'?'Double':'Runde '+(V.r+1)+(t.c>1?', '+esc(cname(t,V.m)):'')}</small></p><span class="ic nil"></span></div>
<div class="lc">${row(E[0])}<button class="btn glass vend" data-a="vend">${I.ends}Byt ender</button>${row(E[1])}</div>
<div class="lp glass"><div class="sv"><b>${n(o[m.sv])} server først</b><small>Tryk på et navn for at ændre det. Tallene er serverækkefølgen.</small></div><button class="btn go" style="margin-top:10px" data-a="beg">Start kampen</button></div></div>`}
function live(){
  const t=T();if(t?.k==='d')return dlive(t);const m=t?.rounds[V.r]?.m[V.m];if(!m)return go({p:'home'});if(m.s){V={...V,p:'play',tab:'kampe'};return play()}if(!RO&&!m.log&&!m.go)return lineup(t,m);const ps=RO||other(m),E=ends(m);
  const a=m.log.split('a').length-1,b=m.log.length-a,n=a+b,k=serveRun(t.pts),ord=order(m),full=n>=t.pts,sv=ord[((n/k|0)+m.sv)%4];
  const pn=s=>`<span class="pn">${s.map(i=>`<span class="pill ${!full&&i===sv?'on':''}">${!full&&i===sv?'<i class="bl"></i>':''}${esc(nm(t,i))}</span>`).join('')}</span>`;
  $('#app').innerHTML=`<div class="live"><div class="lt"><button class="ic glass" data-a="exit" aria-label="Luk tælling">${I.x}</button><p><b>Runde ${V.r+1}</b><small>${t.c>1||cname(t,V.m)!=='Bane 1'?esc(cname(t,V.m))+', bold ':'Bold '}${n} af ${t.pts}</small></p><button class="ic glass" data-a="vend" aria-label="Byt ender">${I.ends}</button></div>
<div class="trk" role="progressbar" aria-valuemin="0" aria-valuemax="${t.pts}" aria-valuenow="${n}"><u style="width:${n/t.pts*100}%"></u></div>
<div class="lc">${E.map(([k,p],x)=>{const v=k==='a'?a:b,N=`<strong class="n3">${v}</strong>`;return`<button class="${x?'dn':'up'}" data-a="pt" data-v="${k}" aria-label="Point til ${esc(side(t,m[k]).join(' og '))}, har ${v}">${x?N+pn(p):pn(p)+N}</button>`}).join('')}</div>
<div class="lp glass"><div class="sv">${full?`<b>Kampen er slut</b><small>${a===b?'Uafgjort':esc(side(t,a>b?m.a:m.b).join(' og '))+' vandt'}</small>`:n?`<b>${esc(nm(t,sv))} server fra ${n%k%2?'venstre':'højre'}</b><small>Serv ${n%k+1} af ${k}</small>`:`<b>${esc(nm(t,sv))} server først</b><small>${RO?'Kampen er ikke i gang endnu':'Tryk på den halvdel, der vinder bolden'}</small>`}</div>
${RO?FOLG(T()):ps&&!full?TAKE:`<div class="lb"><button class="btn ln" data-a="undo" ${n?'':'disabled style="box-shadow:none"'}>Fortryd</button>${full?'<button class="btn go" data-a="savelive">Gem resultat</button>':n?`<button class="btn ln" data-a="score" data-r="${V.r}" data-m="${V.m}">Færdigt Resultat</button>`:'<button class="btn ln" data-a="opst">Opstilling</button>'}</div>`}</div></div>`;
}

// ---------- Ark ----------
function sheet(){
  const el=$('#sheet');if(!sh){el.innerHTML='';return}
  const t=T(),hd=s=>`<div class="hd"><h2>${s}</h2><button class="ic" data-a="close" aria-label="Luk">${I.x}</button></div>`;let h='';
  if(sh.k==='score'){const m=t.rounds[sh.r].m[sh.m],v=sh.v,o=v==null?null:t.pts-v,A=sh.s===0?v:o,B=sh.s===0?o:v;
    h=hd(`${esc(cname(t,sh.m))}, runde ${sh.r+1}`)+`<div class="sides" role="radiogroup" aria-label="Hvis point taster du?">${[[m.a,A],[m.b,B]].map(([p,x],i)=>`<button role="radio" aria-checked="${sh.s===i}" data-a="sside" data-v="${i}">${side(t,p).map(n=>`<span>${esc(n)}</span>`).join('')}<strong>${x??'–'}</strong></button>`).join('')}</div><p>Vælg det markerede holds point. Det andet hold får resten af de ${t.pts}.</p><div class="grid">${range(t.pts+1).map(i=>`<button data-a="sval" data-v="${i}" aria-pressed="${v===i}">${i}</button>`).join('')}</div><button class="btn go" data-a="ssave" ${v==null?'disabled':''}>${v==null?'Vælg point':'Gem resultat'}</button>${m.s?'<button class="btn red" data-a="sclear">Slet resultatet</button>':''}`}
  if(sh.k==='sets')h=setsSheet(t,hd);
  if(sh.k==='share')h=shareSheet(hd);
  if(sh.k==='mig')h=hd(`Du er ${esc(myName())}`)+`<div class="mn">${MIG?.p&&byId(MIG.p)&&!byId(MIG.p).del?`<button data-a="person" data-v="${esc(MIG.p)}">${I.list}<span>Min statistik<small>Kampe spillet, vundet og bedste makker</small></span></button>`:''}<button data-a="who">${I.people}<span>Skift person<small>Hvis du kom til at vælge forkert</small></span></button></div>`;
  if(sh.k==='dmenu')h=hd('Double')+`<div class="mn">${t.done?`${t.log?`<button data-a="dreopen">${I.undo}<span>Fortsæt kampen</span></button>`:''}`:`<button data-a="dend">${I.flag}<span>Gem som ufærdig<small>Kommer i historikken uden en vinder</small></span></button>`}<button data-a="slip">${I.eye}<span>Stop styring<small>Du går over til at følge med</small></span></button><button data-a="askdel">${I.trash}<span>Slet kampen</span></button></div>`;
  if(sh.k==='name')h=hd('Ret navn')+`<form id="f-name"><input class="fld" id="i-nm" value="${esc(pn_(sh.id))}" maxlength="18" aria-label="Navn" autocomplete="off"><p class="err" id="n-err" role="alert"></p><button class="btn go">Gem navn</button></form>`;
  if(sh.k==='menu')h=hd('Turnering')+`<div class="mn"><button data-a="players">${I.people}<span>Spillere<small>${t.teams?'Ret navne':'Ret navne, tilføj en ny, eller meld en fra'}</small></span></button>${!t.done&&t.R<30?`<button data-a="more">${I.plus}<span>Tilføj en runde</span></button>`:''}${t.done?`<button data-a="reopen">${I.undo}<span>Genåbn turneringen</span></button>`:played(t)?`<button data-a="askend">${I.flag}<span>Afslut nu<small>Stillingen bliver slutresultatet</small></span></button>`:''}<button data-a="slip">${I.eye}<span>Stop styring<small>Du går over til at følge med</small></span></button><button data-a="askdel">${I.trash}<span>Slet turneringen</span></button></div>`;
  if(sh.k==='ask')h=`<h2>${sh.h}</h2><p>${sh.p}</p><button class="btn go" data-a="${sh.y}">${sh.b}</button><button class="btn ln" data-a="close">Fortryd</button>`;
  if(sh.k==='players')h=hd('Spillere')+`<ul class="pl">${t.players.map((p,i)=>`<li class="${p.left!=null?'gone':''}"><input id="p-${i}" data-p="${i}" value="${esc(pname(p))}" maxlength="18" aria-label="Navn">${t.teams||t.done?'':p.left!=null?`<button data-a="rejoin" data-v="${i}">Er tilbage</button>`:`<button data-a="leave" data-v="${i}">Går hjem</button>`}</li>`).join('')}</ul><p class="err" id="p-err" role="alert">${esc(sh.e||'')}</p>${t.teams||t.done?'':`<form class="add" id="f-late" style="margin-top:12px"><input id="i-late" class="fld" placeholder="Ny spiller" aria-label="Ny spiller" maxlength="18" autocomplete="off"><button class="go" aria-label="Tilføj">${I.plus}</button></form><p style="color:var(--mist);font-size:14px;margin-top:10px">Runder, der er i gang, ændres ikke. Resten af programmet lægges om.${t.bye?` En ny spiller får ${comp(t)} point for hver færdig runde.`:''}</p>`}`;
  const sc=el.querySelector('.sh')?.scrollTop||0,was=!!el.firstChild;
  el.innerHTML=`<div class="ov" data-a="ovl"><div class="sh" role="dialog" aria-modal="true" tabindex="-1">${h}</div></div>`;
  if(was){el.firstChild.style.animation='none';$('.sh').style.animation='none';$('.sh').scrollTop=sc}else $('.sh').focus({preventScroll:true});
}
let had=null,atCur=false;
function render(){
  if(MIG&&!MIG.p){const p=people().find(x=>x.n.toLowerCase()===MIG.n.toLowerCase());if(p){MIG={p:p.id,n:p.n};ls.set(WKEY,MIG)}}
  if(['play','live','dbl'].includes(V.p)&&(!T()||T().del)||V.p==='person'&&!byId(V.id)||V.p==='who'&&!LINK)V={p:'home'};
  const g=['play','live','dbl'].includes(V.p)?T():null;RO=!!g&&!isCtl(g);had=g&&!RO?g.id:null;if(g?.rounds)atCur=V.r===cur(g);
  ({home,setup,play,live,dbl,hist,ppl,person:personView,who:whoView})[V.p]();sheet();scene3?.go(viewOf());$('#dim').style.opacity=['home','live','who'].includes(V.p)?0:V.tab==='resultat'&&V.p==='play'?.6:1;document.body.classList.toggle('soft',['setup','dbl','hist','ppl','person'].includes(V.p)||V.p==='play'&&V.tab!=='resultat');document.body.style.overflow=sh||V.p==='live'?'hidden':'';
}
const open=s=>{sh=s;sheet();document.body.style.overflow='hidden'},close=()=>{sh=null;render()};
const ask=(h,p,b,y)=>open({k:'ask',h,p,b,y});
function text(t){const R=table(t);return`${MODE[t.mode][0]}, ${dato(t.start)}\n\n${R.map(q=>`${q.pos}. ${q.name}: ${q.p} point (${q.w} vundet)`).join('\n')}`}

// ---------- Handlinger ----------
const A={
  ctl:()=>{const t=T();if(!holders(t).length||multi(t))return A.grab();const n=hnames(t);ask(`${esc(n)} styrer point`,`Vil du overtage? Telefonen hos ${esc(n)} går over til at følge med.`,'Overtag','grab')},
  grab:()=>{const t=T();grip(t);save(t);sh=null;render();toast(t.done?'Nu kan du rette':'Nu styrer du point')},
  slip:()=>{const t=T();if(t.ctl)delete t.ctl[ME];save(t);sh=null;render();toast(t.done?'Færdig med at rette':'Du følger nu med')},
  mig:()=>open({k:'mig'}),who:()=>go({p:'who'}),me:v=>setMe(v?{p:v,n:pn_(v)}:null),
  nop:()=>{},take:()=>{const t=T();claim(t.k==='d'?t:t.rounds[V.r].m[V.m]);save(t);live();toast('Nu tæller du')},
  trash:()=>go({p:'hist',f:'del'}),restore:v=>{const g=byId(v);g.del=false;delete g.delAt;save(g);render();toast('Gendannet')},
  back:()=>go(V.from?{p:V.from,f:V.f,id:V.fid}:{p:'home'}),
  hist:()=>go({p:'hist'}),ppl:()=>go({p:'ppl'}),filt:v=>{V.f=v;render()},person:v=>go({p:'person',id:v}),
  share:()=>open({k:'share'}),shl:v=>share(v),dmenu:()=>open({k:'dmenu'}),ren:()=>open({k:'name',id:V.id}),
  best:v=>{D.best=+v;upd()},gp:()=>{D.gp=!D.gp;upd()},dstart,
  swap:v=>{v=+v;if(pick==null)pick=v;else{[D.names[pick],D.names[v]]=[D.names[v],D.names[pick]];pick=null}upd()},
  sets:()=>openSets(T()),cell:v=>{sh.at=+v;sheet()},
  key:v=>{const i=sh.at;sh.c[i>>1][i%2]=v===''?null:+v;if(v!==''&&i<sh.c.length*2-1)sh.at++;sheet()},
  setsave:()=>{const d=T(),r=readSets(sh.c,d.best);if(r.err)return;Object.assign(d,{sets:r.sets,win:r.win,done:true,log:''});delete d.ctl;save(d);close();toast(d.win==null?'Gemt som ufærdig':`Gemt. ${dteam(d,d.win)} vandt`)},
  dsave:()=>{const d=T(),c=dcalc(d);Object.assign(d,{sets:c.sets,win:c.win,done:true});delete d.ctl;save(d);go({p:'dbl',id:d.id});scene3?.go('result')},
  dend:()=>{const d=T(),v=dview(d);if(!v.sets.length){close();return toast('Der er ikke spillet noget endnu')}Object.assign(d,{sets:v.sets,win:null,done:true});delete d.ctl;save(d);close();toast('Gemt som ufærdig')},
  dreopen:()=>{const d=T();if(dcalc(d).win!=null)d.log=d.log.slice(0,-1);Object.assign(d,{sets:null,win:null,done:false});save(d);close()},
  askpdel:()=>ask('Slet spilleren?','Spilleren har ingen kampe, så der går ingen historik tabt.','Slet spiller','pdel'),pdel:()=>{const p=byId(V.id);p.del=true;save(p);go({p:'ppl'});toast('Spilleren er slettet')},
  home:()=>go({p:'home'}),new:()=>go({p:'setup'}),
  open:v=>{const t=all.find(x=>x.id===v),from=V.p==='home'?null:V.p;if(t.k==='d')return go({p:'dbl',id:v,from,f:V.f,fid:V.id});go({p:'play',id:v,from,f:V.f,fid:V.id,tab:t.done?'resultat':'kampe',r:cur(t)})},
  mode:v=>{D.mode=v;D.auto=true;pick=null;upd()},del:v=>{pick=null;D.names.splice(+v,1);D.auto=true;$('#s-err').textContent='';upd()},
  known:v=>addNames(v),mix:()=>{D.names=shuf(D.names);upd()},
  pts:v=>{D.pts=+v;D.own=false;upd()},own:()=>{D.own=true;upd()},ownp:v=>{D.pts=Math.max(8,Math.min(60,D.pts+ +v));upd()},
  courts:v=>{D.c+=+v;D.auto=true;upd()},rounds:v=>{D.R=Math.max(1,Math.min(30,D.R+ +v));D.auto=false;upd()},auto:()=>{D.auto=true;upd()},bye:()=>{D.bye=!D.bye;upd()},start,
  tab:v=>{V.tab=v==='stilling'&&T().done?'resultat':v;if(v==='kampe')V.r=cur(T());render();scrollTo(0,0)},
  round:v=>{V.tab='kampe';V.r=+v;render();scrollTo(0,0)},
  score:(v,e)=>{const r=+e.dataset.r,m=+e.dataset.m,x=T().rounds[r].m[m];open({k:'score',r,m,s:0,v:x.s?x.s[0]:null})},
  sside:v=>{const t=T();if(sh.s!==+v){if(sh.v!=null)sh.v=t.pts-sh.v;sh.s=+v}sheet()},
  sval:v=>{sh.v=+v;sheet()},
  ssave:()=>{const t=T(),s=sh.s===0?[sh.v,t.pts-sh.v]:[t.pts-sh.v,sh.v];saved(t,sh.r,sh.m,s)},
  sclear:()=>{setScore(T(),sh.r,sh.m,null);if(V.tab==='resultat')V.tab='kampe';close();toast('Resultatet er slettet')},
  live:(v,e)=>{V={...V,p:'live',r:+e.dataset.r,m:+e.dataset.m};sh=null;render();try{navigator.wakeLock?.request('screen').catch(()=>{})}catch{}},
  exit:()=>{V=T().k==='d'?{...V,p:'dbl'}:{...V,p:'play',tab:'kampe'};render()},
  pt:v=>{if(RO)return;const t=T();if(t.k==='d'){if(dcalc(t).win!=null)return;if(other(t))return toast('Tryk Overtag tælling for at give point');if(t.by?.id!==ME)claim(t);t.log+=v;ballTo(v);save(t);return live()}const m=t.rounds[V.r].m[V.m];if(m.log.length>=t.pts)return;if(other(m))return toast('Tryk Overtag tælling for at give point');if(m.by?.id!==ME)claim(m);m.log+=v;ballTo(v);save(t);try{navigator.vibrate?.(12)}catch{}live()},
  undo:()=>{const t=T();if(t.k==='d'){t.log=t.log.slice(0,-1);save(t);return live()}const m=t.rounds[V.r].m[V.m];if(!m.log)return;m.log=m.log.slice(0,-1);save(t);live()},
  srv:v=>{const m=lm();if(m.log)return;m.sv=+v;save(T());live()},
  bytp:v=>{const m=lm();if(m.log)return;const s=order(m)[m.sv];m[v]=[...m[v]].reverse();m.sv=order(m).indexOf(s);save(T());live()},
  vend:()=>{const o=Object.entries(ls.get(FKEY)||{}).filter(([k])=>k!==fk()).slice(-20),f=vendt();ls.set(FKEY,Object.fromEntries(f?o:[...o,[fk(),1]]));live()},
  beg:()=>{lm().go=true;save(T());live()},opst:()=>{const m=lm();if(m.log)return;m.go=false;save(T());live()},
  savelive:()=>{const t=T(),m=t.rounds[V.r].m[V.m],a=m.log.split('a').length-1;saved(t,V.r,V.m,[a,t.pts-a])},
  finish:()=>{const t=T();if(!t.done&&!RO){t.done=true;delete t.ctl;save(t)}V.tab='resultat';render();scrollTo(0,0)},
  menu:()=>open({k:'menu'}),close,ovl:(v,e,ev)=>{if(ev.target===e)close()},players:()=>{sh=null;open({k:'players'})},
  more:()=>{const t=T(),k=t.rounds;t.R++;if(t.mode==='mex')mexAdd(t);else{const conv=t.teams?k.map(r=>({rest:r.rest,m:r.m.map(m=>({a:[t.teams.findIndex(x=>x.includes(m.a[0]))],b:[t.teams.findIndex(x=>x.includes(m.b[0]))]}))})):k;t.rounds.push(...schedule({ids:t.teams?range(t.teams.length):active(t),c:t.c,R:1,team:!!t.teams,past:conv}).map(r=>fresh(t,r)))}save(t);close();toast(`Nu er der ${t.R} runder`)},
  askend:()=>{const t=T(),r=t.rounds.findIndex(r=>!done(r)&&touched(r));ask('Afslut turneringen nu?',r>=0?`Runde ${r+1} er ikke færdig. De kampe, der har et resultat, tæller med. Resten droppes.`:'Runder uden resultater droppes. Stillingen bliver slutresultatet.','Afslut turnering','end')},
  end:()=>{const t=T();t.rounds=t.rounds.filter(r=>r.m.some(m=>m.s));t.rounds.forEach(r=>{if(!done(r)){r.drop=r.m.filter(m=>!m.s).flatMap(m=>t.teams?[...m.a,...m.b].map(x=>t.teams.findIndex(q=>q.includes(x))):[...m.a,...m.b]);r.m=r.m.filter(m=>m.s)}});t.R=t.rounds.length;t.done=true;delete t.ctl;save(t);V.tab='resultat';V.r=0;close();scrollTo(0,0)},
  reopen:()=>{const t=T();t.done=false;save(t);V.tab='kampe';V.r=cur(t);close();toast('Turneringen er åben igen')},
  askdel:()=>T().k==='d'?ask('Slet kampen?','Den lægges i papirkurven under Historik, hvor I kan gendanne den.','Slet kamp','kill'):ask('Slet turneringen?','Den lægges i papirkurven under Historik, hvor I kan gendanne den.','Slet turnering','kill'),
  kill:()=>{const t=T();t.del=true;t.delAt=Date.now();save(t);go(V.from==='hist'?{p:'hist'}:{p:'home'});toast('Lagt i papirkurven')},
  leave:v=>{const t=T();if(active(t).length<=4){sh.e='Der skal være mindst 4 spillere tilbage.';return sheet()}
    let k=t.rounds.length;while(k>0&&!touched(t.rounds[k-1]))k--;t.players[v].left=k;replan(t);save(t);sh.e='';render();toast(nm(t,v)+' er meldt fra')},
  rejoin:v=>{const t=T();t.players[v].left=null;replan(t);save(t);render();toast(nm(t,v)+' er med igen')},
  copy:async()=>{try{await navigator.clipboard.writeText(text(T()));toast('Resultatet er kopieret')}catch{toast('Kunne ikke kopiere. Tag et skærmbillede i stedet.')}}
};
function saved(t,r,m,s){setScore(t,r,m,s);V={...V,p:'play',tab:V.tab==='resultat'?'resultat':'kampe',r};close();toast(s[0]===s[1]?'Gemt. Uafgjort':`Gemt. ${side(t,s[0]>s[1]?t.rounds[r].m[m].a:t.rounds[r].m[m].b).join(' og ')} vandt`)}
const ROK=new Set('vend ctl grab nop back hist ppl filt person share shl home open tab round live exit finish close ovl copy link'.split(' '));
document.addEventListener('click',ev=>{const e=ev.target.closest('[data-a]');if(!e||e.disabled||RO&&!ROK.has(e.dataset.a))return;A[e.dataset.a]?.(e.dataset.v,e,ev)});
document.addEventListener('submit',ev=>{ev.preventDefault();
  if(ev.target.id==='f-add'){const i=$('#i-name');addNames(i.value);i.value='';i.focus()}
  if(ev.target.id==='f-link'){const l=parseLink($('#i-link').value);if(!l){$('#l-err').textContent='Det ligner ikke et Padel Battle-link.';return}location.hash=`g=${l.g}${l.k?'&k='+l.k:''}`;location.reload()}
  if(ev.target.id==='f-pl'){const ny=[],dob=[];for(let n of $('#i-pl').value.split(/[,;\n]+/)){n=n.trim().replace(/\s+/g,' ').slice(0,18).trim();if(!n)continue;if(people().some(p=>p.n.toLowerCase()===n.toLowerCase())){dob.push(n);continue}person(n);ny.push(n)}
    if(ny.length||dob.length){render();if(dob.length)$('#pl-err').textContent=`${dob.join(', ')} er allerede på listen. Er det en anden, så tilføj et bogstav eller efternavn.`;if(ny.length)toast(ny.length===1?`${ny[0]} er tilføjet`:`${ny.length} spillere er tilføjet`);$('#i-pl').focus({preventScroll:true})}return}
  if(ev.target.id==='f-me'){const n=$('#i-me').value.trim().replace(/\s+/g,' ');if(n){const p=people().find(x=>x.n.toLowerCase()===n.toLowerCase());setMe(p?{p:p.id,n:p.n}:{p:null,n})}}
  if(ev.target.id==='f-name'){const r=rename(sh.id,$('#i-nm').value);if(r)$('#n-err').textContent=r;else close()}
  if(ev.target.id==='f-late'){const t=T(),n=$('#i-late').value.trim().replace(/\s+/g,' ');if(!n)return;
    if(t.players.some(p=>pname(p).toLowerCase()===n.toLowerCase())){sh.e=`${n} er allerede med.`;return sheet()}
    if(t.players.length>=24){sh.e='Der er plads til højst 24 spillere.';return sheet()}
    {const p=person(n);t.players.push({pid:p.id,n:p.n,left:null})}replan(t);save(t);render();toast(n+' er med fra næste ledige runde')}});
document.addEventListener('input',ev=>{const e=ev.target;if(e.dataset.c!=null){D.cn[e.dataset.c]=e.value;ls.set(DKEY,D)}});
document.addEventListener('change',ev=>{const e=ev.target;if(e.id==='i-date'){D.date=e.value;ls.set(DKEY,D)}
  if(e.dataset.p!=null){const t=T(),p=t.players[+e.dataset.p],r=rename(p.pid,e.value);$('#p-err').textContent=r||'';if(r)e.value=pname(p);else play()}});
function rename(id,v){const n=v.trim().replace(/\s+/g,' ').slice(0,18);if(!n)return'Navnet kan ikke være tomt.';if(people().some(p=>p.id!==id&&p.n.toLowerCase()===n.toLowerCase()))return`Der er allerede en spiller, der hedder ${n}.`;const p=byId(id);if(p.n!==n){p.n=n;save(p)}return''}
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&sh)close()});

// ---------- Start ----------
let seen='';
function changed(){ // der er kommet nyt fra en anden telefon
  const t=V.p==='live'?T():null,log=t?(t.k==='d'?t.log:t.rounds[V.r]?.m[V.m]?.log)||'':'';
  if(V.p==='live'&&log.length>seen.length)ballTo(log.at(-1));seen=log;
  const g=had&&byId(had);if(g&&!g.del&&!g.done&&!isCtl(g)){had=null;sh=null;const y=scrollY;render();scrollTo(0,y);toast(holders(g).length?`${hnames(g)} styrer nu point`:'Du følger nu med');return}
  if(sh||V.p==='setup'||V.p==='who'&&$('#i-me')?.value||V.p==='ppl'&&$('#i-pl')?.value)return;
  const c=['play','live'].includes(V.p)?T():null;if(c?.rounds&&!c.del&&RO&&atCur&&V.p==='play'&&V.tab==='kampe')V.r=cur(c);
  const y=scrollY;render();scrollTo(0,y)}
async function share(v){const u=location.origin+location.pathname+'#g='+LINK.g;
  try{if(navigator.share)await navigator.share({title:'Padel Battle',url:u});else{await navigator.clipboard.writeText(u);toast('Linket er kopieret')}}catch(e){if(e.name!=='AbortError')toast('Kunne ikke dele linket')}}
LINK=readLink();
if(LINK){loadLocal();const k=ls.get(DKEY);if(k&&Array.isArray(k.names))D={...nyKladde(),...k,date:''};
  if(location.hash!==`#g=${LINK.g}`)history.replaceState(null,'',`#g=${LINK.g}`);
  if(!MIG)V={p:'who'};
  render();pull();goLive()}else welcome();
const VER='14';
async function fresh_(){try{const r=await fetch('version.txt?'+Date.now(),{cache:'no-store'});if(!r.ok)return;const v=(await r.text()).trim();
  if(v&&v!==VER&&!sh&&!['live','setup','who'].includes(V.p)&&sessionStorage.getItem('pb-ny')!==v){sessionStorage.setItem('pb-ny',v);location.reload()}}catch{}}
fresh_();setInterval(()=>document.hidden||fresh_(),60000);document.addEventListener('visibilitychange',()=>document.hidden||fresh_());
window.pbLive=()=>LINK&&goLive();load3();addEventListener('hashchange',()=>{if(parseLink(location.hash))location.reload()});
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
}
