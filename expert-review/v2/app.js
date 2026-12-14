const STORAGE='hkmpa-expert-review-v2';
const issueOptions=[['ambiguous','Wording unclear'],['score-boundary','Score boundary unclear'],['scope','Scope or applicability'],['overlap','Overlap with another item'],['evidence','Evidence missing or outdated'],['other','Other concern']];
let activeSite='MPNR',referenceCatalog={},contextCatalog={},contextSheet='attributes',mettAnswerOptions={},siteLoadToken=0,questions=[],reviews=loadReviews('MPNR'),peerReviews=loadPeers(),view='questions',group='All',searchText='',status='all',scoreSummaryRequest=0;
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function reviewStorageKey(site=activeSite){return site==='MPNR'?STORAGE:`${STORAGE}-${site.toLowerCase()}`}
function loadReviews(site='MPNR'){try{return JSON.parse(localStorage.getItem(reviewStorageKey(site))||'{}')}catch{return {}}}
function loadPeers(){try{return JSON.parse(localStorage.getItem(STORAGE+'-peers')||'[]')}catch{return []}}
function save(){localStorage.setItem(reviewStorageKey(),JSON.stringify(reviews));$('#saveState').textContent='Saved just now';setTimeout(()=>$('#saveState').textContent='Saved in this browser',1200);summary()}
// Keep responses to the previous HK wording available in browser storage and exports.
function responseKey(id){
  if(id==='HK-01')return 'HK-01@3';
  return id.startsWith('HK-') ? id+'@2' : id;
}
function previousQuestion(q){
  const previous=q.previousAssessment;
  if(!previous)return '';
  return `<p class="scalenote">Previous question · <del>${esc(previous.question)}</del></p>`;
}
function getReview(id){return reviews[responseKey(id)]||{score:'',issues:[],comment:'',suggestion:'',evidence:'',touched:false}}
function labelGroup(g){return g==='Hong Kong add-on'?'HK add-on':g==='Additional point'?'Additional point':'Core question'}
function isReviewed(r){return r.touched||r.score!==''||r.issues.length||r.comment||r.suggestion||r.evidence}
function hasDifference(q,r){return q.draftScore!=null&&r.score!=null&&r.score!==''&&r.score!=='NA'&&Number(r.score)!==q.draftScore}
function isFlagged(r){return r.issues.length>0||!!r.suggestion}
function summary(){let rev=0,flag=0,diff=0;for(const q of questions){if(q.reviewStatus==='Retired')continue;const r=getReview(q.id);if(isReviewed(r))rev++;if(isFlagged(r))flag++;if(hasDifference(q,r))diff++}$('#reviewedCount').textContent=rev;$('#flaggedCount').textContent=flag;$('#changedCount').textContent=diff;$('#peerCount').textContent=peerReviews.filter(p=>(p.site?.code||p.site||'MPNR')===activeSite).length}
function matches(q){if(q.reviewStatus==='Retired'&&status!=='all')return false;const r=getReview(q.id);if(group!=='All'&&q.group!==group)return false;if(status==='unreviewed'&&isReviewed(r))return false;if(status==='reviewed'&&!isReviewed(r))return false;if(status==='flagged'&&!isFlagged(r))return false;if(status==='changed'&&!hasDifference(q,r))return false;if(searchText){const hay=[q.id,q.question,q.previousAssessment?.question,q.element,q.evidence,q.references,r.comment,r.suggestion].join(' ').toLowerCase();if(!hay.includes(searchText))return false}return true}
function render(){const showingSummary=view==='summary',showingReferences=!showingSummary&&group==='References',showingContext=!showingSummary&&group==='Context',specialView=showingSummary||showingReferences||showingContext,panel=$('#referencePanel'),contextPanel=$('#contextPanel'),scorePanel=$('#scoreSummaryPanel'),questionList=$('#questionList'),empty=$('#empty');document.querySelectorAll('.view-tab[data-view]').forEach(tab=>{const selected=tab.dataset.view===view;tab.classList.toggle('active',selected);tab.setAttribute('aria-selected',String(selected))});$('#questionWorkspace').classList.toggle('hidden',showingSummary);$('.site-tab-strip').classList.toggle('hidden',showingSummary);$('.summary-strip').classList.toggle('hidden',showingSummary);$('.toolbar').classList.toggle('hidden',showingSummary);panel.classList.toggle('hidden',!showingReferences);contextPanel.classList.toggle('hidden',!showingContext);scorePanel.classList.toggle('hidden',!showingSummary);questionList.classList.toggle('hidden',specialView);$('#statusFilter').classList.toggle('hidden',specialView);$('.search-row').classList.toggle('hidden',showingSummary);$('#search').placeholder=showingReferences?'Search information sources…':showingContext?'Search context…':'Search question, evidence or ID…';if(specialView){empty.classList.add('hidden');if(showingSummary)renderScoreSummary();else if(showingReferences)renderReferenceList();else renderContext();summary();return}const rows=questions.filter(matches);empty.classList.toggle('hidden',rows.length>0);questionList.innerHTML=rows.map(q=>card(q)).join('');summary()}
function renderReferenceList(){const list=$('#referenceList'),entries=Object.entries(referenceCatalog).sort((a,b)=>Number(a[0])-Number(b[0])).filter(([id,source])=>!searchText||`${id} ${source.citation}`.toLowerCase().includes(searchText));if(!entries.length){list.innerHTML=`<div class="compare-empty">${Object.keys(referenceCatalog).length?'No information sources match your search.':'No information sources are listed for this site.'}</div>`;return}list.innerHTML=`<ol class="reference-list">${entries.map(([id,source])=>`<li><span class="reference-number">${esc(id)}</span>${source.url?`<a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.citation)}</a>`:esc(source.citation)}${source.zoteroUrl?` <a class="zotero-reference" href="${esc(source.zoteroUrl)}" target="_blank" rel="noopener noreferrer">Zotero</a>`:''}${source.pdfUrl?` <a class="reference-pdf" href="${esc(source.pdfUrl)}" target="_blank" rel="noopener noreferrer">Emergency action plan PDF</a>`:''}</li>`).join('')}</ol>`}
function renderContext(){const content=$('#contextContent'),tabs=[...document.querySelectorAll('.context-sheet-tab')],name=document.querySelector(`.site-tab[data-site="${activeSite}"]`)?.dataset.name||activeSite;tabs.forEach(tab=>{const selected=tab.dataset.sheet===contextSheet;tab.classList.toggle('active',selected);tab.setAttribute('aria-selected',String(selected))});const rows=contextCatalog[contextSheet]||[];if(!contextCatalog.attributes&&!contextCatalog.threats){content.innerHTML=`<div class="compare-empty">Context sheets for ${esc(name)} have not been added yet.</div>`;return}const relevant=rows.filter(row=>!searchText||Object.values(row).join(' ').toLowerCase().includes(searchText));if(!relevant.length){content.innerHTML=`<div class="compare-empty">${contextSheet==='threats'&&!rows.length?'No site-specific threat assessment has been compiled for this MPA yet.':'No context entries match your search.'}</div>`;return}if(contextSheet==='attributes'){content.innerHTML=`<div class="context-table-wrap"><table class="context-table"><thead><tr><th>MPA attribute</th><th>Your answer</th><th>Notes</th><th>Information sources</th></tr></thead><tbody>${relevant.map(row=>`<tr><th scope="row">${esc(row.field)}</th><td>${esc(row.value)}</td><td>${esc(row.notes||'')}</td><td>${row.references?renderReferences(row.references):'—'}</td></tr>`).join('')}</tbody></table></div>`;return}content.innerHTML=`<p class="threat-rating-note">Threat ratings shown here are from the 2024–2029 plan’s Miradi-based assessment (Scope, Severity and Irreversibility). They are plan ratings, not METT scores.</p><div class="threat-list">${relevant.map(row=>`<article class="threat-card"><div class="threat-card-head"><div><span class="threat-category">${esc(row.category)}</span><h3>${esc(row.threat)}</h3></div><div class="threat-levels"><span>Scope: <b>${esc(row.scope)}</b></span><span>Severity: <b>${esc(row.planSeverity)}</b></span><span>Irreversibility: <b>${esc(row.irreversibility)}</b></span></div></div><dl class="threat-details"><div><dt>Description</dt><dd>${esc(row.description)}</dd></div><div><dt>Main values affected</dt><dd>${esc(row.values)}</dd></div><div><dt>Information sources</dt><dd>${row.sources?renderReferences(row.sources):'—'}</dd></div><div><dt>Plan response / management implication</dt><dd>${esc(row.managementResponse)}</dd></div>${row.notes?`<div><dt>Notes</dt><dd>${esc(row.notes)}</dd></div>`:''}</dl></article>`).join('')}</div>`}
const summaryElements=['Planning','Inputs','Process','Outputs','Outcomes'];
const scoreSummarySites=[
  {code:'MPNR',name:'Mai Po Nature Reserve',group:'Benchmark and reserve',type:'benchmark',established:1983,area:380,color:'#0072B2'},
  {code:'CDMR',name:"Cape d'Aguilar Marine Reserve",group:'Benchmark and reserve',type:'marine reserve',established:1996,area:20,color:'#D55E00'},
  {code:'HHWMP',name:'Hoi Ha Wan Marine Park',group:'Eastern marine parks',type:'eastern MP',established:1996,area:260,color:'#E69F00'},
  {code:'YCTMP',name:'Yan Chau Tong Marine Park',group:'Eastern marine parks',type:'eastern MP',established:1996,area:680,color:'#E69F00'},
  {code:'TPCMP',name:'Tung Ping Chau Marine Park',group:'Eastern marine parks',type:'eastern MP',established:2001,area:270,color:'#E69F00'},
  {code:'SCLKCMP',name:'Sha Chau & Lung Kwu Chau Marine Park',group:'Western marine parks',type:'western MP',established:1996,area:1200,color:'#CC79A7'},
  {code:'BMP',name:'The Brothers Marine Park',group:'Western marine parks',type:'western MP',established:2016,area:970,color:'#CC79A7'},
  {code:'SWLMP',name:'Southwest Lantau Marine Park',group:'Western marine parks',type:'western MP',established:2020,area:650,color:'#CC79A7'},
  {code:'SLMP',name:'South Lantau Marine Park',group:'Western marine parks',type:'western MP',established:2022,area:2067,color:'#CC79A7'},
  {code:'NLMP',name:'North Lantau Marine Park',group:'Western marine parks',type:'western MP',established:2024,area:2400,color:'#CC79A7'}
];
function summaryPoint(index,value){const angle=(index*72-90)*Math.PI/180,radius=58*value/100;return [120+radius*Math.cos(angle),105+radius*Math.sin(angle)]}
function summaryPolygon(values){return values.map((value,index)=>summaryPoint(index,value).map(n=>n.toFixed(1)).join(',')).join(' ')}
function summaryRgba(hex,alpha){const n=parseInt(hex.slice(1),16);return `rgba(${n>>16},${(n>>8)&255},${n&255},${alpha})`}
function formatSummaryPercent(value){
  return value===null?'Unscored':value.toFixed(1)+'%';
}
function questionScoreRow(question,responses){
  if(question.max<=0||question.reviewStatus==='Retired')
    return {question,score:null,hasReview:false,status:'Retired'};
  const saved=responses[responseKey(question.id)]?.score;
  const hasReview=saved!=null&&saved!=='';
  const raw=hasReview?saved:question.draftScore;
  const numeric=raw!=null&&raw!==''&&raw!=='NA'?Number(raw):NaN;
  const score=Number.isInteger(numeric)&&numeric>=0&&numeric<=question.max?numeric:null;
  const status=raw==='NA'?'Can’t assess':question.reviewStatus||'Unscored';
  return {question,score,hasReview,status};
}
function assessSummarySite(site,questions,responses){
  const scoreRows=questions.map(q=>questionScoreRow(q,responses));
  const stats=summaryElements.map(()=>({earned:0,possible:0,count:0,active:0}));
  let reviewerCount=0;
  for(const {question,score,hasReview,status} of scoreRows){
    if(status==='Retired')continue;
    const stat=stats[summaryElements.indexOf(question.element)];
    if(!stat)continue;
    stat.active++;
    if(hasReview)reviewerCount++;
    if(score===null)continue;
    stat.earned+=score;
    stat.possible+=question.max;
    stat.count++;
  }
  const total={earned:0,possible:0,count:0,active:0};
  for(const stat of stats){
    for(const key of Object.keys(total))total[key]+=stat[key];
    stat.percent=stat.possible?100*stat.earned/stat.possible:null;
  }
  return {...site,...total,stats,scoreRows,reviewerCount,overall:total.possible?100*total.earned/total.possible:null};
}
function radarProfile(stats,color,benchmark){
  const values=stats.map(stat=>stat.percent);
  const dash=benchmark?' stroke-dasharray="4 3"':'';
  let shape='';
  if(values.every(value=>value!==null)){
    shape=`<polygon points="${summaryPolygon(values)}" fill="${benchmark?'none':summaryRgba(color,.2)}" stroke="${color}" stroke-width="${benchmark?1.5:2}"${dash}/>`;
    if(benchmark)return shape;
  }
  stats.forEach((stat,i)=>{
    if(stat.percent===null)return;
    const [x,y]=summaryPoint(i,stat.percent);
    shape+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${benchmark?2:3}" fill="${color}"><title>${summaryElements[i]} · ${formatSummaryPercent(stat.percent)} (${stat.earned}/${stat.possible})</title></circle>`;
  });
  return shape;
}
function summaryRadar(site,benchmark){
  const description=summaryElements.map((e,i)=>e+' '+formatSummaryPercent(site.stats[i].percent)).join(', ');
  let svg=`<svg class="summary-radar" viewBox="0 0 240 210" role="img" aria-label="${esc(site.code+' · '+description)}"><title>${esc(site.name)} score profile</title>`;
  for(const level of [25,50,75,100]){
    svg+=`<polygon points="${summaryPolygon(summaryElements.map(()=>level))}" fill="none" stroke="rgba(137,135,129,.35)" stroke-width="1"/>`;
  }
  summaryElements.forEach((element,i)=>{
    const [x,y]=summaryPoint(i,100);
    const [tx,ty]=summaryPoint(i,115);
    const anchor=tx>126?'start':tx<114?'end':'middle';
    svg+=`<line x1="120" y1="105" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(137,135,129,.35)"/><text class="summary-radar-label" x="${tx.toFixed(1)}" y="${(ty+4).toFixed(1)}" text-anchor="${anchor}">${element}</text>`;
  });
  if(site.code!=='MPNR')svg+=radarProfile(benchmark,'#0072B2',true);
  return svg+radarProfile(site.stats,site.color,false)+'</svg>';
}
function summarySiteCard(site,benchmark){
  const age=Math.max(0,new Date().getFullYear()-site.established);
  const coverage=`${site.count} of ${site.active} questions scored · ${site.earned}/${site.possible} points`;
  const source=site.reviewerCount?`${site.reviewerCount} saved review response(s) applied`:'Current draft';
  return `<article class="summary-site"><div class="summary-site-head"><div><b>${esc(site.code)}</b><span>${esc(site.type)}</span></div><strong>${formatSummaryPercent(site.overall)}</strong></div>
    <div class="summary-site-name">${esc(site.name)}</div><div class="summary-meta">${age} years · ${site.area.toLocaleString('en-GB')} ha</div>
    <div class="summary-meta">${coverage}<br>${source}</div>${summaryRadar(site,benchmark)}
    <dl class="summary-element-values">${site.stats.map((stat,i)=>`<div><dt>${summaryElements[i]}</dt><dd>${formatSummaryPercent(stat.percent)} <small>(${stat.earned}/${stat.possible})</small></dd></div>`).join('')}</dl></article>`;
}
let displayedSummary=null;
async function exportSiteComparison(){
  const snapshot=displayedSummary,button=$('#exportSiteComparison');
  if(!snapshot)return;
  button.disabled=true;
  try{
    const response=await fetch('comparison-template.xlsx');
    if(!response.ok)throw Error();
    const bytes=await buildComparisonWorkbook(snapshot,summaryElements,await response.arrayBuffer());
    download(bytes,'HKMPA-site-comparison.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }catch{
    toast('Could not export the comparison workbook. Please try again.');
  }finally{
    button.disabled=!displayedSummary;
  }
}
$('#exportSiteComparison').addEventListener('click',exportSiteComparison);
async function renderScoreSummary(){
  displayedSummary=null;
  $('#exportSiteComparison').disabled=true;
  const content=$('#scoreSummaryContent'),request=++scoreSummaryRequest;
  content.innerHTML='<div class="compare-empty">Loading current scores…</div>';
  try{
    const assessed=await Promise.all(scoreSummarySites.map(async site=>{
      const response=await fetch(siteDataFiles[site.code],{cache:'no-cache'});
      if(!response.ok)throw Error();
      return assessSummarySite(site,await response.json(),loadReviews(site.code));
    }));
    if(request!==scoreSummaryRequest)return;
    const benchmark=assessed.find(site=>site.code==='MPNR').stats;
    content.innerHTML=['Benchmark and reserve','Eastern marine parks','Western marine parks'].map(group=>{
      const sites=assessed.filter(site=>site.group===group);
      const scores=sites.map(site=>site.overall).filter(value=>value!==null);
      let groupStats='';
      if(group!=='Benchmark and reserve'&&scores.length){
        const mean=scores.reduce((sum,v)=>sum+v,0)/scores.length;
        const sd=scores.length>1?Math.sqrt(scores.reduce((sum,v)=>sum+(v-mean)**2,0)/(scores.length-1)):null;
        groupStats=`<span>Mean ${formatSummaryPercent(mean)}${sd===null?'':' · SD '+sd.toFixed(1)}</span>`;
      }
      return `<section class="summary-cohort"><h3 class="summary-cohort-title">${esc(group)}${groupStats}</h3><div class="summary-sites">${sites.map(site=>summarySiteCard(site,benchmark)).join('')}</div></section>`;
    }).join('');
    displayedSummary=assessed;
    $('#exportSiteComparison').disabled=false;
  }catch{
    if(request===scoreSummaryRequest)content.innerHTML='<div class="compare-empty">Could not load the current score files. Reopen Summary to try again.</div>';
  }
}
function renderReferences(refs){const text=String(refs??'').trim();if(!text)return '';const ids=text.split(',').map(x=>x.trim());if(!ids.every(id=>/^\d+$/.test(id)))return esc(text);return ids.map(id=>{const source=referenceCatalog[id];if(!source)return esc(id);const url=source.zoteroUrl||source.url;return url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(source.citation)}">${esc(id)}</a>`:`<span title="${esc(source.citation)}">${esc(id)}</span>`}).join(', ')}
function card(q){
if(q.reviewStatus==='Retired'){
  return `<article class="qcard" id="q-${esc(q.id)}"><div class="qbody"><h2 class="qtitle">${esc(q.id)} · Retired</h2>${previousQuestion(q)}</div></article>`;
}
const r=getReview(q.id), g=q.group==='Core'?'core':q.group==='Additional point'?'additional':'hk';const choices=Array.from({length:q.max+1},(_,i)=>`<label class="score-choice"><input type="radio" name="score-${esc(q.id)}" value="${i}" ${String(r.score)===String(i)?'checked':''} data-id="${esc(q.id)}" data-key="score"><span>${i}</span></label>`).join('')+`<label class="score-choice na"><input type="radio" name="score-${esc(q.id)}" value="NA" ${r.score==='NA'?'checked':''} data-id="${esc(q.id)}" data-key="score"><span>Can't assess</span></label>`;
const answerIndex=r.score!==''&&r.score!=='NA'?Number(r.score):NaN,selectedAnswer=q.group==='Core'&&Number.isInteger(answerIndex)?mettAnswerOptions[q.id]?.[answerIndex]:'';
const answerPreview=selectedAnswer?`<div class="selected-answer" role="status" aria-live="polite"><strong>METT answer</strong> ${esc(selectedAnswer)}</div>`:'';
const issues=issueOptions.map(([v,l])=>`<label class="check"><input type="checkbox" value="${v}" data-id="${esc(q.id)}" data-key="issue" ${r.issues.includes(v)?'checked':''}><span>${l}</span></label>`).join('');
const flags=isFlagged(r)?'<span class="flagged">Flagged for discussion</span>':'';const diff=hasDifference(q,r)?'<span class="changed">Score differs from draft</span>':'';const draftSummary=q.draftScore==null?esc(q.reviewStatus||'Draft not scored'):`Draft ${q.draftScore}<small>/ ${q.max} · confidence ${esc(q.confidence||'not stated')}</small>`;
return `<article class="qcard" id="q-${esc(q.id)}"><div class="qhead"><div class="qnumber">${esc(q.id)}</div><div class="qmeta"><div class="tags"><span class="tag ${g}">${labelGroup(q.group)}</span>${q.element?`<span class="element">${esc(q.element)}</span>`:''}</div><h2 class="qtitle">${q.parentQuestion?`<small>${esc(q.parentQuestion)}</small> `: ''}${esc(q.question)}</h2>${previousQuestion(q)}${q.guidance?`<p class="scalenote">${esc(q.guidance)}</p>`:''}</div></div><div class="qbody"><details class="draft"><summary>Compare with draft score and evidence</summary><div class="draft-content"><div><span class="draft-score">${draftSummary}</span></div>${q.draftAnswer?`<div class="draft-line"><strong>Draft answer</strong><div class="evtext">${esc(q.draftAnswer)}</div></div>`:''}<div class="draft-line"><strong>Draft rationale / evidence</strong><div class="evtext">${esc(q.evidence||'No draft evidence entered.')}</div></div>${q.references?`<div class="draft-line"><strong>Information sources</strong>${renderReferences(q.references)}</div>`:''}</div></details><div class="qreview"><div class="scorebox"><label>Independent score <span style="font-weight:500;color:#82908a">(max ${q.max})</span></label><div class="score-options">${choices}</div><p class="scalenote">0 = not achieved · ${q.max} = fully achieved. Select “Can’t assess” if evidence is insufficient.</p>${answerPreview}</div><div class="inputs"><div><p class="clarity-title">Flag a discussion issue</p><div class="checks">${issues}</div></div><div class="text-fields"><label>Comment / reasoning<textarea data-id="${esc(q.id)}" data-key="comment" placeholder="Why should this score or question be discussed?">${esc(r.comment)}</textarea></label><label>Suggested wording or score change<textarea data-id="${esc(q.id)}" data-key="suggestion" placeholder="Propose a clearer question, evidence threshold, or score">${esc(r.suggestion)}</textarea></label><label>Additional evidence or source<textarea data-id="${esc(q.id)}" data-key="evidence" placeholder="Source, date, page, or site example">${esc(r.evidence)}</textarea></label></div><div class="statusline">${isReviewed(r)?'Your review is saved.':'Not reviewed yet.'} ${flags} ${diff}</div></div></div></div></article>`}
function update(id,key,val){const r=getReview(id);if(key==='issue'){r.issues=val.checked?[...new Set([...r.issues,val.value])]:r.issues.filter(x=>x!==val.value)}else r[key]=val;r.touched=true;reviews[responseKey(id)]=r;save();const y=window.scrollY;render();window.scrollTo(0,y)}
function download(data,name,type='application/json'){const blob=new Blob([data],{type}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function exportReview(){
  const reviewerName=$('#reviewerName').value.trim();
  if(!reviewerName){toast('Enter your reviewer name before exporting.');$('#reviewerName').focus();return}
  const sites=scoreSummarySites.map(({code,name})=>({code,name,responses:loadReviews(code)}))
    .filter(site=>Object.keys(site.responses).length);
  if(!sites.length){toast('Add a response before exporting your review.');return}
  const payload={format:'HKMPA external review',version:3,sites,exportedAt:new Date().toISOString(),reviewer:{name:reviewerName,affiliation:$('#reviewerAffiliation').value}};
  const nameForFile=reviewerName.normalize('NFKC').replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,80);
  const scope=sites.length===1?sites[0].code:'multi-site';
  const filename=['hkmpa-expert-review',scope,nameForFile].filter(Boolean).join('-')+'.json';
  download(JSON.stringify(payload,null,2),filename);
  toast('Review file downloaded. Share it with the facilitator.');
}
function isRecord(value){return value!==null&&typeof value==='object'&&!Array.isArray(value)}
function reviewEntries(payload){
  if(!isRecord(payload))throw Error();
  let sites;
  if(payload.version===2||payload.version===3){
    if(payload.format!=='HKMPA external review'||!Array.isArray(payload.sites)||!payload.sites.length)throw Error();
    sites=payload.sites;
  }else{
    if(payload.version!=null&&payload.version!==1)throw Error();
    // The original Mai Po export predates the site field.
    sites=[{code:payload.site===undefined?'MPNR':(payload.site?.code??payload.site),responses:payload.responses}];
  }
  const seen=new Set();
  return sites.map(({code,responses})=>{
    if(!Object.hasOwn(siteDataFiles,code)||seen.has(code)||!isRecord(responses))throw Error();
    seen.add(code);
    for(const [id,r] of Object.entries(responses)){
      if(!/^(?:[1-9]\d*[abc]?|HK-\d{2}(?:@2)?|HK-01@3)$/.test(id)||!isRecord(r)||
        !['score','issues','comment','suggestion','evidence','touched'].some(key=>Object.hasOwn(r,key))||
        (r.issues!=null&&!Array.isArray(r.issues)))throw Error();
    }
    return {site:code,reviewer:payload.reviewer||{},exportedAt:payload.exportedAt||'',responses};
  });
}
async function importReview(file){
  let entries;
  try{entries=reviewEntries(JSON.parse(await file.text()))}
  catch{toast('That file is not a valid review export.');return}
  const current=loadPeers();
  const additions=entries.filter(entry=>!current.some(peer=>
    (peer.site?.code||peer.site||'MPNR')===entry.site&&peer.exportedAt===entry.exportedAt&&
    JSON.stringify(peer.reviewer)===JSON.stringify(entry.reviewer)&&
    JSON.stringify(peer.responses)===JSON.stringify(entry.responses)));
  const next=current.concat(additions);
  try{localStorage.setItem(STORAGE+'-peers',JSON.stringify(next))}
  catch{toast('Could not save imported reviews in this browser.');return}
  peerReviews=next;
  summary();
  renderComparison();
  toast(additions.length?'Imported reviews for '+additions.map(p=>p.site).join(', ')+'.':'This review has already been imported.');
}
function peerSite(peer){return peer.site?.code||peer.site||'MPNR'}
function renderReviewControls(peers){
  const controls=$('#reviewControls');
  $('#selectImports').disabled=!peers.length;
  controls.dataset.site=activeSite;
  $('#clearSelected').disabled=true;
  $('#reviewChoices').innerHTML=peers.map((peer,index)=>{
    const date=new Date(peer.exportedAt);
    const label=[peer.reviewer?.name||'Reviewer',peer.reviewer?.affiliation,
      Number.isFinite(date.getTime())?date.toLocaleString():null].filter(Boolean).join(' · ');
    return `<label class="check"><input type="checkbox" value="${index}"><span>${esc(label)}</span></label>`;
  }).join('');
}
function selectedImports(){return [...document.querySelectorAll('#reviewChoices input:checked')]}
$('#reviewChoices').addEventListener('change',()=>{$('#clearSelected').disabled=!selectedImports().length});
$('#selectImports').addEventListener('click',()=>{
  document.querySelectorAll('#reviewChoices input').forEach(box=>{box.checked=true});
  $('#clearSelected').disabled=!selectedImports().length;
});
$('#clearSelected').addEventListener('click',()=>{
  if($('#reviewControls').dataset.site!==activeSite)return;
  const peers=peerReviews.filter(peer=>peerSite(peer)===activeSite);
  const selected=new Set(selectedImports().map(box=>JSON.stringify(peers[Number(box.value)])));
  if(!selected.size||!window.confirm(`Clear ${selected.size} imported review(s) for ${activeSite} from this browser?`))return;
  const next=loadPeers().filter(peer=>peerSite(peer)!==activeSite||!selected.has(JSON.stringify(peer)));
  try{localStorage.setItem(STORAGE+'-peers',JSON.stringify(next))}
  catch{toast('Could not clear the selected reviews.');return}
  peerReviews=next;
  summary();
  renderComparison();
  toast('Selected imports cleared for '+activeSite+'.');
});
function renderComparison(){$('#compareSite').textContent=activeSite;const content=$('#compareContent'),sitePeers=peerReviews.filter(p=>(p.site?.code||p.site||'MPNR')===activeSite);renderReviewControls(sitePeers);if(!sitePeers.length){const otherSites=[...new Set(peerReviews.map(peerSite))].filter(code=>Object.hasOwn(siteDataFiles,code));
content.innerHTML=`<p class="compare-empty">No imported reviews for ${esc(activeSite)} in this browser. ${otherSites.length?'To manage existing imports, select a site tab: '+otherSites.map(esc).join(', ')+'.':'Use the import button at the bottom of the page to add a reviewer’s JSON.'}</p>`;return}const rows=questions.flatMap(q=>{
 const editions=[{...q,key:responseKey(q.id)}];
 if(q.previousAssessment){
   const key=q.earlierAssessment?q.id+'@2':q.id;
   editions.push({...q.previousAssessment,id:q.id,group:q.group,key,question:'Previous wording · '+q.previousAssessment.question});
 }
 if(q.earlierAssessment)editions.push({...q.earlierAssessment,id:q.id,group:q.group,key:q.id,question:'Earlier wording · '+q.earlierAssessment.question});
 return editions.map(item=>({q:item,entries:sitePeers.map(p=>({name:p.reviewer?.name||'Reviewer',affiliation:p.reviewer?.affiliation||'',r:p.responses?.[item.key]})).filter(x=>x.r&&((x.r.score!=null&&x.r.score!=='')||x.r.touched||x.r.issues?.length||x.r.comment||x.r.suggestion||x.r.evidence))})).filter(x=>x.entries.length);
});content.innerHTML=rows.length?`<p class="compare-meta">${sitePeers.length} ${activeSite} reviewer file${sitePeers.length===1?'':'s'} · ${rows.length} question${rows.length===1?'':'s'} with a response</p><div class="compare-grid">${rows.map(({q,entries})=>`<article class="compare-card"><h3><span class="tag ${q.group==='Core'?'core':q.group==='Additional point'?'additional':'hk'}">${esc(q.id)}</span> ${esc(q.question)}</h3><div class="compare-columns">${entries.map(x=>`<div><span class="peer-score">${esc(x.r.score==null||x.r.score===''?'—':x.r.score==='NA'?'Can’t assess':x.r.score+' / '+q.max)}</span>${hasDifference(q,x.r)?'<span class="changed">Score differs from draft ('+esc(q.draftScore)+')</span>':''}<div class="peer-reviewer">${esc(x.name)}${x.affiliation?' · '+esc(x.affiliation):''}</div>${x.r.issues?.length?`<div class="compare-meta">Flags: ${x.r.issues.map(i=>esc(issueOptions.find(a=>a[0]===i)?.[1]||i)).join(', ')}</div>`:''}${x.r.comment?`<p class="peer-comment">${esc(x.r.comment)}</p>`:''}${x.r.suggestion?`<p class="peer-comment"><strong>Suggestion:</strong> ${esc(x.r.suggestion)}</p>`:''}${x.r.evidence?`<p class="peer-comment"><strong>Evidence:</strong> ${esc(x.r.evidence)}</p>`:''}</div>`).join('')}</div></article>`).join('')}</div>`:'<div class="compare-empty">Imported files contain no completed responses.</div>'}
let toastTimer;function toast(s){$('#toast').textContent=s;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2600)}
$('#questionList').addEventListener('change',e=>{const t=e.target;if(t.dataset.id&&t.dataset.key)update(t.dataset.id,t.dataset.key,t.dataset.key==='issue'?{checked:t.checked,value:t.value}:t.value)});
$('#questionList').addEventListener('input',e=>{const t=e.target;if(t.dataset.id&&['comment','suggestion','evidence'].includes(t.dataset.key)){const y=window.scrollY;const r=getReview(t.dataset.id);r[t.dataset.key]=t.value;r.touched=true;reviews[responseKey(t.dataset.id)]=r;localStorage.setItem(reviewStorageKey(),JSON.stringify(reviews));$('#saveState').textContent='Saved in this browser';summary();const statusline=t.closest('.inputs').querySelector('.statusline');if(statusline)statusline.textContent='Your review is saved.'}});
const siteDataFiles={MPNR:'data/mpnr.json',CDMR:'data/cdmr.json',HHWMP:'data/hhwmp.json',YCTMP:'data/yctmp.json',TPCMP:'data/tpcmp.json',SCLKCMP:'data/sclkc.json',BMP:'data/bmp.json',SWLMP:'data/swlmp.json',SLMP:'data/slmp.json',NLMP:'data/nlmp.json'};
const siteReferenceFiles={MPNR:'data/mpnr-references.json',CDMR:'data/cdmr-references.json',HHWMP:'data/hhwmp-references.json',YCTMP:'data/yctmp-references.json',TPCMP:'data/tpcmp-references.json',SCLKCMP:'data/sclkc-references.json',BMP:'data/bmp-references.json',SWLMP:'data/swlmp-references.json',SLMP:'data/slmp-references.json',NLMP:'data/nlmp-references.json'};
const siteContextFiles={MPNR:'data/mpnr-context.json',CDMR:'data/cdmr-context.json',HHWMP:'data/hhwmp-context.json',YCTMP:'data/yctmp-context.json',TPCMP:'data/tpcmp-context.json',SCLKCMP:'data/sclkcmp-context.json',BMP:'data/bmp-context.json',SWLMP:'data/swlmp-context.json',SLMP:'data/slmp-context.json',NLMP:'data/nlmp-context.json'};
function updateSiteTabLabels(selectedButton){document.querySelectorAll('.site-tab').forEach(tab=>{const selected=tab===selectedButton;tab.classList.toggle('active',selected);tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;tab.replaceChildren();if(selected){const code=document.createElement('span');code.className='site-code';code.textContent=tab.dataset.site;const name=document.createElement('span');name.className='site-name';name.textContent=tab.dataset.name;tab.append(code,name)}else tab.textContent=tab.dataset.site})}
async function selectSite(button){
  activeSite=button.dataset.site;
  questions=[];
  reviews=loadReviews(activeSite);
  $('#questionList').replaceChildren();
  $('#compareContent').replaceChildren();
  summary();
  updateSiteTabLabels(button);
  const content=$('#siteContent'),placeholder=$('#sitePlaceholder'),token=++siteLoadToken;
  const file=siteDataFiles[activeSite];
  if(!file){
    $('#referenceCount').textContent='0';content.classList.add('hidden');placeholder.textContent=`Loading context for ${button.dataset.name}…`;placeholder.classList.remove('hidden');
    try{
      const [refs,context]=await Promise.all([
        fetch(siteReferenceFiles[activeSite]).then(r=>r.ok?r.json():{}).catch(()=>({})),
        siteContextFiles[activeSite]?fetch(siteContextFiles[activeSite]).then(r=>{if(!r.ok)throw Error();return r.json()}):Promise.resolve({})
      ]);
      if(token!==siteLoadToken)return;
      questions=[];reviews=loadReviews(activeSite);referenceCatalog=refs;contextCatalog=context;contextSheet='attributes';view='questions';group='Context';searchText='';status='all';$('#search').value='';$('#statusFilter').value='all';$('#referenceCount').textContent=Object.keys(referenceCatalog).length;
      document.querySelectorAll('.filter').forEach(b=>{const keep=['Context','References'].includes(b.dataset.group);b.classList.toggle('hidden',!keep);b.classList.toggle('active',b.dataset.group==='Context')});
      document.querySelector('.summary-strip').classList.add('hidden');$('#questionList').classList.add('hidden');document.querySelector('footer').classList.add('hidden');placeholder.classList.add('hidden');content.classList.remove('hidden');render();renderComparison();return;
    }catch{
      if(token!==siteLoadToken)return;
      questions=[];referenceCatalog={};contextCatalog={};content.classList.add('hidden');placeholder.textContent=`Could not load context for ${button.dataset.name}.`;placeholder.classList.remove('hidden');return;
    }
  }
  $('#referenceCount').textContent='0';
  content.classList.add('hidden');placeholder.textContent=`Loading ${button.dataset.name} review data…`;placeholder.classList.remove('hidden');
  try{
    const [data,refs,answerOptions,context]=await Promise.all([
      fetch(file).then(r=>{if(!r.ok)throw Error();return r.json()}),
      fetch(siteReferenceFiles[activeSite]).then(r=>r.ok?r.json():{}).catch(()=>({})),
      fetch('data/mett-core-answer-options.json').then(r=>r.ok?r.json():{}).catch(()=>({})),
      siteContextFiles[activeSite]?fetch(siteContextFiles[activeSite]).then(r=>r.ok?r.json():{}).catch(()=>({})):Promise.resolve({})
    ]);
    if(token!==siteLoadToken)return;
    questions=data;referenceCatalog=refs;contextCatalog=context;contextSheet='attributes';mettAnswerOptions=answerOptions;$('#referenceCount').textContent=Object.keys(referenceCatalog).length;reviews=loadReviews(activeSite);view='questions';group='All';searchText='';status='all';document.querySelector('.summary-strip').classList.remove('hidden');document.querySelector('footer').classList.remove('hidden');document.querySelectorAll('.filter').forEach(b=>b.classList.remove('hidden'));
    $('#search').value='';$('#statusFilter').value='all';document.querySelectorAll('.filter').forEach(b=>b.classList.toggle('active',b.dataset.group==='All'));
    placeholder.classList.add('hidden');content.classList.remove('hidden');render();renderComparison();
  }catch{
    if(token!==siteLoadToken)return;
    questions=[];referenceCatalog={};$('#referenceCount').textContent='0';content.classList.add('hidden');placeholder.textContent=`Could not load ${button.dataset.name} review data.`;placeholder.classList.remove('hidden');
  }
}
document.querySelectorAll('.site-tab').forEach(button=>{button.tabIndex=button.getAttribute('aria-selected')==='true'?0:-1;button.addEventListener('click',()=>selectSite(button));button.addEventListener('keydown',event=>{const tabs=[...document.querySelectorAll('.site-tab')],i=tabs.indexOf(button);let next;if(event.key==='ArrowRight')next=(i+1)%tabs.length;else if(event.key==='ArrowLeft')next=(i-1+tabs.length)%tabs.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=tabs.length-1;else return;event.preventDefault();tabs[next].focus();selectSite(tabs[next])})});
document.querySelectorAll('.context-sheet-tab').forEach(b=>b.addEventListener('click',()=>{contextSheet=b.dataset.sheet;renderContext()}));document.querySelectorAll('.view-tab[data-view]').forEach(tab=>tab.addEventListener('click',()=>{view=tab.dataset.view;render()}));document.querySelectorAll('.filter').forEach(b=>b.addEventListener('click',()=>{const next=b.dataset.group,isSpecial=x=>['References','Context'].includes(x);if(isSpecial(group)!==isSpecial(next)){searchText='';$('#search').value=''}view='questions';group=next;document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x===b));render()}));$('#search').addEventListener('input',e=>{searchText=e.target.value.toLowerCase().trim();render()});$('#statusFilter').addEventListener('change',e=>{status=e.target.value;render()});['exportTop','exportBottom'].forEach(id=>$('#'+id).addEventListener('click',exportReview));$('#importBtn').addEventListener('click',()=>$('#importFile').click());$('#compareBtn').addEventListener('click',()=>{$('#comparePanel').classList.toggle('hidden');renderComparison();if(!$('#comparePanel').classList.contains('hidden'))$('#comparePanel').scrollIntoView({behavior:'smooth',block:'start'})});$('#closeCompare').addEventListener('click',()=>$('#comparePanel').classList.add('hidden'));$('#importFile').addEventListener('change',e=>{const file=e.target.files[0];e.target.value='';if(file)importReview(file)});$('#reviewerName').value=localStorage.getItem(STORAGE+'-name')||'';$('#reviewerAffiliation').value=localStorage.getItem(STORAGE+'-affiliation')||'';$('#reviewerName').addEventListener('input',e=>localStorage.setItem(STORAGE+'-name',e.target.value));$('#reviewerAffiliation').addEventListener('input',e=>localStorage.setItem(STORAGE+'-affiliation',e.target.value));
selectSite(document.querySelector('.site-tab.active'));
