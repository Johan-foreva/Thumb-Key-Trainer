(()=>{"use strict";
const TARGETS=["п","ц","х","к","м","у","я","ш","щ"],$=id=>document.getElementById(id);
const e={prompt:$("prompt"),entry:$("entry"),start:$("startBtn"),finish:$("finishBtn"),reset:$("resetBtn"),cpm:$("cpm"),accuracy:$("accuracy"),errors:$("errors"),corrections:$("corrections"),elapsed:$("elapsed"),status:$("status"),round:$("roundLabel"),progress:$("progressLabel"),training:$("training"),stats:$("stats"),statsToggle:$("statsToggle"),back:$("backBtn")};
let bank=[],deck=[],queue=[],current="",round=0,startedAt=null,timer=null,finished=true,transitionPending=false,previous="",errorCount=0,completedErrors=0,activeErrors=0,correctionCount=0,completedCorrect=0,activeCorrect=0,typedCount=0,correctCount=0,letterCounts={},db=null;
function openDB(){return new Promise((ok,no)=>{const r=indexedDB.open("thumb-key-trainer",1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains("sessions"))r.result.createObjectStore("sessions",{keyPath:"id",autoIncrement:true})};r.onsuccess=()=>{db=r.result;ok()};r.onerror=()=>no(r.error)})}
function save(row){return new Promise((ok,no)=>{const t=db.transaction("sessions","readwrite");t.objectStore("sessions").add(row);t.oncomplete=ok;t.onerror=()=>no(t.error)})}
function rows(){return new Promise((ok,no)=>{const r=db.transaction("sessions").objectStore("sessions").getAll();r.onsuccess=()=>ok(r.result.sort((a,b)=>b.id-a.id));r.onerror=()=>no(r.error)})}
function shuffle(){deck=bank.map((_,i)=>i);for(let i=deck.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}}
function draw(){if(!deck.length)shuffle();return bank[deck.pop()]}
function renderQueue(){e.prompt.replaceChildren();queue.slice(0,3).forEach((sentence,i)=>{const line=document.createElement("div");line.className="queue-line queue-"+i;line.textContent=sentence;e.prompt.append(line)})}
function start(){if(!bank.length)return;queue=[draw(),draw(),draw()];current=queue[0];round=0;startedAt=null;finished=false;transitionPending=false;previous="";errorCount=completedErrors=activeErrors=correctionCount=completedCorrect=activeCorrect=typedCount=correctCount=0;letterCounts={};clearInterval(timer);timer=null;e.entry.value="";e.entry.disabled=false;e.start.disabled=true;e.finish.disabled=false;advance(false);e.entry.focus();e.status.textContent="Набирай непрерывно. Следующее предложение появится автоматически."}
function advance(completed){if(completed){const result=align(current,e.entry.value,true);for(const op of result.operations){if(op.type==="equal"||op.type==="replace"||op.type==="delete"){const ch=op.expected.toLowerCase();if(TARGETS.includes(ch)){letterCounts[ch]??={shown:0,correct:0,substitutions:{}};letterCounts[ch].shown++;if(op.type==="equal")letterCounts[ch].correct++;if(op.type==="replace"){const wrong=op.actual.toLowerCase();letterCounts[ch].substitutions[wrong]=(letterCounts[ch].substitutions[wrong]||0)+1}}}}completedErrors+=result.errors;activeErrors=0;errorCount=completedErrors;completedCorrect+=result.correct;activeCorrect=0;correctCount=completedCorrect;queue.shift();queue.push(draw())}current=queue[0]||"";round++;previous="";e.entry.value="";renderQueue();e.round.textContent="Предложение "+round;e.progress.textContent=round+" выполнено";metrics()}
function elapsed(){return startedAt?Date.now()-startedAt:0}function time(ms){let s=Math.floor(ms/1000);return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0")}
function metrics(){let ms=elapsed();e.cpm.textContent=startedAt?String(Math.round(correctCount/ms*60000)):"—";const totalChars=correctCount+errorCount;e.accuracy.textContent=totalChars?Math.round(correctCount/totalChars*100)+"%":"—";e.errors.textContent=errorCount;e.corrections.textContent=correctionCount;e.elapsed.textContent=time(ms)}
function diff(oldText,newText){const a=Array.from(oldText),b=Array.from(newText),n=a.length,m=b.length;if(n*m>40000)return{added:b.slice(n).map((ch,i)=>({ch,index:n+i})),removed:[]};const d=Array.from({length:n+1},()=>new Uint16Array(m+1));for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)d[i][j]=a[i]===b[j]?1+d[i+1][j+1]:Math.max(d[i+1][j],d[i][j+1]);let i=0,j=0,added=[],removed=[];while(i<n&&j<m){if(a[i]===b[j]){i++;j++}else if(d[i+1][j]>=d[i][j+1])removed.push(a[i++]);else added.push({ch:b[j],index:j++})}while(i<n)removed.push(a[i++]);while(j<m)added.push({ch:b[j],index:j++});return{added,removed}}
function align(expectedText,actualText,complete=false){const expected=Array.from(expectedText),actual=Array.from(actualText),n=expected.length,m=actual.length;const dp=Array.from({length:n+1},()=>new Uint32Array(m+1));for(let i=0;i<=n;i++)dp[i][0]=i;for(let j=0;j<=m;j++)dp[0][j]=j;for(let i=1;i<=n;i++)for(let j=1;j<=m;j++){const cost=expected[i-1]===actual[j-1]?0:1;dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+cost)}let i=n;if(!complete){i=0;let best=Infinity;for(let k=0;k<=n;k++){if(dp[k][m]<best){best=dp[k][m];i=k}}}let j=m,operations=[];while(i>0||j>0){if(i>0&&j>0&&expected[i-1]===actual[j-1]&&dp[i][j]===dp[i-1][j-1]){operations.push({type:"equal",expected:expected[i-1],actual:actual[j-1]});i--;j--;continue}if(i>0&&j>0&&dp[i][j]===dp[i-1][j-1]+1){operations.push({type:"replace",expected:expected[i-1],actual:actual[j-1]});i--;j--;continue}if(j>0&&dp[i][j]===dp[i][j-1]+1){operations.push({type:"insert",actual:actual[j-1]});j--;continue}if(i>0){operations.push({type:"delete",expected:expected[i-1]});i--;continue}}operations.reverse();const errors=operations.reduce((sum,op)=>sum+(op.type==="equal"?0:1),0),correct=operations.reduce((sum,op)=>sum+(op.type==="equal"?1:0),0);return{errors,correct,operations}}
function input(){if(finished||transitionPending||!current)return;const value=e.entry.value;if(value===previous)return;if(value.length&&!startedAt){startedAt=Date.now();timer=setInterval(metrics,500)}const changes=diff(previous,value);for(const item of changes.added)typedCount++;const oldErrors=align(current,previous,false).errors;const result=align(current,value,false);activeErrors=result.errors;activeCorrect=result.correct;correctionCount+=Math.max(0,oldErrors-activeErrors);errorCount=completedErrors+activeErrors;correctCount=completedCorrect+activeCorrect;previous=value;metrics();if(value.trimEnd().endsWith(".")){transitionPending=true;e.status.textContent="Предложение завершено. Готовлю следующее…";setTimeout(()=>{if(finished){transitionPending=false;return}advance(true);transitionPending=false;e.entry.focus({preventScroll:true});e.status.textContent="Продолжай — следующее предложение уже на экране."},80)}}
async function finish(){if(finished)return;finished=true;clearInterval(timer);timer=null;e.entry.disabled=true;e.finish.disabled=true;e.start.disabled=false;const ms=Math.max(1,elapsed());if(startedAt){await save({date:new Date().toISOString(),durationMs:ms,cpm:Math.round(correctCount/ms*60000),correctChars:correctCount,typedChars:typedCount,errors:errorCount,corrections:correctionCount,letterCounts,completed:round});e.status.textContent="Тренировка завершена. Статистика сохранена."}else e.status.textContent="Тренировка завершена без набора текста.";metrics()}
async function stats(){e.training.classList.add("hidden");e.stats.classList.remove("hidden");let data=await rows(),agg={};TARGETS.forEach(c=>agg[c]={shown:0,correct:0,subs:{}});let chars=0,errs=0,corrections=0;data.forEach(r=>{chars+=r.correctChars||0;errs+=r.errors||0;corrections+=r.corrections||0;Object.entries(r.letterCounts||{}).forEach(([c,v])=>{if(!agg[c])return;agg[c].shown+=v.shown;agg[c].correct+=v.correct;Object.entries(v.substitutions||{}).forEach(([s,n])=>agg[c].subs[s]=(agg[c].subs[s]||0)+n)})});$("sessions").textContent=data.length;$("totalChars").textContent=chars;$("totalErrors").textContent=errs;$("totalCorrections").textContent=corrections;$("letterStats").innerHTML=TARGETS.map(c=>{let a=agg[c],subs=Object.entries(a.subs).sort((x,y)=>y[1]-x[1]).slice(0,3).map(([s,n])=>s+" ×"+n).join(", ")||"—";return "<tr><td><b>"+c+"</b></td><td>"+a.shown+"</td><td>"+a.correct+"</td><td>"+(a.shown?Math.round(a.correct/a.shown*100)+"%":"—")+"</td><td>"+subs+"</td></tr>"}).join("");$("history").innerHTML=data.slice(0,12).map(r=>"<div class='history-item'>"+new Date(r.date).toLocaleString("ru-RU")+" · "+r.cpm+" зн/мин · "+r.errors+" ошибок · "+(r.corrections||0)+" исправлений · "+(r.completed||0)+" предложений</div>").join("")||'<p class="hint">Пока нет завершённых тренировок.</p>'}
async function exportJSON(){let data={format:"thumb-key-trainer-backup",version:1,exportedAt:new Date().toISOString(),sessions:await rows()},blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="thumb-key-trainer-backup.json";a.click();URL.revokeObjectURL(url)}
async function importJSON(file){let data=JSON.parse(await file.text());if(data.format!=="thumb-key-trainer-backup"||!Array.isArray(data.sessions))throw Error("Это не резервная копия Thumb-Key Trainer.");let t=db.transaction("sessions","readwrite"),s=t.objectStore("sessions");data.sessions.forEach(r=>{let c={...r};delete c.id;s.add(c)});await new Promise((ok,no)=>{t.oncomplete=ok;t.onerror=()=>no(t.error)});await stats();alert("Импортировано записей: "+data.sessions.length)}
e.start.onclick=start;e.finish.onclick=finish;e.entry.addEventListener("input",input);
e.reset.onclick=()=>{clearInterval(timer);timer=null;queue=[];current="";finished=true;transitionPending=false;e.entry.value="";e.entry.disabled=true;e.prompt.textContent="Нажми «Начать», чтобы получить первые предложения.";e.start.disabled=false;e.finish.disabled=true;startedAt=null;round=0;errorCount=completedErrors=activeErrors=correctionCount=completedCorrect=activeCorrect=typedCount=correctCount=0;previous="";metrics();e.status.textContent="Таймер запустится с первым введённым символом."};
e.statsToggle.onclick=stats;e.back.onclick=()=>{e.stats.classList.add("hidden");e.training.classList.remove("hidden")};$("exportBtn").onclick=exportJSON;
$("importFile").onchange=async ev=>{try{if(ev.target.files[0])await importJSON(ev.target.files[0])}catch(err){alert("Ошибка импорта: "+err.message)}ev.target.value=""};
$("clearStatsBtn").onclick=()=>{if(!confirm("Удалить всю историю тренировок?"))return;let t=db.transaction("sessions","readwrite");t.objectStore("sessions").clear();t.oncomplete=stats};
fetch("./sentences/basic.json").then(r=>r.json()).then(x=>{bank=x;if(!Array.isArray(bank)||!bank.length)throw Error()}).catch(()=>e.status.textContent="Не удалось загрузить sentences/basic.json. Проверь, что загружена вся папка.");
openDB().catch(()=>e.status.textContent="Не удалось открыть локальное хранилище статистики.");
if("serviceWorker"in navigator){
 const updateNotice=$("updateNotice"),updateButton=$("updateButton");
 let refreshing=false;
 const showUpdate=()=>updateNotice.classList.remove("hidden");
 const watchWorker=worker=>{
  if(!worker)return;
  worker.addEventListener("statechange",()=>{
   if(worker.state==="installed"&&navigator.serviceWorker.controller)showUpdate();
  });
 };
 navigator.serviceWorker.addEventListener("controllerchange",()=>{
  if(refreshing)location.reload();
 });
 addEventListener("load",async()=>{
  try{
   const registration=await navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"});
   if(registration.waiting&&navigator.serviceWorker.controller)showUpdate();
   watchWorker(registration.installing);
   registration.addEventListener("updatefound",()=>watchWorker(registration.installing));
   registration.update().catch(()=>{});
   document.addEventListener("visibilitychange",()=>{
    if(document.visibilityState==="visible")registration.update().catch(()=>{});
   });
   updateButton.addEventListener("click",()=>{
    const waiting=registration.waiting;
    if(!waiting)return;
    refreshing=true;
    updateButton.disabled=true;
    updateButton.textContent="Обновляю…";
    waiting.postMessage({type:"SKIP_WAITING"});
   });
  }catch(error){}
 });
}
})();