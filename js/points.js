const groups=['appointments','proposals','acquisitions'];const groupNames={appointments:'アポイント',proposals:'提案活動',acquisitions:'案件獲得'};
const ranks=['D','C','B','A','S','SS'], rankColors=['#a9a8b4','#69cbb9','#69baff','#bd9cf0','#e6a2cb','#e4c582'];
const thresholds=()=>[0,db.settings.rankC,db.settings.rankB,db.settings.rankA,db.settings.rankS,db.settings.rankSS];
function rankOf(p){let i=0;thresholds().forEach((n,j)=>{if(p>=n)i=j});return ranks[i]}
const colorOf=r=>rankColors[ranks.indexOf(r)]||rankColors[0];
const score=(m,g,until)=>db.events.filter(e=>monthOf(e.date)===m&&(!g||e.group===g)&&(!until||e.date<=until)).reduce((s,e)=>s+e.points,0);
function event(r,g,key,date,points,label){if(db.events.some(e=>e.record===r.id&&e.key===key))return 0;db.events.push({id:uid(),record:r.id,group:g,key,date,points:Number(points),label});return Number(points)}
const statusP=['提案中','面談依頼','面談','結果待ち（面談実施済み）','成約','提案見送り','面談見送り','辞退'];
const statusA=['予定確定','実施済み','相手都合キャンセル','自分都合の無断不履行'];
const statusQ=['営業活動のみ','案件獲得・条件確認中','注力中','注力対象外','対応完了'];
function applyEvents(r,g,previous,date){let s=db.settings,n=0;const add=(k,d,p,l)=>n+=event(r,g,k,d,p,l);if(g==='appointments'){add('book',r.date,s.book,'予定確定');if(r.status==='実施済み'){add('meet',date,s.meet,'実施完了');if(r.kind==='新規')add('newClient',date,s.newClient,'新規アポイント');if(r.kind==='休眠')add('dormant',date,s.dormant,'休眠顧客')}if(r.status==='自分都合の無断不履行')add('noShow',date,s.noShow,'無断不履行')}
if(g==='proposals'){add('offer',r.date,s.offer,'提案');if(['面談依頼','面談','結果待ち（面談実施済み）','面談見送り'].includes(r.status))add('request',date,s.request,'面談依頼');if(['面談','結果待ち（面談実施済み）','面談見送り'].includes(r.status))add('interview',date,s.interview,'面談実施');if(r.status==='成約')add('win',date,s.win,'成約');if(r.status.includes('見送り'))add('reject',date,s.reject,r.status)}
if(g==='acquisitions'){let active=r.method!=='受動';if(active)add('outreach',r.date,s.outreach,'能動営業');if(active&&r.status!=='営業活動のみ')add('acquired',date,s.acquired,'案件獲得');if(['注力中','対応完了'].includes(r.status))add('focus',date,active?s.focusActive:s.focusPassive,'注力案件')}
return n}
function checkStale(){let d=today(),changed=false;for(const r of db.proposals){if(!['提案中','面談依頼','結果待ち（面談実施済み）'].includes(r.status))continue;let base=r.follow||r.statusDate||r.date;if(r.answer&&r.answer>=d)continue;if(r.answer&&r.answer>base)base=r.answer;if(daysBetween(base,d)>=db.settings.staleDays&&!db.events.some(e=>e.record===r.id&&e.key==='stale')){event(r,'proposals','stale',d,db.settings.stale,'フォロー停滞');changed=true}}for(const r of db.acquisitions){if(r.status==='注力中'&&!r.started&&daysBetween(r.statusDate||r.date,d)>=db.settings.neglectDays&&!db.events.some(e=>e.record===r.id&&e.key==='neglect')){event(r,'acquisitions','neglect',d,db.settings.neglect,'注力未着手');changed=true}}if(changed)save()}
function updateUnlock(){let changed=false;for(const m of new Set(db.events.map(e=>monthOf(e.date)))){let i=ranks.indexOf(rankOf(score(m)));for(let j=0;j<=i;j++)if(!db.unlocked.includes(ranks[j])){db.unlocked.push(ranks[j]);changed=true}}if(changed)save()}
function stat(m){const es=db.events.filter(e=>monthOf(e.date)===m),count=(g,k)=>es.filter(e=>e.group===g&&e.key===k).length;const cohort=db.proposals.filter(r=>monthOf(r.date)===m),won=cohort.filter(r=>r.status==='成約'),wins=db.proposals.filter(r=>es.some(e=>e.record===r.id&&e.key==='win'));const sum=(arr,k)=>arr.reduce((n,r)=>n+Number(r[k]||0),0);let sale=sum(wins,'sale'),cost=sum(wins,'cost'),ps=sum(cohort,'sale'),pc=sum(cohort,'cost');let req=cohort.filter(r=>db.events.some(e=>e.record===r.id&&e.key==='request')).length,inter=cohort.filter(r=>db.events.some(e=>e.record===r.id&&e.key==='interview')).length;return{total:score(m),a:count('appointments','meet'),newA:count('appointments','newClient'),book:count('appointments','book'),p:count('proposals','offer'),req:count('proposals','request'),inter:count('proposals','interview'),wins:count('proposals','win'),outreach:count('acquisitions','outreach'),acq:count('acquisitions','acquired'),focus:count('acquisitions','focus'),profit:sale-cost,margin:sale?(sale-cost)/sale*100:null,proposalMargin:ps?(ps-pc)/ps*100:null,cohort:cohort.length,cohortWins:won.length,cohortReq:req,cohortInter:inter,rate:cohort.length?won.length/cohort.length*100:null,days:new Set(es.filter(e=>e.points>0).map(e=>e.date)).size}}
function businessDays(m,until){let [y,mo]=m.split('-').map(Number),last=new Date(y,mo,0).getDate(),n=0;for(let d=1;d<=last&&(!until||d<=until);d++){let w=new Date(y,mo-1,d).getDay();if(w!==0&&w!==6)n++}return n}

// 提案月の同じ母集団を追跡。直接成約は面談経由の率に混ぜない。
function funnel(month, until=today()){
 const cohort=db.proposals.filter(r=>monthOf(r.date)===month&&r.date<=until);
 const has=(r,k)=>db.events.some(e=>e.record===r.id&&e.group==='proposals'&&e.key===k&&e.date<=until);
 const requested=cohort.filter(r=>has(r,'request'));
 const interviewed=requested.filter(r=>has(r,'interview'));
 const won=interviewed.filter(r=>has(r,'win'));
 const allWon=cohort.filter(r=>has(r,'win'));
 const rate=(n,d)=>d?100*n/d:null;
 return {p:cohort.length,req:requested.length,inter:interviewed.length,wins:won.length,allWins:allWon.length,direct:allWon.length-won.length,requestRate:rate(requested.length,cohort.length),interviewRate:rate(interviewed.length,requested.length),winRate:rate(won.length,interviewed.length),overall:rate(allWon.length,cohort.length)};
}

// 日別と月別を混同せず、実際の活動レコードを一意に集計する。
function missionCounts(period,monthly=false){const matches=d=>typeof d==='string'&&(monthly?monthOf(d)===period:d===period);return [['アポイント予定を確定する','appointments','book',1],['提案を3件実施する','proposals','offer',3],['自分から案件を探す','acquisitions','outreach',1]].map(([name,g,k,target])=>{const ids=new Set(db[g].filter(r=>matches(r.date)&&(g!=='acquisitions'||r.method!=='受動')).map(r=>r.id));for(const e of db.events)if(e.group===g&&e.key===k&&matches(e.date)&&db[g].some(r=>r.id===e.record))ids.add(e.record);return {name,count:ids.size,target}})}
function proposalProfit(r){const sale=Number(r.sale),cost=Number(r.cost);if(r.sale==null||r.sale===''||r.cost==null||r.cost===''||!Number.isFinite(sale)||!Number.isFinite(cost))return ['',''];return [sale-cost,sale>0?Number(((sale-cost)/sale*100).toFixed(2)):'']}
