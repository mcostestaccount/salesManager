const DBKEY='salesActivity.v1';
const defaults={book:1,meet:1,newClient:2,dormant:1,noShow:-2,offer:3,request:2,interview:3,win:10,reject:-1,stale:-2,outreach:1,acquired:2,focusActive:1,focusPassive:1,neglect:-2,warningDays:7,staleDays:14,neglectDays:14,rankC:20,rankB:40,rankA:70,rankS:100,rankSS:130,goal:70,goalA:8,goalP:10,goalW:4,goalQ:2,goalMargin:15,sound:false};
function normalizeSettings(s){const old={rankC:80,rankB:150,rankA:220,rankS:300,rankSS:400};const result={...defaults,...s};if(Object.keys(old).every(k=>s[k]===old[k])){for(const k of Object.keys(old))result[k]=defaults[k];for(const [k,v] of Object.entries({goal:300,goalA:20,goalP:30,goalQ:10}))if(s[k]===v)result[k]=defaults[k]}return result}
const blank=()=>({version:1,appointments:[],proposals:[],acquisitions:[],events:[],settings:{...defaults},unlocked:['D'],seenMonths:[]});
let db;try{const s=localStorage.getItem(DBKEY);db=s?JSON.parse(s):blank();validate(db);db.settings=normalizeSettings(db.settings)}catch(e){db=blank();console.warn(e)}
function validate(x){if(!x||x.version!==1||!['appointments','proposals','acquisitions','events','unlocked','seenMonths'].every(k=>Array.isArray(x[k]))||!x.settings||typeof x.settings!=='object')throw Error('バックアップの形式が正しくありません');if(x.events.some(e=>!e||typeof e.id!=='string'||!Number.isFinite(e.points)||!/^\d{4}-\d\d-\d\d$/.test(e.date)||!['appointments','proposals','acquisitions'].includes(e.group)))throw Error('ポイント履歴の形式が正しくありません');for(const k of ['appointments','proposals','acquisitions'])if(x[k].some(r=>!r||typeof r.id!=='string'||typeof r.date!=='string'))throw Error('活動履歴の形式が正しくありません');return x}
function save(){try{localStorage.setItem(DBKEY,JSON.stringify(db));return true}catch(e){alert('保存できませんでした。ブラウザの保存設定や空き容量を確認してください。');return false}}
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const today=()=>{let d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const monthOf=d=>String(d||'').slice(0,7);
const shiftMonth=(m,n)=>{let [y,mo]=m.split('-').map(Number),d=new Date(y,mo-1+n,1);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`};
const daysBetween=(a,b)=>Math.floor((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000);
function download(name,body,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function backup(){db.lastBackup=today();save();download('営業活動_'+today()+'.json',JSON.stringify(db,null,2),'application/json')}
