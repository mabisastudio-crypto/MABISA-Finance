import {cfg} from './firebase-config.js';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js';
import {getAuth,GoogleAuthProvider,signInWithPopup,reauthenticateWithPopup,onAuthStateChanged,signOut} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js';
import {initializeFirestore,persistentLocalCache,doc,getDoc,setDoc,deleteDoc,addDoc,collection,query,where,getDocs,serverTimestamp} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
const ADMIN='mabisastudio@gmail.com',app=initializeApp(cfg),auth=getAuth(app),db=initializeFirestore(app,{localCache:persistentLocalCache()});
const $=s=>document.querySelector(s),A=$('#app'),gp=new GoogleAuthProvider();
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const inr=p=>'₹'+(p/100).toLocaleString('en-IN',{minimumFractionDigits:p%100?2:0,maximumFractionDigits:2});
const paise=v=>Math.round(parseFloat(v)*100);
const fmt=t=>new Date(t).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
const nowL=()=>{const d=new Date(Date.now()-new Date().getTimezoneOffset()*6e4);return d.toISOString().slice(0,16)};
const dayKey=t=>new Date(t).toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
const toast=m=>{const t=$('#toast');t.textContent=m;t.className='show';setTimeout(()=>t.className='',2500)};
const buzz=n=>navigator.vibrate&&navigator.vibrate(n);
let me,mem,tab='studio',busy=false,lastAct=Date.now();
const log=(a,d='')=>addDoc(collection(db,'auditLog'),{ownerEmail:me,action:a,detail:d,createdAt:serverTimestamp(),at:Date.now()}).catch(()=>{});
const cats={studio:['Photo','Urgent photo','Frame','Print','Other'],spend:['Milk','Groceries','Tea/Snacks','Travel','Supplies','Other'],fam:['Food','Bills','Travel','Shopping','Health','School','Other']};
// ---------- PIN ----------
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
async function hashPin(pin,salt){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:new TextEncoder().encode(salt),iterations:150000,hash:'SHA-256'},k,256))}
const pinRef=()=>doc(db,'pins',me);
function pinScreen(mode,done){ // mode: set | enter
  let buf='',first='';const lk=JSON.parse(localStorage.lock||'{"n":0,"u":0,"s":0}');
  A.innerHTML=`<div class="lock"><div id="v"><h1>${mode=='set'?'Set your 4-digit PIN':'Enter PIN'}</h1><p class="mu" id="sub">${mode=='set'?'Quick lock on top of Google sign-in':esc(me)}</p><div class="dots">${'<i class="dot"></i>'.repeat(4)}</div><div class="pad">${[1,2,3,4,5,6,7,8,9,'',0,'<'].map(k=>k===''?'<span></span>':`<button data-k="${k}" aria-label="${k}">${esc(k)}</button>`).join('')}</div>${mode=='enter'?'<button class="s" id="fg" style="margin-top:16px">Forgot PIN? Verify with Google</button>':''}</div></div>`;
  const dots=()=>document.querySelectorAll('.dot').forEach((d,i)=>d.classList.toggle('f',i<buf.length));
  const bad=m=>{$('#v').classList.add('shake');buzz([80,50,80]);$('#sub').textContent=m;setTimeout(()=>{$('#v').classList.remove('shake');buf='';dots()},450)};
  if(mode=='enter')$('#fg').onclick=async()=>{try{await reauthenticateWithPopup(auth.currentUser,gp);localStorage.lock='';pinScreen('set',done)}catch(e){toast('Google check failed')}};
  A.onclick=async e=>{const b=e.target.closest('[data-k]');if(!b)return;buzz(15);const k=b.dataset.k;
    if(Date.now()<lk.u)return bad('Locked. Try in '+Math.ceil((lk.u-Date.now())/1000)+'s');
    buf=k=='<'?buf.slice(0,-1):(buf+k).slice(0,4);dots();if(buf.length<4)return;
    if(mode=='set'){if(!first){first=buf;buf='';dots();$('h1').textContent='Enter PIN again';return}
      if(first!==buf){first='';return bad('PINs did not match, start again')}
      const salt=hex(crypto.getRandomValues(new Uint8Array(16)));await setDoc(pinRef(),{ownerEmail:me,salt,hash:await hashPin(buf,salt),createdAt:serverTimestamp()});toast('PIN saved');return unlock(done)}
    const p=await getDoc(pinRef());if(!p.exists())return pinScreen('set',done);
    if(await hashPin(buf,p.data().salt)===p.data().hash){localStorage.lock='';return unlock(done)}
    lk.n++;const w=lk.n>=15?18e5:lk.n>=10?3e5:lk.n>=5?3e4:0;lk.u=w?Date.now()+w:0;localStorage.lock=JSON.stringify(lk);bad(w?'Too many tries. Locked.':'Wrong PIN, '+(5-lk.n%5)+' tries left')}}
function unlock(done){const v=$('#v');v&&v.classList.add('open');buzz(40);setTimeout(done,matchMedia('(prefers-reduced-motion:reduce)').matches?0:600)}
// ---------- Auth ----------
function loginScreen(){A.innerHTML=`<div class="lock"><div><h1>MABISA Finance</h1><p class="mu">Family and studio money tracker</p><br><button class="p" id="gl">Sign in with Google</button></div></div>`;$('#gl').onclick=()=>signInWithPopup(auth,gp).catch(e=>toast('Sign-in failed: '+e.code))}
onAuthStateChanged(auth,async u=>{if(!u)return loginScreen();me=u.email.toLowerCase();
  try{let m=await getDoc(doc(db,'members',me));
    if(!m.exists()&&me==ADMIN){await setDoc(doc(db,'members',me),{ownerEmail:me,name:'Admin',role:'admin',staff:false,active:true,createdAt:serverTimestamp()});m=await getDoc(doc(db,'members',me))}
    if(!m.exists()||m.data().active===false){A.innerHTML=`<div class="lock"><div><h1>No access</h1><p class="mu">${esc(me)} is not a member. Ask admin to add this email.</p><br><button id="so">Sign out</button></div></div>`;return $('#so').onclick=()=>signOut(auth)}
    mem=m.data();const p=await getDoc(pinRef());pinScreen(p.exists()?'enter':'set',start)}catch(e){toast('Error: '+e.code)}});
// ---------- Shell ----------
const isAdmin=()=>me===ADMIN;
function start(){lastAct=Date.now();shell();go(tab)}
function shell(){const t=[['studio','Studio'],['family','Family'],...(isAdmin()?[['admin','Admin']]:[]),['out','Lock']];
  A.innerHTML=`<div class="w"><div class="row"><div><h1>MABISA</h1><span class="mu" id="clk"></span></div><button class="s" id="lo">Sign out</button></div><div id="pg"></div></div><nav class="tabs">${t.map(x=>`<button data-t="${x[0]}" class="${x[0]==tab?'on':''}">${x[1]}</button>`).join('')}</nav>`;
  A.onclick=e=>{const b=e.target.closest('[data-t]');if(b){if(b.dataset.t=='out')return lock();tab=b.dataset.t;document.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('on',x==b));go(tab)}};
  $('#lo').onclick=()=>signOut(auth);const c=()=>$('#clk')&&($('#clk').textContent=new Date().toLocaleString('en-IN',{timeZone:'Asia/Kolkata',weekday:'short',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit'}));c();setInterval(c,1000)}
const lock=()=>getDoc(pinRef()).then(p=>pinScreen(p.exists()?'enter':'set',start));
['click','touchstart','keydown'].forEach(e=>addEventListener(e,()=>lastAct=Date.now()));
setInterval(()=>{if(me&&A.querySelector('.tabs')&&Date.now()-lastAct>6e4)lock()},5e3);
let hid=0;document.addEventListener('visibilitychange',()=>{if(document.hidden)hid=Date.now();else if(me&&A.querySelector('.tabs')&&hid&&Date.now()-hid>6e4)lock()});
const go=t=>{$('#pg').innerHTML='<div class="sk"></div>';({studio,family,admin}[t])().catch(e=>$('#pg').innerHTML='<div class="card">Could not load: '+esc(e.code||e.message)+'</div>')};
const get=async(c,...w)=>(await getDocs(query(collection(db,c),...w))).docs.map(d=>({id:d.id,...d.data()}));
const save=(fn)=>async e=>{if(busy)return;busy=true;try{await fn(e)}catch(x){toast('Failed: '+(x.code||x.message))}busy=false};
const sel=(id,a)=>`<select id="${id}">${a.map(x=>`<option>${esc(x)}</option>`).join('')}</select>`;
// ---------- Studio ----------
async function studio(){const ms=new Date();ms.setDate(1);ms.setHours(0,0,0,0);
  const [ins,outs,days]=await Promise.all([get('studioEntries',where('at','>=',ms.getTime())),get('studioSpends',where('at','>=',ms.getTime())),get('studioDays',where('day','>=',dayKey(ms)))]);
  const td=dayKey(Date.now()),ti=ins.filter(x=>dayKey(x.at)==td),to=outs.filter(x=>dayKey(x.at)==td),S=a=>a.reduce((s,x)=>s+x.amount,0);
  const closed=days.find(d=>d.day==td),mode=m=>S(ti.filter(x=>x.mode==m));
  const byDay={};ins.forEach(x=>byDay[dayKey(x.at)]=(byDay[dayKey(x.at)]||0)+x.amount);const ks=Object.keys(byDay).sort(),mx=Math.max(1,...ks.map(k=>byDay[k]));
  const pts=ks.map((k,i)=>`${ks.length>1?i*280/(ks.length-1):140},${70-byDay[k]/mx*60}`).join(' ');
  const list=[...ti.map(x=>({...x,k:'studioEntries',s:1})),...to.map(x=>({...x,k:'studioSpends',s:-1}))].sort((a,b)=>b.at-a.at);
  $('#pg').innerHTML=`<div class="card"><span class="mu">Today's collection</span><div class="big">${inr(S(ti))}</div><div class="row"><span>Spend ${inr(S(to))}</span><b>Balance ${inr(S(ti)-S(to))}</b></div></div>
  <div class="card"><div class="grid"><div><span class="mu">Cash</span><br><b>${inr(mode('Cash'))}</b></div><div><span class="mu">UPI</span><br><b>${inr(mode('UPI'))}</b></div><div><span class="mu">Card</span><br><b>${inr(mode('Card'))}</b></div></div><p class="mu" style="margin-top:8px">Month: ${inr(S(ins))} in, ${inr(S(outs))} out</p><svg viewBox="0 0 280 80" width="100%" role="img" aria-label="Collection trend"><polyline points="${pts}" fill="none" stroke="#f2b84b" stroke-width="3" stroke-linejoin="round"/></svg></div>
  ${closed?`<div class="card light"><h2>Day closed</h2>Collection ${inr(closed.total)}, spend ${inr(closed.spend)}, balance ${inr(closed.total-closed.spend)}</div>`:`<div class="card"><h2>Add collection</h2>${sel('t',cats.studio)}<input id="c" placeholder="Customer (optional)"><input id="a" type="number" inputmode="decimal" placeholder="Amount ₹">${sel('m',['Cash','UPI','Card'])}<input id="n" placeholder="Note"><input id="d" type="datetime-local" value="${nowL()}"><button class="p" id="si">Save collection</button></div>
  <div class="card"><h2>Add spend</h2>${sel('t2',cats.spend)}<input id="a2" type="number" inputmode="decimal" placeholder="Amount ₹"><input id="n2" placeholder="Note"><button id="so2">Spend</button></div>`}
  <div class="card light"><h2>Today</h2>${list.map(x=>`<div class="row" style="padding:6px 0"><span>${esc(x.type||x.cat)} <span class="mu">${fmt(x.at)} ${esc(x.mode||'')}</span></span><b>${x.s>0?'+':'−'}${inr(x.amount)}${isAdmin()?` <button class="s" data-del="${x.k}/${x.id}">Delete</button>`:''}</b></div>`).join('')||'<span class="mu">Nothing yet</span>'}</div>
  ${!closed&&ti.length+to.length?'<button id="cl">Close today</button>':''}`;
  const add=(c,o)=>{if(!(o.amount>0))return toast('Enter a valid amount');return addDoc(collection(db,c),{...o,ownerEmail:me,createdAt:serverTimestamp()}).then(()=>{log('add '+c,inr(o.amount));toast('Saved');studio()})};
  if($('#si'))$('#si').onclick=save(()=>add('studioEntries',{type:$('#t').value,customer:$('#c').value,amount:paise($('#a').value),mode:$('#m').value,note:$('#n').value,at:new Date($('#d').value).getTime()||Date.now()}));
  if($('#so2'))$('#so2').onclick=save(()=>add('studioSpends',{cat:$('#t2').value,amount:paise($('#a2').value),note:$('#n2').value,at:Date.now()}));
  if($('#cl'))$('#cl').onclick=save(async()=>{if(!confirm('Close today? Total gets locked.'))return;await setDoc(doc(db,'studioDays',td),{day:td,total:S(ti),spend:S(to),ownerEmail:me,createdAt:serverTimestamp()});log('close day',td);studio()});
  document.querySelectorAll('[data-del]').forEach(b=>b.onclick=save(async()=>{if(!confirm('Delete this entry?'))return;const[c,id]=b.dataset.del.split('/'),s=await getDoc(doc(db,c,id)),d=s.data();await deleteDoc(doc(db,c,id));log('delete '+c,inr(d.amount));const t=$('#toast');t.innerHTML='Deleted <u id="un">Undo</u>';t.className='show';$('#un').onclick=async()=>{await setDoc(doc(db,c,id),d);t.className='';studio()};setTimeout(()=>t.className='',5000);studio()}))}
// ---------- Family ----------
async function family(){const ym=dayKey(Date.now()).slice(0,7),ms=new Date(ym+'-01').getTime();
  const [mine,shared,sal]=await Promise.all([get('expenses',where('ownerEmail','==',me)),get('expenses',where('pinned','==',true)),getDoc(doc(db,'salaries',me+'_'+ym))]);
  const cur=mine.filter(x=>x.at>=ms),spent=cur.reduce((s,x)=>s+x.amount,0),salary=sal.exists()?sal.data().amount:0;
  const grp=k=>{const o={};cur.forEach(x=>o[x[k]]=(o[x[k]]||0)+x.amount);return Object.entries(o).map(([a,b])=>`<div class="row"><span>${esc(a)}</span><b>${inr(b)}</b></div>`).join('')};
  $('#pg').innerHTML=`<div class="card"><span class="mu">${esc(mem.name)} · left this month</span><div class="big">${inr(salary-spent)}</div><div class="row"><span>Salary ${inr(salary)}</span><span>Spent ${inr(spent)}</span></div></div>
  <div class="card"><h2>Add expense</h2><input id="a" type="number" inputmode="decimal" placeholder="Amount ₹">${sel('c',cats.fam)}${sel('m',['Cash','Credit card','UPI'])}<input id="n" placeholder="Note"><input id="d" type="datetime-local" value="${nowL()}"><button class="p" id="ad">Save expense</button></div>
  <div class="card"><h2>By mode</h2>${grp('mode')||'<span class="mu">No spend yet</span>'}<h2 style="margin-top:12px">By category</h2>${grp('cat')}</div>
  <div class="card light"><h2>My log</h2>${mine.sort((a,b)=>b.at-a.at).slice(0,30).map(x=>`<div class="row" style="padding:6px 0"><span>${esc(x.cat)} <span class="mu">${fmt(x.at)} ${esc(x.mode)}</span></span><b>${inr(x.amount)} <button class="s" data-pin="${x.id}" data-v="${x.pinned?1:0}">${x.pinned?'Unpin':'Pin'}</button></b></div>`).join('')||'<span class="mu">Empty</span>'}</div>
  <div class="card light"><h2>Shared by family</h2>${shared.sort((a,b)=>b.at-a.at).map(x=>`<div class="row"><span>${esc(x.cat)} ${esc(x.note)} <span class="mu">${esc(x.ownerName||'')}</span></span><b>${inr(x.amount)}</b></div>`).join('')||'<span class="mu">Nothing pinned</span>'}</div>`;
  $('#ad').onclick=save(async()=>{const a=paise($('#a').value);if(!(a>0))return toast('Enter a valid amount');await addDoc(collection(db,'expenses'),{ownerEmail:me,ownerName:mem.name,amount:a,cat:$('#c').value,mode:$('#m').value,note:$('#n').value,at:new Date($('#d').value).getTime()||Date.now(),pinned:false,createdAt:serverTimestamp()});toast('Saved');family()});
  document.querySelectorAll('[data-pin]').forEach(b=>b.onclick=save(async()=>{await setDoc(doc(db,'expenses',b.dataset.pin),{pinned:b.dataset.v!='1'},{merge:true});family()}))}
// ---------- Admin ----------
async function admin(){const ym=dayKey(Date.now()).slice(0,7),[ms,sals,au]=await Promise.all([get('members'),get('salaries'),get('auditLog')]);
  $('#pg').innerHTML=`<div class="card"><h2>Add member</h2><input id="nm" placeholder="Name"><input id="em" type="email" placeholder="Google email"><button class="p" id="am">Add member</button></div>
  ${ms.map(m=>{const s=sals.find(x=>x.id==m.id+'_'+ym);return`<div class="card"><div class="row"><b>${esc(m.name)}</b><span class="mu">${esc(m.active===false?'inactive':m.role)}</span></div><div class="mu">${esc(m.id)}</div><div class="row" style="margin-top:8px"><input data-s="${m.id}" type="number" inputmode="decimal" placeholder="Salary ₹ (${ym})" value="${s?s.amount/100:''}" style="margin:0"><button class="s" data-sv="${m.id}">Set</button></div><div class="row" style="margin-top:8px"><button class="s" data-rp="${m.id}">Reset PIN</button><button class="s" data-pd="${m.id}">${s&&s.paid?'Paid ✓':'Mark paid'}</button><button class="s" data-ac="${m.id}" data-v="${m.active===false?0:1}">${m.active===false?'Activate':'Deactivate'}</button></div></div>`}).join('')}
  <div class="card"><button id="csv">Export studio CSV (this month)</button></div>
  <div class="card light"><h2>Audit log</h2>${au.sort((a,b)=>b.at-a.at).slice(0,15).map(x=>`<div>${esc(x.action)} ${esc(x.detail)}<br><span class="mu">${esc(x.ownerEmail)} · ${fmt(x.at)}</span></div>`).join('')}</div>`;
  $('#am').onclick=save(async()=>{const e=$('#em').value.trim().toLowerCase(),n=$('#nm').value.trim();if(!e||!n)return toast('Name and email needed');await setDoc(doc(db,'members',e),{ownerEmail:ADMIN,name:n,role:'member',staff:/gafur/i.test(n),active:true,createdAt:serverTimestamp()});log('add member',e);admin()});
  document.querySelectorAll('[data-sv]').forEach(b=>b.onclick=save(async()=>{const id=b.dataset.sv,a=paise(document.querySelector(`[data-s="${id}"]`).value);if(!(a>=0))return;await setDoc(doc(db,'salaries',id+'_'+ym),{ownerEmail:id,amount:a,month:ym,paid:false},{merge:true});log('salary',id+' '+inr(a));toast('Saved')}));
  document.querySelectorAll('[data-rp]').forEach(b=>b.onclick=save(async()=>{if(!confirm('Reset PIN for '+b.dataset.rp+'?'))return;await deleteDoc(doc(db,'pins',b.dataset.rp));log('reset pin',b.dataset.rp);toast('PIN reset')}));
  document.querySelectorAll('[data-pd]').forEach(b=>b.onclick=save(async()=>{await setDoc(doc(db,'salaries',b.dataset.pd+'_'+ym),{ownerEmail:b.dataset.pd,month:ym,paid:true},{merge:true});admin()}));
  document.querySelectorAll('[data-ac]').forEach(b=>b.onclick=save(async()=>{if(b.dataset.ac==ADMIN)return toast('Cannot deactivate admin');await setDoc(doc(db,'members',b.dataset.ac),{active:b.dataset.v=='0'},{merge:true});admin()}));
  $('#csv').onclick=save(async()=>{const d=new Date();d.setDate(1);d.setHours(0,0,0,0);const r=[...(await get('studioEntries',where('at','>=',d.getTime()))).map(x=>['in',x.type,x.mode,x.amount/100,x.at,x.note]),...(await get('studioSpends',where('at','>=',d.getTime()))).map(x=>['out',x.cat,'',x.amount/100,x.at,x.note])];
    const csv='kind,type,mode,rupees,date,note\n'+r.map(x=>{x[4]=new Date(x[4]).toISOString();return x.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')}).join('\n'),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='studio.csv';a.click()});}
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
