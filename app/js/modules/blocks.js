{
const configApi=LibreDisplayRuntime.getModule('config');
const {saveCfg}=configApi;
const bootstrapApi=LibreDisplayRuntime.getModule('bootstrap');
const {serverPath}=bootstrapApi;
const integrationsApi=LibreDisplayRuntime.getModule('integrations');
const {integrationManifest}=integrationsApi;
const performanceApi=LibreDisplayRuntime.getModule('performance');
let customBlockTimers=new Map();
const {fetchRemoteText,escHtml,safeHttpUrl,resilientFetch}=LibreDisplayRuntime.getModule('shared');
const {fmtTime,localDayKey,eventOverlapsDay}=LibreDisplayRuntime.getModule('calendar');
const {wi,wd,C,hourlyForecastRows,weatherNumber}=LibreDisplayRuntime.getModule('weather');
let customBlockRenderSignature='';
let blockConfigEditingId='';
let windmapsFramingObserver=null;
let blockConfigEditingType='';
let layoutCustomBlocksDraft=[];
let layoutCustomBlocksOriginal=[];
const ORDINARY_BLOCK_LAYOUT_PARTS={
  windmaps:[{key:"map",label:"Regional wind map",selector:".windmaps-map-host",parent:"outer",order:10}],
  calendarview:[
    {key:'root',label:'Calendar content',selector:'.custom-cal-agenda,.custom-cal-upnext,.custom-calendar-block,.custom-cal-week',root:true,container:true,movable:false,order:0},
    {key:'primary',label:'Primary calendar area',selector:'.custom-cal-next-primary,.custom-cal-month-label,.custom-cal-week-head',parent:'root',order:0},
    {key:'events',label:'Events / calendar grid',selector:'.custom-cal-agenda,.custom-cal-next-list,.custom-cal-month-grid,.custom-cal-week-grid',parent:'root',container:true,order:10},
    {key:'eventTimes',label:'Event times',selector:'.custom-cal-when,.custom-cal-next-time',parent:'events',movable:false,order:0},
    {key:'eventTitles',label:'Event titles',selector:'.custom-cal-event-title,.custom-cal-next-title,.custom-cal-month-event,.custom-cal-week-event',parent:'events',movable:false,order:10},
    {key:'eventMeta',label:'Calendar labels',selector:'.custom-cal-event-meta',parent:'events',movable:false,order:20},
  ],
  weatherview:[
    {key:'root',label:'Weather content',selector:'.custom-weather-block',root:true,container:true,movable:false,order:0},
    {key:'current',label:'Current conditions',selector:'.custom-weather-current',parent:'root',container:true,order:0},
    {key:'details',label:'Weather details',selector:'.custom-weather-details',parent:'root',container:true,order:10},
    {key:'forecast',label:'Forecast strip',selector:'.custom-weather-strip',parent:'root',container:true,order:20},
    {key:'icon',label:'Weather icon',selector:'.custom-weather-icon',parent:'current',order:0},
    {key:'temperature',label:'Temperature',selector:'.custom-weather-temp',parent:'current',order:10},
    {key:'condition',label:'Condition',selector:'.custom-weather-cond',parent:'current',order:20},
    {key:'feelsLike',label:'Feels like',selector:'.custom-weather-muted',parent:'current',order:30},
    {key:'detailItems',label:'Detail cards',selector:'.custom-weather-detail',parent:'details',movable:false,order:0},
    {key:'forecastItems',label:'Forecast cells',selector:'.custom-weather-cell',parent:'forecast',movable:false,order:0},
    {key:'precip',label:'Precipitation chance',selector:'.custom-weather-cell .p',parent:'forecastItems',movable:false,order:30},
  ],
  countdown:[
    {key:'root',label:'Countdown content',selector:'.custom-countdown',root:true,container:true,movable:false,order:0},
    {key:'value',label:'Countdown value',selector:'.custom-countdown-value',parent:'root',order:0},
    {key:'label',label:'Countdown label',selector:'.custom-countdown-sub',parent:'root',order:10},
  ],
  airquality:[
    {key:'root',label:'Air-quality content',selector:'.custom-aq-wrap',root:true,container:true,movable:false,order:0},
    {key:'value',label:'AQI value',selector:'.custom-aq-value',parent:'root',order:0},
    {key:'summary',label:'AQI summary',selector:'.custom-aq-wrap > div:not(.custom-aq-value)',parent:'root',container:true,order:10},
    {key:'category',label:'AQI category',selector:'.custom-aq-label',parent:'summary',order:0},
    {key:'details',label:'Pollutant details',selector:'.custom-aq-meta',parent:'summary',order:10},
  ],
  suntimes:[
    {key:'root',label:'Sun-times content',selector:'.custom-sun-wrap',root:true,container:true,movable:false,order:0},
    {key:'sunrise',label:'Sunrise',selector:'.custom-sun-item:nth-of-type(1)',parent:'root',container:true,order:0},
    {key:'sunset',label:'Sunset',selector:'.custom-sun-item:nth-of-type(2)',parent:'root',container:true,order:10},
    {key:'daylight',label:'Daylight duration',selector:'.custom-sun-daylight',parent:'root',order:20},
    {key:'icons',label:'Sun icons',selector:'.custom-sun-icon',parent:'sunrise',movable:false,order:0},
    {key:'labels',label:'Sunrise / sunset labels',selector:'.custom-sun-k',parent:'sunrise',movable:false,order:10},
    {key:'times',label:'Sunrise / sunset times',selector:'.custom-sun-v',parent:'sunrise',movable:false,order:20},
  ],
  family:[
    {key:'root',label:'Family content',selector:'.custom-family-wrap',root:true,container:true,movable:false,order:0},
    {key:'members',label:'Household members',selector:'.custom-family-members',parent:'root',container:true,order:0},
    {key:'chores',label:'Chores',selector:'.custom-family-list',parent:'root',container:true,order:10},
    {key:'rewards',label:'Rewards',selector:'.custom-family-rewards',parent:'root',container:true,order:20},
    {key:'memberBadges',label:'Member badges',selector:'.custom-family-member',parent:'members',movable:false,order:0},
    {key:'choreRows',label:'Chore rows',selector:'.custom-family-chore',parent:'chores',movable:false,order:0},
    {key:'choreMeta',label:'Chore details',selector:'.custom-family-chore .integration-task-meta',parent:'choreRows',movable:false,order:10},
    {key:'rewardButtons',label:'Reward buttons',selector:'.custom-family-reward',parent:'rewards',movable:false,order:0},
  ],
  json:[
    {key:'root',label:'Data content',selector:'.custom-block-card',root:true,container:true,movable:false,order:0},
    {key:'value',label:'Primary value',selector:'.custom-data-value,.custom-data-viz',parent:'root',order:0},
    {key:'chart',label:'Chart',selector:'.custom-data-chart',parent:'root',order:10},
    {key:'table',label:'Table',selector:'.custom-data-table',parent:'root',order:20},
    {key:'raw',label:'Raw data',selector:'.custom-data-raw',parent:'root',order:30},
    {key:'gaugeValue',label:'Gauge / progress value',selector:'.custom-data-gauge-value',parent:'value',order:0},
    {key:'gaugeMeta',label:'Gauge / progress detail',selector:'.custom-data-viz .custom-rss-meta',parent:'value',order:10},
  ],
};
function blockLayoutParts(block){return (ORDINARY_BLOCK_LAYOUT_PARTS[String(block?.type||'')]||[]).map(row=>({...row}));}
function blockSupportsInternalLayout(block){return !!block;}
function makeBlockId(){return 'b'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);}
function simpleMarkdown(src){
  let t=escHtml(src||'');
  t=t.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>');
  t=t.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/\*([^*]+)\*/g,'<em>$1</em>');
  const lines=t.split(/\r?\n/);let out=[],inList=false;
  for(const line of lines){
    const m=line.match(/^\s*[-*]\s+(.+)/);
    if(m){if(!inList){out.push('<ul>');inList=true;}out.push('<li>'+m[1]+'</li>');continue;}
    if(inList){out.push('</ul>');inList=false;}
    if(/^###\s+/.test(line))out.push('<h3>'+line.replace(/^###\s+/,'')+'</h3>');
    else if(/^##\s+/.test(line))out.push('<h2>'+line.replace(/^##\s+/,'')+'</h2>');
    else if(/^#\s+/.test(line))out.push('<h1>'+line.replace(/^#\s+/,'')+'</h1>');
    else if(line.trim())out.push('<p>'+line+'</p>');else out.push('<br>');
  }
  if(inList)out.push('</ul>');return out.join('');
}
function defaultBlockRect(type){
  const sizes={calendarview:[.40,.34],weatherview:[.34,.24],text:[.30,.20],countdown:[.30,.18],image:[.28,.26],qr:[.20,.28],shape:[.28,.12],button:[.24,.13],rss:[.32,.30],iframe:[.38,.36],windmaps:[.44,.40],video:[.38,.30],json:[.30,.22],todo:[.28,.28],family:[.34,.34],scheduled:[.30,.18],daily:[.30,.20],airquality:[.28,.20],suntimes:[.28,.20],icon:[.14,.18],integration:[.30,.22]};
  const [w,h]=sizes[type]||[.28,.20],offset=(layoutCustomBlocksDraft.length%8)*.018;
  return {x:Math.min(.92-w,.34+offset),y:Math.min(.90-h,.24+offset),w,h};
}
function defaultBlockConfig(type){
  const now=new Date(Date.now()+7*86400000);const pad=n=>String(n).padStart(2,'0');const target=`${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}T12:00`;
  const specific={
    calendarview:{title:'Calendar',mode:'agenda',source:'all',days:14,maxItems:10,eventsPerDay:2,weekStart:'monday',weekStartHour:6,weekEndHour:22,showTimes:true,card:true},
    weatherview:{title:'Weather',mode:'current',hours:12,days:7,showPrecip:true,card:true},
    text:{title:'',text:'# New Text Block\nEdit this block from the layout editor.',card:true},
    countdown:{title:'Countdown',target,label:'Until event',card:true,showSeconds:true},
    image:{title:'',url:'',fit:'cover',card:false},
    qr:{title:'QR Code',value:'https://example.com',card:true},
    shape:{title:'',shape:'rectangle',color:'#ffffff',opacity:20,radius:18,border:0,card:false},
    button:{title:'',label:'Open Link',url:'https://example.com',newTab:true,card:false},
    rss:{title:'Headlines',url:'',items:5,refreshMin:15,card:true},
    iframe:{title:'',url:'https://example.com',card:false},
    windmaps:{url:'',card:false,_showTitle:false},
    video:{title:'',url:'',autoplay:true,muted:true,controls:true,card:false},
    json:{title:'Data',url:'',path:'',prefix:'',suffix:'',refreshMin:5,raw:false,visualization:'value',min:0,max:100,valueKey:'',labelKey:'',columns:'',maxPoints:30,card:true},
    todo:{title:'Checklist',items:'Milk\nTake out trash\nWater plants',done:[],showCompleted:true,card:true},
    family:{title:'Family Chores',memberId:'',showCompleted:false,showRewards:true,card:true},
    scheduled:{title:'Reminder',message:'Trash night',schedule:'weekdays',days:'1,2,3,4,5',start:'18:00',end:'22:00',hideInactive:true,card:true},
    daily:{title:'Daily',source:'facts',custom:'',card:true},
    airquality:{title:'Air Quality',showDetails:true,refreshMin:15,card:true},
    suntimes:{title:'Sun',showDaylight:true,card:true},
    icon:{title:'',glyph:'★',card:false},
    integration:{title:'Integration',plugin:'',settings:{},refreshMin:5,card:true}
  }[type]||{};
  return Object.assign({_visible:true,_showTitle:true,_locked:false,_layer:10,_opacity:100,_contentScale:100,_hAlign:'auto',_vAlign:'auto',_fontFamily:'',_textColor:'',_cardMode:'auto',_visMode:'always',_visDays:'0,1,2,3,4,5,6',_visStart:'00:00',_visEnd:'00:00'},specific);
}
function customBlockById(id,list=cfg.customBlocks){return (list||[]).find(b=>b.id===id)||null;}
function customKeyId(key){return String(key||'').startsWith('custom:')?String(key).slice(7):'';}
function customBlockKey(id){return 'custom:'+id;}
function customBlockMin(type,block=null){if(type==='integration')return [120,56];return {calendarview:[300,180],weatherview:[230,130],text:[140,70],countdown:[190,90],image:[120,100],qr:[130,130],shape:[60,30],button:[120,55],rss:[220,120],iframe:[220,140],windmaps:[260,170],video:[220,140],json:[190,100],todo:[190,120],family:[230,160],scheduled:[180,90],daily:[180,100],airquality:[290,110],suntimes:[190,110],icon:[70,70]}[type]||[120,70];}
function customBlockRectSanitize(block,r){
  const [minW,minH]=customBlockMin(block?.type,block),vp=layoutViewportSize();let px=pxRectFromNormalized(r||block?.rect||{});
  px.width=Math.max(minW,Math.min(vp.width,px.width));px.height=Math.max(minH,Math.min(vp.height,px.height));px.left=Math.max(0,Math.min(vp.width-px.width,px.left));px.top=Math.max(0,Math.min(vp.height-px.height,px.top));return normalizedRectFromPx(px);
}
function customBlockRectForDisplay(block,r=block?.rect){
  if(validStoredLayoutRect(r))return block?.type==='airquality'?customBlockRectSanitize(block,r):cloneLayoutRect(r);
  if(validLayoutRect(r))return customBlockRectSanitize(block,r);
  return customBlockRectSanitize(block,defaultBlockRect(block?.type));
}
function normalizeCustomBlockDraftRects(blocks){
  for(const block of blocks||[])block.rect=customBlockRectForDisplay(block,block?.rect);
  return blocks;
}
function stopCustomBlockTimer(key){const timerKey=customBlockTimers.get(key);if(!timerKey)return;performanceApi.stopManagedInterval(timerKey);customBlockTimers.delete(key);}
function startCustomBlockInterval(key,task,intervalMs){stopCustomBlockTimer(key);const timerKey='custom-block:'+String(key);performanceApi.startManagedInterval(timerKey,task,intervalMs,{skipWhenHidden:true,resumeOnVisible:true});customBlockTimers.set(key,timerKey);return timerKey;}
function clearCustomBlockTimers(){for(const key of [...customBlockTimers.keys()])stopCustomBlockTimer(key);}
function customBlockRenderConfig(config={}){const source=config&&typeof config==='object'&&!Array.isArray(config)?config:{},copy={};for(const [key,value] of Object.entries(source)){if(['_partStyles','_contentScale','_opacity','_layer','_hAlign','_vAlign','_fontFamily','_textColor','_locked','_cardMode','_visible','_visMode','_visDays','_visStart','_visEnd'].includes(key))continue;if(key==='_internalLayout'){if(value&&typeof value==='object'&&!Array.isArray(value)&&value.blockTitle?.hidden===true)copy._renderBlockTitleHidden=true;continue;}copy[key]=value;}return copy;}
function customBlockSignature(blocks){try{return JSON.stringify((blocks||[]).map(b=>({id:b.id,type:b.type,name:b.name,config:customBlockRenderConfig(b.config)})));}catch{return String(Date.now());}}
function scheduleWindowActive(mode,days,startText,endText,now){
  const parse=t=>{const m=String(t||'').match(/^([01]?[0-9]|2[0-3]):([0-5][0-9])$/);return m?Number(m[1])*60+Number(m[2]):null;};
  const start=parse(startText),end=parse(endText),mins=now.getHours()*60+now.getMinutes();
  let day=now.getDay();
  if(start!=null&&end!=null&&start!==end){
    if(start<end){if(mins<start||mins>=end)return false;}
    else if(mins<end)day=(day+6)%7;
    else if(mins<start)return false;
  }
  if(mode==='everyday')return true;
  if(mode==='weekdays')return day>=1&&day<=5;
  if(mode==='weekends')return day===0||day===6;
  return String(days??'').split(',').some(value=>value.trim()===String(day));
}
function blockScheduleActive(c,now=new Date()){
  if(c?._visible===false)return false;
  const mode=c?._visMode||'always';
  return mode==='always'||scheduleWindowActive(mode,c._visDays,c._visStart,c._visEnd,now);
}
function blockCardEnabled(block){const c=block?.config||{};if(c._cardMode==='card')return true;if(c._cardMode==='transparent')return false;if(block?.type==='integration'&&(c._showTitle===false||c?._internalLayout?.blockTitle?.hidden===true)&&integrationManifest(c.plugin)?.selfStyled===true)return false;return c.card!==false;}
function applyElementInspectorStyle(el,style={}){if(!el)return;const h=['auto','left','center','right'].includes(style.hAlign)?style.hAlign:'auto',v=['auto','top','middle','bottom'].includes(style.vAlign)?style.vAlign:'auto',font=['','Inter','system','Noto Sans','DejaVu Sans','Liberation Sans','Trebuchet MS','DejaVu Serif','Georgia','monospace'].includes(style.fontFamily)?style.fontFamily:'',color=/^#[0-9a-f]{6}$/i.test(style.textColor||'')?style.textColor.toLowerCase():'';el.dataset.ldHAlign=h;el.dataset.ldVAlign=v;el.dataset.ldFont=font?'custom':'theme';el.dataset.ldColor=color?'custom':'theme';if(font)el.style.setProperty('--ld-element-font',fontCssValue(font));else el.style.removeProperty('--ld-element-font');if(color)el.style.setProperty('--ld-element-color',color);else el.style.removeProperty('--ld-element-color');}
function customBlockZIndex(block,blocks=layoutEditorActive?layoutCustomBlocksDraft:cfg.customBlocks){const rows=blocks||[],index=Math.max(0,rows.findIndex(row=>row.id===block.id)),layer=Math.max(1,Math.min(99,Math.round(Number(block.config?._layer)||10)));return layer*(rows.length+1)+index;}
function applyCustomBlockUniversalState(el,block,blocks=layoutEditorActive?layoutCustomBlocksDraft:cfg.customBlocks){if(!el||!block)return;const c=block.config||{},active=blockScheduleActive(c),editing=layoutEditorActive,contentScale=Math.min(200,Math.max(50,Number(c._contentScale)||100))/100;el.style.setProperty('--ld-block-scale',contentScale.toFixed(3));el.style.setProperty('--ld-block-scale-inverse',(1/contentScale).toFixed(4));el.style.zIndex=String(customBlockZIndex(block,blocks));el.style.opacity=String(Math.max(.2,Math.min(1,(Number(c._opacity)||100)/100))*(editing&&!active?0.32:1));el.style.display=(!editing&&!active)?'none':'';applyElementInspectorStyle(el,{hAlign:c._hAlign,vAlign:c._vAlign,fontFamily:c._fontFamily,textColor:c._textColor});el.classList.toggle('no-card',!blockCardEnabled(block));el.classList.toggle('custom-block-hidden-edit',editing&&!active);el.classList.toggle('custom-block-locked-edit',editing&&c._locked===true);}
function updateCustomBlockUniversalStates(blocks=layoutEditorActive?layoutCustomBlocksDraft:cfg.customBlocks){for(const block of blocks||[]){const el=document.querySelector(`.custom-block[data-block-id="${CSS.escape(block.id)}"]`);applyCustomBlockRect(el,block,false);applyCustomBlockUniversalState(el,block,blocks);}}
function ensureCustomBlocksRendered(blocks=cfg.customBlocks,force=false){const sig=customBlockSignature(blocks);if(!force&&sig===customBlockRenderSignature)return;customBlockRenderSignature=sig;renderCustomBlocks(blocks);}
function applyCustomBlockRect(el,block,force=true){if(!el||!block)return;const r=customBlockRectForDisplay(block,block.rect),px=pxRectFromNormalized(r),key=[px.left,px.top,px.width,px.height].map(n=>n.toFixed(1)).join(':');if(!force&&el.dataset.layoutRectKey===key)return;el.dataset.layoutRectKey=key;el.style.left=px.left.toFixed(1)+'px';el.style.top=px.top.toFixed(1)+'px';el.style.width=px.width.toFixed(1)+'px';el.style.height=px.height.toFixed(1)+'px';}
function fitAirQualityBlockBoundary(el,block){
  if(!el||block?.type!=='airquality')return false;const card=el.querySelector('.custom-block-card'),label=el.querySelector('.custom-aq-label');if(!card||!label)return false;
  if(label.classList.contains('ld-internal-free-part')){const parent=label.offsetParent||label.parentElement,pr=parent?.getBoundingClientRect?.();if(pr?.width>2){label.style.height='auto';label.style.width='max-content';const natural=Math.ceil(label.getBoundingClientRect().width),lr=label.getBoundingClientRect(),available=Math.max(36,Math.floor(pr.right-lr.left-2));label.style.width=`${Math.max(36,Math.min(natural,available))}px`;label.style.height='auto';}}
  const nodes=[...el.querySelectorAll('.custom-block-title,.custom-aq-value,.custom-aq-label,.custom-aq-meta')];let changed=false;
  for(let pass=0;pass<5;pass++){const er=el.getBoundingClientRect();let right=-Infinity,bottom=-Infinity;for(const node of nodes){const r=node.getBoundingClientRect?.();if(!r||r.width<1||r.height<1)continue;right=Math.max(right,r.right);bottom=Math.max(bottom,r.bottom);}if(!Number.isFinite(right)||!Number.isFinite(bottom))break;const extraW=Math.max(0,Math.ceil(right+10-er.right)),extraH=Math.max(0,Math.ceil(bottom+10-er.bottom));if(extraW<1&&extraH<1)break;const vp=layoutViewportSize(),left=er.left,top=er.top,maxW=Math.max(er.width,vp.width-left),maxH=Math.max(er.height,vp.height-top),nextW=Math.min(maxW,er.width+extraW),nextH=Math.min(maxH,er.height+extraH);if(nextW>er.width+.5){el.style.width=`${nextW.toFixed(1)}px`;changed=true;}if(nextH>er.height+.5){el.style.height=`${nextH.toFixed(1)}px`;changed=true;}}
  return changed;
}
function blockTitleVisible(block){const c=block?.config||{};return c._showTitle!==false&&c?._internalLayout?.blockTitle?.hidden!==true;}
function blockCardHtml(block,inner){const c=block.config||{},title=String(c.title??block.name??'').trim();return `<div class="custom-block-card">${title&&blockTitleVisible(block)?`<div class="custom-block-title">${escHtml(title)}</div>`:''}${inner}</div>`;}
function renderCustomBlocks(blocks=cfg.customBlocks){
  const layer=document.getElementById('custom-block-layer');if(!layer)return;
  const existing=new Map(Array.from(layer.children).filter(el=>el.dataset.blockType==='windmaps').map(el=>[el.dataset.blockId,el])),keep=new Map();
  for(const block of blocks||[]){const el=existing.get(block.id);if(block.type==='windmaps'&&el?.dataset.renderSignature===customBlockSignature([block])&&el.querySelector('.windmaps-map-frame'))keep.set(block.id,el);}
  const keepTimers=new Set(Array.from(keep.keys(),id=>'windmaps-'+id));
  for(const key of [...customBlockTimers.keys()])if(!keepTimers.has(key))stopCustomBlockTimer(key);
  for(const el of Array.from(layer.children))if(keep.get(el.dataset.blockId)!==el)el.remove();
  for(const block of blocks||[]){
    let el=keep.get(block.id);
    if(!el){el=document.createElement('div');el.className='custom-block';el.dataset.blockId=block.id;el.dataset.blockType=block.type;el.dataset.renderSignature=customBlockSignature([block]);layer.appendChild(el);}
    applyCustomBlockRect(el,block);applyCustomBlockUniversalState(el,block,blocks);
    if(!keep.has(block.id))renderCustomBlockContent(el,block);
    try{if(blockSupportsInternalLayout(block))LibreDisplayRuntime.getModule('layout').attachIntegrationLayout(el,block,block.type==='integration'?integrationManifest(block.config?.plugin):null);}catch{}
  }
  customBlockRenderSignature=customBlockSignature(blocks);
  startCustomBlockInterval('__visibility__',()=>updateCustomBlockUniversalStates(),30000);
}
function calendarBlockFeedOptions(){return [['all','All enabled calendars'],...(cfg.calendars||[]).map((c,i)=>['cal:'+i,(c.label||('Calendar '+(i+1)))+(c.enabled===false?' (disabled)':'')])];}
function customCalendarEvents(c){
  let events=Array.isArray(window.__lastCalendarEvents)?window.__lastCalendarEvents:[];
  if(String(c.source||'all').startsWith('cal:')){const idx=Number(String(c.source).slice(4));events=events.filter(e=>e.calIdx===idx);}
  return events.slice().sort((a,b)=>a.start-b.start||String(a.title||'').localeCompare(String(b.title||'')));
}
function customCalendarColor(ev){const feed=cfg.calendars?.[ev.calIdx]||{};return feed.color||integrationsApi.DEFAULT_CAL_COLORS[(ev.calIdx||0)%integrationsApi.DEFAULT_CAL_COLORS.length];}
function customCalendarTime(ev,showTimes=true){if(!showTimes)return '';if(ev.allDay)return 'All day';const a=fmtTime(ev.start).replace(':00','');if(ev.end instanceof Date&&ev.end>ev.start&&localDayKey(ev.end)===localDayKey(ev.start))return `${a}–${fmtTime(ev.end).replace(':00','')}`;return a;}
function renderCalendarViewBlock(el,block){
  const c=block.config||{},events=customCalendarEvents(c),mode=c.mode||'agenda',now=new Date(),today=new Date();today.setHours(0,0,0,0);
  const title=c.title??block.name??'Calendar';
  if(!cfg.calendars?.some(x=>x.enabled!==false&&(x.url||x.configured))){el.innerHTML=blockCardHtml(block,'<div class="custom-block-error">No enabled calendar feeds are configured.</div>');return;}
  if(mode==='agenda'){
    const days=Math.max(1,Math.min(60,Number(c.days)||14)),end=new Date(today);end.setDate(end.getDate()+days);
    const rows=events.filter(e=>e.start<end&&(e.end||e.start)>now).slice(0,Math.max(1,Math.min(30,Number(c.maxItems)||10)));
    const inner=rows.length?`<div class="custom-cal-agenda">${rows.map(ev=>{const d=ev.start.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});const tm=customCalendarTime(ev,c.showTimes!==false);return `<div class="custom-cal-row"><div class="custom-cal-when">${escHtml(d)}${tm?'<br>'+escHtml(tm):''}</div><div><div class="custom-cal-event-title"><span class="custom-cal-dot" style="background:${customCalendarColor(ev)}"></span>${escHtml(ev.title||'Untitled')}</div><div class="custom-cal-event-meta">${escHtml(cfg.calendars?.[ev.calIdx]?.label||'Calendar')}</div></div></div>`;}).join('')}</div>`:'<div class="custom-block-error">No upcoming events in this range.</div>';
    el.innerHTML=blockCardHtml(block,inner);return;
  }
  if(mode==='upnext'){
    const upcoming=events.filter(e=>(e.end||new Date(e.start.getTime()+1))>now).slice(0,Math.max(2,Math.min(12,Number(c.maxItems)||6)));
    if(!upcoming.length){el.innerHTML=blockCardHtml(block,'<div class="custom-block-error">No upcoming events.</div>');return;}
    const first=upcoming[0],when=first.start.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})+(c.showTimes!==false?' · '+customCalendarTime(first,true):'');
    const more=upcoming.slice(1).map(ev=>`<div class="custom-cal-row"><div class="custom-cal-when">${escHtml(ev.start.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}))}${c.showTimes!==false?'<br>'+escHtml(customCalendarTime(ev,true)):''}</div><div class="custom-cal-event-title"><span class="custom-cal-dot" style="background:${customCalendarColor(ev)}"></span>${escHtml(ev.title||'Untitled')}</div></div>`).join('');
    el.innerHTML=blockCardHtml(block,`<div class="custom-cal-upnext"><div class="custom-cal-next-primary"><div class="custom-cal-next-time">${escHtml(when)}</div><div class="custom-cal-next-title">${escHtml(first.title||'Untitled')}</div></div><div class="custom-cal-next-list">${more}</div></div>`);return;
  }
  if(mode==='month'){
    const base=new Date(today.getFullYear(),today.getMonth(),1),month=base.getMonth(),weekStart=c.weekStart==='sunday'?0:1;let start=new Date(base);while(start.getDay()!==weekStart)start.setDate(start.getDate()-1);
    const dows=[];for(let i=0;i<7;i++){const d=new Date(start);d.setDate(start.getDate()+i);dows.push(d.toLocaleDateString(undefined,{weekday:'short'}));}
    const cells=[];for(let i=0;i<42;i++){const d=new Date(start);d.setDate(start.getDate()+i);const de=new Date(d);de.setDate(d.getDate()+1);const evs=events.filter(e=>eventOverlapsDay(e,d,de)).slice(0,Math.max(1,Math.min(4,Number(c.eventsPerDay)||2)));cells.push(`<div class="custom-cal-month-day${d.getMonth()!==month?' outside':''}${localDayKey(d)===localDayKey(today)?' today':''}"><div class="custom-cal-month-num">${d.getDate()}</div>${evs.map(ev=>`<div class="custom-cal-month-event"><span class="custom-cal-dot" style="background:${customCalendarColor(ev)}"></span>${escHtml(ev.title||'')}</div>`).join('')}</div>`);}
    const label=base.toLocaleDateString(undefined,{month:'long',year:'numeric'});el.innerHTML=blockCardHtml(block,`<div class="custom-calendar-block"><div class="custom-cal-month-label">${escHtml(label)}</div><div class="custom-cal-month-grid">${dows.map(x=>`<div class="custom-cal-month-dow">${escHtml(x)}</div>`).join('')}${cells.join('')}</div></div>`);return;
  }
  if(mode==='week'){
    let start=new Date(today);const ws=c.weekStart==='sunday'?0:(c.weekStart==='today'?today.getDay():1);if(c.weekStart!=='today')while(start.getDay()!==ws)start.setDate(start.getDate()-1);
    const sh=Math.max(0,Math.min(22,Number(c.weekStartHour)||6)),eh=Math.max(sh+2,Math.min(24,Number(c.weekEndHour)||22)),span=eh-sh;
    const heads=[],cols=[];for(let i=0;i<7;i++){const d=new Date(start);d.setDate(start.getDate()+i);const de=new Date(d);de.setDate(d.getDate()+1);heads.push(`<div>${escHtml(d.toLocaleDateString(undefined,{weekday:'short',day:'numeric'}))}</div>`);const evs=events.filter(e=>eventOverlapsDay(e,d,de));const cards=evs.map(ev=>{let top=0,height=7;if(!ev.allDay){const ss=ev.start<d?sh:ev.start.getHours()+ev.start.getMinutes()/60;const ee=(ev.end&&ev.end<de?ev.end:de);const eeh=ee.getDate()!==d.getDate()?eh:ee.getHours()+ee.getMinutes()/60;top=Math.max(0,Math.min(100,(ss-sh)/span*100));height=Math.max(4,Math.min(100-top,(Math.max(ss+.5,eeh)-Math.max(sh,ss))/span*100));}return `<div class="custom-cal-week-event" style="top:${top.toFixed(2)}%;height:${height.toFixed(2)}%;border-left-color:${customCalendarColor(ev)}" title="${escHtml(ev.title||'')}">${c.showTimes!==false?escHtml(customCalendarTime(ev,true))+' ':''}${escHtml(ev.title||'')}</div>`;}).join('');cols.push(`<div class="custom-cal-week-day">${cards}</div>`);}el.innerHTML=blockCardHtml(block,`<div class="custom-cal-week"><div class="custom-cal-week-head">${heads.join('')}</div><div class="custom-cal-week-grid">${cols.join('')}</div></div>`);return;
  }
  el.innerHTML=blockCardHtml(block,'<div class="custom-block-error">Unknown calendar view.</div>');
}
function renderWeatherViewBlock(el,block){
  const c=block.config||{},d=configApi.wxData;if(!d?.current||!d?.daily||!d?.hourly){el.innerHTML=blockCardHtml(block,'<div class="custom-block-error">Waiting for weather data…</div>');return;}const mode=c.mode||'current',cur=d.current,dl=d.daily,hr=d.hourly;
  if(mode==='current'){const effects=LibreDisplayRuntime.getModule('weatherEffects'),day=effects.weatherIsDay(d);el.innerHTML=blockCardHtml(block,`<div class="custom-weather-block"><div class="custom-weather-current"><div class="custom-weather-icon" data-weather-code="${cur.weather_code}">${LibreDisplayRuntime.getModule('weatherEffects').weatherIconMarkup(cur.weather_code,wi(cur.weather_code,day,cur.time,d.latitude,d.utc_offset_seconds),cfg,day,{time:cur.time,latitude:d.latitude,utcOffsetSeconds:d.utc_offset_seconds,conditionOverride:effects.weatherResolvedCurrentCondition(d),windSpeed:cur.wind_speed_10m})}</div><div><div class="custom-weather-temp">${C(cur.temperature_2m)}°</div><div class="custom-weather-cond">${escHtml(effects.weatherResolvedCurrentLabel(d)||wd(cur.weather_code))}</div><div class="custom-weather-muted">Feels like ${C(cur.apparent_temperature)}°</div></div></div></div>`);return;}
  if(mode==='details'){const detail=LibreDisplayRuntime.getModule('weather').weatherDetailValue;el.innerHTML=blockCardHtml(block,`<div class="custom-weather-block"><div class="custom-weather-details"><div class="custom-weather-detail"><div class="k">Humidity</div><div class="v">${detail('humidity',d)}</div></div><div class="custom-weather-detail"><div class="k">Wind</div><div class="v">${detail('wind',d)}</div></div><div class="custom-weather-detail"><div class="k">Feels like</div><div class="v">${C(cur.apparent_temperature)}°</div></div><div class="custom-weather-detail"><div class="k">Sunset</div><div class="v">${escHtml(fmtTime(dl.sunset?.[0]))}</div></div></div></div>`);return;}
  if(mode==='daily'){const n=Math.min(Math.max(3,Number(c.days)||7),14,dl.time.length),cells=[];for(let i=0;i<n;i++){const dt=new Date(dl.time[i]+'T12:00:00'),pp=dl.precipitation_probability_max?.[i];cells.push(`<div class="custom-weather-cell"><div class="t">${i===0?'Today':dt.toLocaleDateString(undefined,{weekday:'short'})}</div><div class="i" data-weather-code="${dl.weather_code[i]}">${LibreDisplayRuntime.getModule('weatherEffects').weatherIconMarkup(dl.weather_code[i],wi(dl.weather_code[i]),cfg,true,{precipitationProbability:pp??NaN,windSpeed:dl.wind_speed_10m_max?.[i]})}</div><div class="v">${C(dl.temperature_2m_max[i])}° <span style="opacity:.55">${C(dl.temperature_2m_min[i])}°</span></div>${c.showPrecip!==false&&Number.isFinite(pp)?`<div class="p">💧${pp}%</div>`:''}</div>`);}el.innerHTML=blockCardHtml(block,`<div class="custom-weather-block"><div class="custom-weather-strip" style="grid-template-columns:repeat(${n},minmax(58px,1fr))">${cells.join('')}</div></div>`);return;}
  if(mode==='hourly'){const n=Math.min(24,Math.max(3,Number(c.hours)||12)),cells=[];for(const {i,hour,isDay} of hourlyForecastRows(d,dl,hr,{hourlyForecastHours:n})){const pp=hr.precipitation_probability?.[i];cells.push(`<div class="custom-weather-cell"><div class="t">${(hour%12||12)+(hour<12?'am':'pm')}</div><div class="i" data-weather-code="${hr.weather_code[i]}">${LibreDisplayRuntime.getModule('weatherEffects').weatherIconMarkup(hr.weather_code[i],wi(hr.weather_code[i],isDay,hr.time[i],d.latitude,d.utc_offset_seconds),cfg,isDay,{time:hr.time[i],latitude:d.latitude,utcOffsetSeconds:d.utc_offset_seconds,precipitationProbability:pp??NaN,windSpeed:hr.wind_speed_10m?.[i]})}</div><div class="v">${C(hr.temperature_2m[i])}°</div>${c.showPrecip!==false&&Number.isFinite(pp)?`<div class="p">💧${pp}%</div>`:''}</div>`);}el.innerHTML=blockCardHtml(block,`<div class="custom-weather-block"><div class="custom-weather-strip" style="grid-template-columns:repeat(${cells.length},minmax(58px,1fr))">${cells.join('')}</div></div>`);return;}
  el.innerHTML=blockCardHtml(block,'<div class="custom-block-error">Unknown weather view.</div>');
}
function refreshCustomDataBlocks(types=['calendarview','weatherview','suntimes']){const wanted=new Set(types);for(const el of document.querySelectorAll('.custom-block[data-block-type]')){if(!wanted.has(el.dataset.blockType))continue;const b=customBlockById(el.dataset.blockId,layoutEditorActive?layoutCustomBlocksDraft:cfg.customBlocks);if(b)renderCustomBlockContent(el,b);}}
const BUILTIN_DAILY_FACTS=[
  'A day on Venus is longer than a year on Venus.',
  'Octopuses have three hearts.',
  'Light from the Sun takes about eight minutes to reach Earth.',
  'Antarctica is the largest desert on Earth.',
  'A group of flamingos is called a flamboyance.',
  'The Pacific Ocean is larger than all of Earth’s land area combined.',
  'Sharks existed before trees appeared on Earth.',
  'The Moon slowly moves away from Earth by a few centimeters each year.',
  'Water expands when it freezes, which is why ice floats.',
  'The human body contains more bacterial cells than many people expect, especially in the gut.'
];
const BUILTIN_DAILY_PROMPTS=[
  'What is one thing worth finishing today?',
  'What can be made simpler today?',
  'Name one thing you are looking forward to.',
  'What small task would make tomorrow easier?',
  'Take a minute to notice something good around you.',
  'What deserves your attention first today?',
  'Is there something you can prepare now instead of rushing later?'
];
const AIR_QUALITY_LOCAL_KEY='libredisplay_air_quality_v1_'+bootstrapApi.ACTIVE_ENDPOINT;
const AIR_QUALITY_LOCAL_MAX_AGE_MS=6*60*60*1000;
let airQualityCache={key:'',at:0,data:null,promise:null};
function loadLocalAirQuality(key){
  try{
    const saved=JSON.parse(localStorage.getItem(AIR_QUALITY_LOCAL_KEY)||'null');
    if(!saved||saved.key!==key||!saved.data?.current)return null;
    const at=Number(saved.at)||0;if(!at||Date.now()-at>AIR_QUALITY_LOCAL_MAX_AGE_MS)return null;
    return {key,at,data:saved.data,promise:null};
  }catch(_e){return null;}
}
function saveLocalAirQuality(key,data,at=Date.now()){
  try{localStorage.setItem(AIR_QUALITY_LOCAL_KEY,JSON.stringify({key,at,data}));}catch(_e){}
}
function notifyAirQualityUpdated(){
  try{refreshCustomDataBlocks(['airquality']);}catch(_e){}
  try{const weather=LibreDisplayRuntime.getModule('weather');if(configApi.wxData)weather.renderBuiltInWeatherDetails(configApi.wxData,LibreDisplayRuntime.getModule('shared').uiCfg());}catch(_e){}
}
function dailyIndex(list,block){if(!list.length)return 0;const d=new Date(),seed=Number(`${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`)+String(block.id||'').split('').reduce((a,c)=>a+c.charCodeAt(0),0);return Math.abs(seed)%list.length;}
function scheduledBlockActive(c,now=new Date()){
  return scheduleWindowActive(c.schedule||'weekdays',c.days,c.start,c.end,now);
}
function todoLines(c){return String(c.items||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,40);}
function persistTodoState(blockId,index,checked){
  const b=customBlockById(blockId,cfg.customBlocks);if(!b)return;const set=new Set((b.config?.done||[]).map(Number));checked?set.add(index):set.delete(index);b.config.done=[...set].filter(Number.isFinite).sort((a,b)=>a-b);saveCfg();
}
function aqiCategory(v){v=Number(v);if(!Number.isFinite(v))return ['Unknown','rgba(255,255,255,.55)'];if(v<=50)return ['Good','#70d66b'];if(v<=100)return ['Moderate','#f3d35c'];if(v<=150)return ['Unhealthy for sensitive groups','#f1a24d'];if(v<=200)return ['Unhealthy','#ef6a67'];if(v<=300)return ['Very unhealthy','#b879d4'];return ['Hazardous','#9b5c69'];}
async function getAirQualityData(force=false){
  if(!LibreDisplayRuntime.getModule('shared').validCoordinates(cfg.lat,cfg.lon))throw new Error('Location is not configured');
  const key=cfg.lat+','+cfg.lon,now=Date.now();
  if(airQualityCache.key!==key||now-airQualityCache.at>AIR_QUALITY_LOCAL_MAX_AGE_MS&&!airQualityCache.promise)airQualityCache=loadLocalAirQuality(key)||{key,at:0,data:null,promise:null};
  const entry=airQualityCache;
  if(!force&&airQualityCache.key===key&&airQualityCache.data&&now-airQualityCache.at<10*60000)return airQualityCache.data;
  const url=`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${encodeURIComponent(cfg.lat)}&longitude=${encodeURIComponent(cfg.lon)}&current=us_aqi,pm2_5,pm10,ozone,uv_index&timezone=auto`;
  const refresh=()=>{
    if(airQualityCache.promise)return airQualityCache.promise;
    airQualityCache.promise=(async()=>{const data=JSON.parse(await fetchRemoteText(url,15*60));if(!data?.current)throw new Error('Air-quality response is missing current data');if(entry!==airQualityCache||key!==cfg.lat+','+cfg.lon)throw new Error('Air-quality location changed');const at=Date.now();airQualityCache={key,at,data,promise:null};saveLocalAirQuality(key,data,at);notifyAirQualityUpdated();return data;})().catch(e=>{entry.promise=null;throw e;});
    return airQualityCache.promise;
  };
  if(!force&&airQualityCache.key===key&&airQualityCache.data){void refresh().catch(()=>{});return airQualityCache.data;}
  return refresh();
}
async function updateAirQualityBlock(el,block){const c=block.config||{},key=cfg.lat+','+cfg.lon;try{const d=await getAirQualityData();if(key!==cfg.lat+','+cfg.lon)return;const cur=d.current||{},aq=weatherNumber(cur.us_aqi),[label,color]=aqiCategory(aq);const detail=c.showDetails!==false?`<div class="custom-aq-meta">PM2.5 ${Number.isFinite(weatherNumber(cur.pm2_5))?Number(cur.pm2_5).toFixed(1):'--'} µg/m³ · PM10 ${Number.isFinite(weatherNumber(cur.pm10))?Number(cur.pm10).toFixed(1):'--'} µg/m³${Number.isFinite(weatherNumber(cur.uv_index))?' · UV '+Number(cur.uv_index).toFixed(1):''}</div>`:'';el.innerHTML=blockCardHtml(block,`<div class="custom-aq-wrap"><div class="custom-aq-value">${Number.isFinite(aq)?Math.round(aq):'--'}</div><div><div class="custom-aq-label"><span class="custom-aq-dot" style="background:${color}"></span>${escHtml(label)}</div>${detail}</div></div>`);}catch(e){if(key!==cfg.lat+','+cfg.lon)return;el.innerHTML=blockCardHtml(block,`<div class="custom-block-error">Air-quality error: ${escHtml(e?.message||e)}</div>`);}}
function videoEmbedUrl(raw,c={}){
  const url=safeHttpUrl(raw);if(!url)return '';
  try{
    const u=new URL(url),host=u.hostname.toLowerCase().replace(/^www\./,'');let base='';
    if(host==='youtu.be'){const id=u.pathname.split('/').filter(Boolean)[0]||'';if(id)base='https://www.youtube-nocookie.com/embed/'+encodeURIComponent(id);}
    else if(host==='youtube.com'||host==='m.youtube.com'){let id=u.searchParams.get('v')||'';const parts=u.pathname.split('/').filter(Boolean);if(!id&&['embed','shorts','live'].includes(parts[0]))id=parts[1]||'';if(id)base='https://www.youtube-nocookie.com/embed/'+encodeURIComponent(id);}
    else if(host==='vimeo.com'||host==='player.vimeo.com'){const id=u.pathname.split('/').filter(Boolean).find(x=>/^\d+$/.test(x))||'';if(id)base='https://player.vimeo.com/video/'+id;}
    if(!base)return '';
    const e=new URL(base);e.searchParams.set('autoplay',c.autoplay===false?'0':'1');e.searchParams.set('muted',c.muted===false?'0':'1');e.searchParams.set('controls',c.controls===false?'0':'1');
    if(base.includes('youtube'))e.searchParams.set('rel','0');return e.href;
  }catch{return '';}
}
async function loadHousehold(includeAdmin=true){
  try{const res=await resilientFetch(serverPath('/api/household'),{cache:'no-store'});if(!res.ok)throw new Error('HTTP '+res.status);const data=await res.json();configApi.householdCache=data.household||{members:[],chores:[],rewards:[],childLock:{}};if(configApi.householdCache.adminStore)configApi.householdAdminStore=configApi.householdCache.adminStore;return configApi.householdCache;}catch(e){if(includeAdmin){const st=document.getElementById('family-status');if(st)st.textContent='Household data unavailable: '+(e.message||e);}return configApi.householdCache;}
}
function familyClientId(prefix,text){const clean=String(text||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||Math.random().toString(36).slice(2,9);return prefix+'-'+clean;}
async function householdAction(action,payload={},allowPrompt=true){
  let pin='';if(configApi.householdCache?.childLock?.enabled&&allowPrompt){pin=prompt('Household PIN:','')||'';if(!pin)throw new Error('PIN required');}
  const res=await resilientFetch(serverPath('/api/household'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...payload,pin}),cache:'no-store'});const data=await res.json().catch(()=>({}));
  if(res.status===403&&data.pinRequired&&allowPrompt){const retry=prompt('Incorrect PIN. Try again:','')||'';if(!retry)throw new Error(data.error||'PIN required');const res2=await resilientFetch(serverPath('/api/household'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...payload,pin:retry}),cache:'no-store'});const data2=await res2.json().catch(()=>({}));if(!res2.ok||!data2.ok)throw new Error(data2.error||('HTTP '+res2.status));configApi.householdCache=data2.household||configApi.householdCache;return data2;}
  if(!res.ok||!data.ok)throw new Error(data.error||('HTTP '+res.status));configApi.householdCache=data.household||configApi.householdCache;return data;
}
function householdMemberName(id){return configApi.householdCache?.members?.find(m=>m.id===id)?.name||'';}
async function toggleHouseholdChore(blockId,choreId,completed){try{await householdAction('complete',{choreId,completed});const el=document.querySelector(`.custom-block[data-block-id="${CSS.escape(blockId)}"]`),b=customBlockById(blockId,layoutEditorActive?layoutCustomBlocksDraft:cfg.customBlocks);if(el&&b)updateFamilyBlock(el,b);loadHouseholdSettings(false);}catch(e){alert('Could not update chore: '+(e.message||e));}}
async function redeemHouseholdReward(blockId,rewardId,memberId=''){
  if(!memberId){const members=configApi.householdCache?.members||[];if(members.length===1)memberId=members[0].id;else{const answer=prompt('Redeem for which household member?\n'+members.map((m,i)=>`${i+1}. ${m.name}`).join('\n'),'');const n=Number(answer);memberId=Number.isInteger(n)&&n>=1&&n<=members.length?members[n-1].id:(members.find(m=>m.name.toLowerCase()===String(answer||'').trim().toLowerCase())?.id||'');}}
  if(!memberId)return;try{await householdAction('redeem',{rewardId,memberId});const el=document.querySelector(`.custom-block[data-block-id="${CSS.escape(blockId)}"]`),b=customBlockById(blockId,layoutEditorActive?layoutCustomBlocksDraft:cfg.customBlocks);if(el&&b)updateFamilyBlock(el,b);loadHouseholdSettings(false);}catch(e){alert('Could not redeem reward: '+(e.message||e));}
}
async function updateFamilyBlock(el,block){
  const c=block.config||{};await loadHousehold(false);const data=configApi.householdCache||{members:[],chores:[],rewards:[],childLock:{}};const members=(data.members||[]).filter(m=>!c.memberId||m.id===c.memberId);const memberSet=new Set(members.map(m=>m.id));let chores=(data.chores||[]).filter(x=>x.due!==false&&(!c.memberId||x.memberId===c.memberId));if(c.showCompleted!==true)chores=chores.filter(x=>!x.completed);
  const memberHtml=members.length?`<div class="custom-family-members">${members.map(m=>`<span class="custom-family-member">${escHtml(m.emoji||'')} ${escHtml(m.name)} · ${Number(m.points)||0} pts</span>`).join('')}</div>`:'';
  const choreHtml=chores.length?`<div class="custom-family-list">${chores.map(ch=>`<div class="custom-family-chore${ch.completed?' done':''}"><button type="button" data-family-chore="${escHtml(ch.id)}" data-family-done="${ch.completed?'1':'0'}" title="${ch.completed?'Mark incomplete':'Complete chore'}">${ch.completed?'✓':'○'}</button><div><div>${escHtml(ch.title)}</div><div class="integration-task-meta">${escHtml(householdMemberName(ch.memberId)||'Unassigned')} · ${escHtml(ch.recurrence||'daily')}</div></div><div class="custom-family-points">+${Number(ch.points)||0}</div></div>`).join('')}</div>`:'<div class="custom-todo-empty">No chores to show right now.</div>';
  const rewards=(data.rewards||[]).filter(r=>!r.memberId||!c.memberId||r.memberId===c.memberId);const rewardHtml=c.showRewards!==false&&rewards.length?`<div class="custom-family-rewards">${rewards.map(r=>`<button class="custom-family-reward" type="button" data-family-reward="${escHtml(r.id)}" data-family-member="${escHtml(c.memberId||r.memberId||'')}">${escHtml(r.title)} · ${Number(r.cost)||0} pts</button>`).join('')}</div>`:'';
  el.innerHTML=blockCardHtml(block,`<div class="custom-family-wrap">${memberHtml}${choreHtml}${rewardHtml}</div>`);for(const b of el.querySelectorAll('[data-family-chore]'))b.addEventListener('click',()=>toggleHouseholdChore(block.id,b.dataset.familyChore,b.dataset.familyDone!=='1'));for(const b of el.querySelectorAll('[data-family-reward]'))b.addEventListener('click',()=>redeemHouseholdReward(block.id,b.dataset.familyReward,b.dataset.familyMember));
}
function parseFamilyLines(value){return String(value||'').split(/\r?\n/).map(x=>x.trim()).filter(x=>x&&!x.startsWith('#'));}
async function loadHouseholdSettings(showStatus=true){
  const data=await loadHousehold(showStatus);if(!data)return;const admin=data.adminStore||configApi.householdAdminStore;if(admin)configApi.householdAdminStore=admin;const src=admin||data;const members=src.members||[],memberName=id=>members.find(m=>m.id===id)?.name||'';
  const me=document.getElementById('family-members-editor'),ce=document.getElementById('family-chores-editor'),re=document.getElementById('family-rewards-editor'),status=document.getElementById('family-status');if(me)me.value=members.map(m=>`${m.name}|${m.emoji||''}`).join('\n');if(ce)ce.value=(src.chores||[]).map(ch=>`${ch.title}|${memberName(ch.memberId)}|${ch.points??1}|${ch.recurrence||'daily'}|${(ch.days||[]).join(',')}`).join('\n');if(re)re.value=(src.rewards||[]).map(r=>`${r.title}|${r.cost??0}|${memberName(r.memberId)}`).join('\n');if(status&&showStatus)status.textContent=`${members.length} member${members.length===1?'':'s'} · ${(src.chores||[]).length} chore${(src.chores||[]).length===1?'':'s'} · child lock ${data.childLock?.enabled?'enabled':'off'}.`;
}
async function saveHouseholdSettings(){
  const status=document.getElementById('family-status');try{await loadHousehold(false);const old=configApi.householdAdminStore||{members:[],chores:[],rewards:[],completions:{},history:[]};const oldMembers=old.members||[],oldChores=old.chores||[],oldRewards=old.rewards||[];const members=parseFamilyLines(document.getElementById('family-members-editor')?.value).slice(0,32).map(line=>{const [name,emoji='']=line.split('|').map(x=>x.trim());const prev=oldMembers.find(m=>m.name.toLowerCase()===String(name).toLowerCase());return {id:prev?.id||familyClientId('member',name),name,emoji,points:Number(prev?.points)||0};}).filter(m=>m.name);const byName=new Map(members.map(m=>[m.name.toLowerCase(),m.id]));const chores=parseFamilyLines(document.getElementById('family-chores-editor')?.value).slice(0,200).map(line=>{const [title,member='',points='1',recurrence='daily',days='']=line.split('|').map(x=>x.trim());const memberId=byName.get(member.toLowerCase())||'';const prev=oldChores.find(ch=>ch.title.toLowerCase()===String(title).toLowerCase()&&String(ch.memberId||'')===memberId);return {id:prev?.id||familyClientId('chore',title+'-'+memberId),title,memberId,points:Number(points)||0,recurrence:['once','daily','weekdays','weekly','custom'].includes(recurrence.toLowerCase())?recurrence.toLowerCase():'daily',days:days.split(',').map(Number).filter(n=>Number.isInteger(n)&&n>=0&&n<=6),active:true};}).filter(ch=>ch.title);const rewards=parseFamilyLines(document.getElementById('family-rewards-editor')?.value).slice(0,100).map(line=>{const [title,cost='0',member='']=line.split('|').map(x=>x.trim());const memberId=byName.get(member.toLowerCase())||'';const prev=oldRewards.find(r=>r.title.toLowerCase()===String(title).toLowerCase()&&String(r.memberId||'')===memberId);return {id:prev?.id||familyClientId('reward',title+'-'+memberId),title,cost:Number(cost)||0,memberId};}).filter(r=>r.title);const household={version:1,members,chores,rewards,completions:old.completions||{},history:old.history||[]};const res=await resilientFetch(serverPath('/api/household'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'replace',household}),cache:'no-store'});const data=await res.json().catch(()=>({}));if(!res.ok||!data.ok)throw new Error(data.error||('HTTP '+res.status));configApi.householdCache=data.household;configApi.householdAdminStore=data.household?.adminStore||configApi.householdAdminStore;if(status)status.textContent='Household saved locally on this LibreDisplay server.';refreshFamilyBlocks();}catch(e){if(status)status.textContent='Could not save household: '+(e.message||e);}
}
async function setHouseholdPin(){const status=document.getElementById('family-status'),pin=String(document.getElementById('family-pin')?.value||'').trim();try{const res=await resilientFetch(serverPath('/api/household'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'set-pin',pin,enabled:true}),cache:'no-store'});const data=await res.json().catch(()=>({}));if(!res.ok||!data.ok)throw new Error(data.error||('HTTP '+res.status));configApi.householdCache=data.household;configApi.householdAdminStore=data.household?.adminStore||configApi.householdAdminStore;document.getElementById('family-pin').value='';if(status)status.textContent='Child lock enabled. The PIN is stored as a salted hash.';refreshFamilyBlocks();}catch(e){if(status)status.textContent='Could not set PIN: '+(e.message||e);}}
async function clearHouseholdPin(){const status=document.getElementById('family-status');if(!confirm('Disable the child lock and clear its PIN?'))return;try{const res=await resilientFetch(serverPath('/api/household'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'clear-pin'}),cache:'no-store'});const data=await res.json().catch(()=>({}));if(!res.ok||!data.ok)throw new Error(data.error||('HTTP '+res.status));configApi.householdCache=data.household;configApi.householdAdminStore=data.household?.adminStore||configApi.householdAdminStore;if(status)status.textContent='Child lock disabled.';refreshFamilyBlocks();}catch(e){if(status)status.textContent='Could not clear PIN: '+(e.message||e);}}
function refreshFamilyBlocks(){for(const el of document.querySelectorAll('.custom-block[data-block-type="family"]')){const b=customBlockById(el.dataset.blockId,layoutEditorActive?layoutCustomBlocksDraft:cfg.customBlocks);if(b)updateFamilyBlock(el,b);}}
function jsonSeries(value,c={}){const max=Math.max(2,Math.min(100,Number(c.maxPoints)||30)),rows=[];const add=(item,i,labelHint='')=>{let val=item,label=labelHint||String(i+1);if(item&&typeof item==='object'&&!Array.isArray(item)){val=c.valueKey?jsonPathGet(item,c.valueKey):Object.values(item).find(v=>v!==''&&v!==null&&typeof v!=='boolean'&&Number.isFinite(Number(v)));label=c.labelKey?jsonPathGet(item,c.labelKey):(item.label??item.name??item.time??item.date??label);}const n=Number(val);if(Number.isFinite(n))rows.push({value:n,label:String(label??'').slice(0,80)});};if(Array.isArray(value))value.slice(-max).forEach((x,i)=>add(x,i));else if(value&&typeof value==='object')Object.entries(value).slice(-max).forEach(([k,v],i)=>add(v,i,k));else add(value,0);return rows;}
function jsonTableHtml(value,c={}){let rows=Array.isArray(value)?value:(value&&typeof value==='object'?[value]:[{value}]);rows=rows.slice(0,Math.max(2,Math.min(100,Number(c.maxPoints)||30)));let columns=String(c.columns||'').split(',').map(x=>x.trim()).filter(Boolean);if(!columns.length){const first=rows.find(x=>x&&typeof x==='object'&&!Array.isArray(x));columns=first?Object.keys(first).slice(0,6):['value'];}return `<div style="overflow:auto;height:100%"><table class="custom-data-table"><thead><tr>${columns.map(k=>`<th>${escHtml(k)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${columns.map(k=>`<td>${escHtml(row&&typeof row==='object'?(jsonPathGet(row,k)??''):row)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;}
function jsonChartHtml(series,kind,c={}){if(!series.length)return '<div class="custom-todo-empty">No numeric series data.</div>';const vals=series.map(x=>x.value),lo=Math.min(...vals),hi=Math.max(...vals),span=(hi-lo)||1,pad=4,w=100,h=40;const pts=series.map((x,i)=>({x:series.length===1?50:pad+i*(w-pad*2)/(series.length-1),y:h-pad-(x.value-lo)*(h-pad*2)/span}));const grid=c.chartGrid!==false?'<g class="grid"><line x1="4" y1="12" x2="96" y2="12"/><line x1="4" y1="24" x2="96" y2="24"/><line x1="4" y1="36" x2="96" y2="36"/></g>':'';if(kind==='bar'){const bw=Math.max(1,(w-pad*2)/series.length*.65);return `<div class="custom-data-chart"><svg viewBox="0 0 100 40" preserveAspectRatio="none">${grid}${pts.map((p,i)=>{const y=Math.min(36,p.y),height=Math.max(1,36-y);return `<rect class="bar" x="${(pad+i*(w-pad*2)/series.length+bw*.18).toFixed(2)}" y="${y.toFixed(2)}" width="${bw.toFixed(2)}" height="${height.toFixed(2)}"/>`;}).join('')}</svg></div>`;}const path=pts.map((p,i)=>(i?'L':'M')+p.x.toFixed(2)+' '+p.y.toFixed(2)).join(' '),area=`M ${pts[0].x.toFixed(2)} 36 ${pts.map(p=>'L '+p.x.toFixed(2)+' '+p.y.toFixed(2)).join(' ')} L ${pts.at(-1).x.toFixed(2)} 36 Z`;const showArea=c.chartArea===true||kind==='sparkline';const points=c.chartPoints===true?pts.map(p=>`<circle class="point" cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="1.35"/>`).join(''):'';return `<div class="custom-data-chart"><svg viewBox="0 0 100 40" preserveAspectRatio="none">${grid}${showArea?`<path class="area" d="${area}"/>`:''}<path class="series" d="${path}"/>${points}</svg></div>`;}
function jsonVizHtml(value,c={}){const viz=c.raw?'raw':(c.visualization||'value');if(viz==='raw'){const shown=typeof value==='object'?JSON.stringify(value,null,2):String(value);return `<div class="custom-data-raw">${escHtml(shown)}</div>`;}if(viz==='table')return jsonTableHtml(value,c);if(['sparkline','line','bar'].includes(viz))return jsonChartHtml(jsonSeries(value,c),viz,c);const n=Number(value);if(['gauge','progress'].includes(viz)&&Number.isFinite(n)){const min=Number.isFinite(Number(c.min))?Number(c.min):0,max=Number.isFinite(Number(c.max))?Number(c.max):100,pct=Math.max(0,Math.min(100,(n-min)/((max-min)||1)*100)),shown=`${escHtml(c.prefix||'')}${escHtml(String(value))}${escHtml(c.suffix||'')}`;if(viz==='gauge')return `<div class="custom-data-viz"><div class="custom-data-gauge"><div class="custom-data-gauge-ring" style="--gauge-pct:${pct.toFixed(2)}"></div><div><div class="custom-data-gauge-value">${shown}</div><div class="custom-rss-meta">${min} – ${max}</div></div></div></div>`;return `<div class="custom-data-viz"><div class="custom-data-progress"><div class="custom-data-progress-head"><div class="custom-data-gauge-value">${shown}</div><div class="custom-rss-meta">${Math.round(pct)}%</div></div><div class="custom-data-progress-track"><div class="custom-data-progress-fill" style="--progress-pct:${pct.toFixed(2)}%"></div></div></div></div>`;}const shown=typeof value==='object'?JSON.stringify(value):String(value);return `<div class="custom-data-value">${escHtml(c.prefix||'')}${escHtml(shown)}${escHtml(c.suffix||'')}</div>`;}
const WINDMAPS_MODES=[['flow','Flow'],['classic','Classic B&W'],['speed','Speed'],['gust','Gusts'],['arrows','Arrows'],['barbs','Barbs'],['lines','Streamlines'],['spread','Gust spread']];
const WINDMAPS_THEMES=[['graphite','Graphite'],['atlas','Atlas'],['ocean','Deep Ocean'],['paper','Daybreak'],['forest','Evergreen'],['contrast','High contrast'],['midnight','Midnight'],['ember','Ember'],['glacier','Glacier'],['sandstone','Sandstone']];
const WINDMAPS_CHOICES={mode:WINDMAPS_MODES,theme:WINDMAPS_THEMES,units:[['mph','mph'],['kmh','km/h'],['kt','knots']],timezone:[['local','Local time'],['UTC','UTC']],cityDetail:[['auto','Automatic'],['sparse','Major cities'],['detailed','Detailed'],['off','Off']],quality:[['economy','Economy (recommended for Pi)'],['auto','Automatic'],['quality','High quality']]};
function windmapsCoordinates(lat,lon){return lat!==null&&lon!==null&&String(lat).trim()!==''&&String(lon).trim()!==''&&Number.isFinite(Number(lat))&&Number.isFinite(Number(lon))&&Number(lat)>=24&&Number(lat)<=50&&Number(lon)>=-125&&Number(lon)<=-66;}
function windmapsDefaultView(){const lat=configApi.cfg?.lat,lon=configApi.cfg?.lon,local=windmapsCoordinates(lat,lon);return {origin:'',lat:local?Number(lat):39.5,lon:local?Number(lon):-98.35,zoom:local?8:4,mode:'flow',theme:'graphite',units:configApi.cfg?.useFahrenheit===false?'kmh':'mph',timezone:'local',cityDetail:'auto',quality:'economy',motion:true,legend:true,pin:null};}
function windmapsFrameUrl(url){return url.startsWith('/windmaps/display/map?')?'/windmaps/'+encodeURIComponent(bootstrapApi.ACTIVE_ENDPOINT||'main')+url.slice(9):url;}
function windmapsOrigin(value){if(value==='device')return value;const raw=String(value||'').trim();if(!raw||raw.length>2048)throw Error('Enter the LibreWindmaps server address, including http:// and its port.');let url;try{url=new URL(raw);}catch{throw Error('Enter a full server address, such as http://192.168.1.10:8766.');}if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('Use only the HTTP or HTTPS server origin, without credentials or a path.');if(url.origin===location.origin)throw Error('Use the separate LibreWindmaps server address, not the LibreDisplay address.');if(location.protocol==='https:'&&url.protocol==='http:')throw Error('An HTTPS LibreDisplay page requires an HTTPS Windmaps address.');return url.origin;}
function windmapsChoice(key,value){return WINDMAPS_CHOICES[key].some(([v])=>v===value)?value:windmapsDefaultView()[key];}
function windmapsMapUrl(view){const origin=windmapsOrigin(view.origin),zoom=Number(view.zoom);if(String(view.zoom??'').trim()===''||!Number.isFinite(zoom)||zoom<1||zoom>32)throw Error('Zoom must be between 1 and 32.');if(zoom>1&&!windmapsCoordinates(view.lat,view.lon))throw Error('Enter a map center within the contiguous United States (24–50° N, 125–66° W).');const q=new URLSearchParams();for(const key of Object.keys(WINDMAPS_CHOICES))q.set(key,windmapsChoice(key,view[key]));q.set('motion',view.motion===false?'0':'1');q.set('legend',view.legend===false?'0':'1');q.set('zoom',String(zoom));if(zoom>1){q.set('lat',String(Number(view.lat)));q.set('lon',String(Number(view.lon)));}const pin=view.pin;if(pin&&windmapsCoordinates(pin.lat,pin.lon)){q.set('pin','1');q.set('pinLat',String(Number(pin.lat)));q.set('pinLon',String(Number(pin.lon)));q.set('pinLabel',String(pin.label||'Selected location').slice(0,60));q.set('pinIcon',['auto','house','pin','cross','star','circle','diamond','flag','heart','triangle','square','tree'].includes(pin.icon)?pin.icon:'auto');q.set('pinColor',/^#[0-9a-f]{6}$/i.test(pin.color||'')?pin.color:'auto');}return (origin==='device'?'/windmaps':origin)+'/display/map?'+q;}
function parseWindmapsMapUrl(raw){const local=String(raw||'').startsWith('/windmaps/display/map?');let url;try{url=new URL(local?'https://device.invalid'+raw.slice(9):String(raw||'').trim());}catch{throw Error('Paste the regional map URL from LibreWindmaps Display.');}if(url.pathname!=='/display/map'||url.username||url.password||url.hash||String(raw).length>4096)throw Error('Paste a LibreWindmaps /display/map link, not the main app or location dashboard.');const q=url.searchParams,view={...windmapsDefaultView(),origin:local?'device':windmapsOrigin(url.origin),zoom:q.has('zoom')?q.get('zoom'):1};if(Number(view.zoom)>1){view.lat=q.get('lat');view.lon=q.get('lon');}for(const key of Object.keys(WINDMAPS_CHOICES))if(q.has(key))view[key]=windmapsChoice(key,q.get(key));view.motion=q.get('motion')!=='0';view.legend=q.get('legend')!=='0';if(q.get('pin')==='1'&&windmapsCoordinates(q.get('pinLat'),q.get('pinLon')))view.pin={lat:Number(q.get('pinLat')),lon:Number(q.get('pinLon')),label:(q.get('pinLabel')||'Selected location').slice(0,60),icon:q.get('pinIcon'),color:q.get('pinColor')};windmapsMapUrl(view);return view;}
function windmapsLocalPrefix(){return '/windmaps/'+encodeURIComponent(bootstrapApi.ACTIVE_ENDPOINT||'main');}
async function windmapsLocalStatus(action='status'){
  const request=action==='status'?[windmapsLocalPrefix()+'/status',{cache:'no-store'}]:[serverPath('/api/windmaps'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action}),cache:'no-store'}];
  const response=await resilientFetch(...request,{timeoutMs:18000,attempts:1});
  const data=await response.json();
  if(!response.ok||!data.ok)throw Error(data.error||'LibreWindmaps status unavailable (HTTP '+response.status+').');
  return data;
}
function windmapsStatusText(state){
  if(!state.enabled)return 'Hosting is off. Enable LibreWindmaps here or in Settings → System.';
  if(!state.running)return state.error||'Local service is starting. Check hosting status.';
  const data=state.data||{},detail=data.collection_status||'Checking NOAA HRRR';
  if(data.state==='unavailable')return 'Hosting is running. Waiting for wind data. '+detail+'. The first download may take several minutes.';
  const time=data.valid_time?new Date(data.valid_time).toLocaleString():'';
  return 'Hosting is running · '+(data.state==='current'?'Current wind data':data.state==='stale'?'Older wind data':'Recent wind data')+(time?' · '+time:'')+' · '+detail;
}
function renderWindmapsBlock(el,block){
  let url;try{url=windmapsFrameUrl(windmapsMapUrl(parseWindmapsMapUrl(block.config?.url)));}catch(e){el.innerHTML=blockCardHtml(block,'<div class="custom-block-error">'+escHtml(e.message)+'</div>');return;}
  const local=url.startsWith('/windmaps/');
  el.innerHTML=blockCardHtml(block,'<div class="windmaps-map-host"><iframe class="windmaps-map-frame" title="LibreWindmaps regional live wind map" src="'+escHtml(url)+'" sandbox="allow-scripts allow-same-origin" referrerpolicy="no-referrer" tabindex="-1"></iframe><div class="windmaps-connection" role="status" hidden></div></div>');
  const frame=el.querySelector('.windmaps-map-frame'),status=el.querySelector('.windmaps-connection');
  if(!frame||!status)return;
  let inFlight=false,lastNavigate=Date.now(),loaded=false,retryDelay=5000,externalOffline=false,lastExternalCheck=0;
  const message=text=>{if(!el.isConnected)return;status.textContent=text||'';status.hidden=!text;};
  const phase=()=>{try{return frame.contentDocument?.documentElement?.dataset?.windmapsState||'';}catch{return '';}};
  const navigate=()=>{lastNavigate=Date.now();retryDelay=Math.min(30000,retryDelay*2);loaded=false;frame.src=url;};
  const check=()=>{
    if(inFlight||!el.isConnected||el.style.display==='none'||document.hidden)return;
    if(!local){
      if(loaded&&!externalOffline&&Date.now()-lastExternalCheck<30000)return;lastExternalCheck=Date.now();
      if(typeof Image!=='function'){if(loaded)message('');return;}
      inFlight=true;const img=new Image();img.referrerPolicy='no-referrer';let settled=false;
      const done=ok=>{if(settled)return;settled=true;clearTimeout(timer);inFlight=false;if(!el.isConnected)return;if(!ok){externalOffline=true;message('Windmaps connection not confirmed · retrying');}else{if(externalOffline){externalOffline=false;navigate();}message('');}};
      const timer=setTimeout(()=>done(false),8000);img.onload=()=>done(true);img.onerror=()=>done(false);img.src=new URL('/barbs.png',url).href;return;
    }
    const state=phase();
    if(state==='ready'){message('');retryDelay=5000;return;}
    if(state==='loading'||state==='waiting'){message('');return;}
    inFlight=true;
    windmapsLocalStatus().then(info=>{
      if(!el.isConnected)return;
      if(['ready','loading','waiting'].includes(phase())){message('');return;}
      const detail=windmapsStatusText(info);
      message(phase()==='startup-error'?'':info.running?'Loading the regional wind map…':detail);
      if(info.running&&Date.now()-lastNavigate>=retryDelay)navigate();
    }).catch(error=>{if(!['ready','loading','waiting'].includes(phase()))message('LibreWindmaps connection failed. '+error.message+' · retrying');}).finally(()=>{inFlight=false;});
  };
  message('Connecting to LibreWindmaps…');
  frame.addEventListener('load',()=>{loaded=true;if(!local||['ready','loading','waiting','startup-error'].includes(phase()))message('');else check();});
  check();startCustomBlockInterval('windmaps-'+block.id,check,local?5000:60000);
}

function renderCustomBlockContent(el,block){
  const c=block.config||{},type=block.type;
  if(type==='calendarview'){renderCalendarViewBlock(el,block);return;}
  if(type==='weatherview'){renderWeatherViewBlock(el,block);return;}
  if(type==='windmaps'){renderWindmapsBlock(el,block);return;}
  if(type==='text'){el.innerHTML=blockCardHtml(block,`<div class="custom-text-content">${simpleMarkdown(c.text||'')}</div>`);return;}
  if(type==='countdown'){
    el.innerHTML=blockCardHtml(block,'<div class="custom-countdown"><div class="custom-countdown-value">--</div><div class="custom-countdown-sub"></div></div>');
    const update=()=>{const target=new Date(c.target||'');const value=el.querySelector('.custom-countdown-value'),sub=el.querySelector('.custom-countdown-sub');if(!value||!sub)return;if(Number.isNaN(target.getTime())){value.textContent='Set date';sub.textContent='Configure this countdown';return;}let diff=target-Date.now(),past=diff<0;diff=Math.abs(diff);const d=Math.floor(diff/86400000);diff%=86400000;const h=Math.floor(diff/3600000);diff%=3600000;const m=Math.floor(diff/60000);const sec=Math.floor((diff%60000)/1000);value.textContent=(d?d+'d ':'')+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+(c.showSeconds!==false?':'+String(sec).padStart(2,'0'):'');sub.textContent=(c.label||'')+(c.label?' · ':'')+(past?'counting up':'counting down');};update();startCustomBlockInterval(block.id,update,1000);return;
  }
  if(type==='image'){const url=safeHttpUrl(c.url);el.innerHTML=url?`<img class="custom-image" src="${escHtml(url)}" alt="${escHtml(c.title||block.name||'Image')}" style="object-fit:${c.fit==='contain'?'contain':'cover'}">`:blockCardHtml(block,'<div class="custom-block-error">Configure an image URL.</div>');return;}
  if(type==='qr'){const value=String(c.value||'');const src=value?serverPath('/api/qr?text='+encodeURIComponent(value)):'';el.innerHTML=value?blockCardHtml(block,`<div class="custom-qr-wrap"><img src="${escHtml(src)}" alt="QR code"></div>`):blockCardHtml(block,'<div class="custom-block-error">Configure QR text or a URL.</div>');return;}
  if(type==='shape'){const color=/^#[0-9a-f]{6}$/i.test(c.color||'')?c.color:'#ffffff',op=Math.max(0,Math.min(100,Number(c.opacity)||20))/100,border=Math.max(0,Math.min(20,Number(c.border)||0)),radius=c.shape==='oval'?'999px':Math.max(0,Math.min(100,Number(c.radius)||18))+'px';let style=`background:${color};opacity:${op};border-radius:${radius};`;if(c.shape==='line')style=`background:${color};opacity:${op};height:${Math.max(1,border||3)}px;margin-top:calc(50% - 1px);`;else if(border)style+=`border:${border}px solid ${color};background:transparent;opacity:${op};`;el.innerHTML=`<div class="custom-shape-inner" style="${style}"></div>`;return;}
  if(type==='button'){const url=safeHttpUrl(c.url);el.innerHTML=`<div class="custom-link-wrap"><a class="custom-link-button" href="${escHtml(url||'#')}" ${c.newTab!==false?'target="_blank" rel="noopener"':''}>${escHtml(c.label||'Open Link')}</a></div>`;return;}
  if(type==='todo'){
    const items=todoLines(c),done=new Set((c.done||[]).map(Number));const visible=items.map((txt,i)=>({txt,i,done:done.has(i)})).filter(x=>c.showCompleted!==false||!x.done);
    el.innerHTML=blockCardHtml(block,visible.length?`<div class="custom-todo-list">${visible.map(x=>`<label class="custom-todo-item${x.done?' done':''}"><input type="checkbox" data-todo-index="${x.i}"${x.done?' checked':''}><span>${escHtml(x.txt)}</span></label>`).join('')}</div>`:'<div class="custom-todo-empty">No checklist items to show.</div>');
    for(const input of el.querySelectorAll('[data-todo-index]'))input.addEventListener('change',()=>{persistTodoState(block.id,Number(input.dataset.todoIndex),input.checked);input.closest('.custom-todo-item')?.classList.toggle('done',input.checked);if(c.showCompleted===false&&input.checked)setTimeout(()=>renderCustomBlockContent(el,customBlockById(block.id)||block),120);});return;
  }
  if(type==='family'){el.innerHTML=blockCardHtml(block,'<div class="custom-family-wrap"><div class="custom-todo-empty">Loading household…</div></div>');const update=()=>updateFamilyBlock(el,block);update();startCustomBlockInterval(block.id,update,60000);return;}
  if(type==='scheduled'){
    const update=()=>{const active=scheduledBlockActive(c);el.style.visibility=(!active&&c.hideInactive!==false)?'hidden':'visible';if(active)el.innerHTML=blockCardHtml(block,`<div class="custom-scheduled-wrap"><div class="custom-scheduled-message">${simpleMarkdown(c.message||'Scheduled message')}</div></div>`);else if(c.hideInactive===false)el.innerHTML=blockCardHtml(block,'<div class="custom-scheduled-inactive">Scheduled message is currently inactive.</div>');};update();startCustomBlockInterval(block.id,update,30000);return;
  }
  if(type==='daily'){
    const update=()=>{let list;if(c.source==='custom')list=String(c.custom||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);else if(c.source==='prompts')list=BUILTIN_DAILY_PROMPTS;else list=BUILTIN_DAILY_FACTS;if(!list.length)list=['Add one message per line in this block’s settings.'];const txt=list[dailyIndex(list,block)],kicker=c.source==='facts'?'Did you know?':(c.source==='prompts'?'Daily prompt':'Today');el.innerHTML=blockCardHtml(block,`<div class="custom-daily-wrap"><div class="custom-daily-kicker">${escHtml(kicker)}</div><div class="custom-daily-text">${escHtml(txt)}</div></div>`);};update();startCustomBlockInterval(block.id,update,300000);return;
  }
  if(type==='airquality'){el.innerHTML=blockCardHtml(block,'<div class="custom-block-error">Loading air quality…</div>');const update=()=>updateAirQualityBlock(el,block);update();startCustomBlockInterval(block.id,update,Math.max(5,Number(c.refreshMin)||15)*60000);return;}
  if(type==='suntimes'){
    const dl=configApi.wxData?.daily;if(!dl?.sunrise?.[0]||!dl?.sunset?.[0]){el.innerHTML=blockCardHtml(block,'<div class="custom-block-error">Waiting for weather data…</div>');return;}const sr=new Date(dl.sunrise[0]),ss=new Date(dl.sunset[0]),fmt=d=>d.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}),mins=Math.max(0,Math.round((ss-sr)/60000)),dh=Math.floor(mins/60),dm=mins%60;el.innerHTML=blockCardHtml(block,`<div class="custom-sun-wrap"><div class="custom-sun-item"><div class="custom-sun-icon">☀</div><div class="custom-sun-k">Sunrise</div><div class="custom-sun-v">${escHtml(fmt(sr))}</div></div><div class="custom-sun-item"><div class="custom-sun-icon">◐</div><div class="custom-sun-k">Sunset</div><div class="custom-sun-v">${escHtml(fmt(ss))}</div></div>${c.showDaylight!==false?`<div class="custom-sun-daylight">${dh}h ${dm}m daylight</div>`:''}</div>`);return;
  }
  if(type==='icon'){el.innerHTML=`<div class="custom-icon-wrap"><div class="custom-icon-glyph">${escHtml(String(c.glyph||'★').slice(0,8))}</div></div>`;return;}
  if(type==='iframe'){const url=safeHttpUrl(c.url);el.innerHTML=url?`<iframe class="custom-iframe" src="${escHtml(url)}" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" referrerpolicy="no-referrer"></iframe>`:blockCardHtml(block,'<div class="custom-block-error">Configure a web page URL.</div>');return;}
  if(type==='video'){const url=videoEmbedUrl(c.url,c);el.innerHTML=url?`<iframe class="custom-video" src="${escHtml(url)}" title="${escHtml(c.title||block.name||'Video')}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`:blockCardHtml(block,'<div class="custom-block-error">Paste a YouTube or Vimeo URL.</div>');return;}
  if(type==='rss'){el.innerHTML=blockCardHtml(block,'<div class="custom-rss-list"><div class="custom-block-error">Loading feed…</div></div>');const update=()=>updateRssBlock(el,block);update();startCustomBlockInterval(block.id,update,Math.max(1,Number(c.refreshMin)||15)*60000);return;}
  if(type==='json'){el.innerHTML=blockCardHtml(block,'<div class="custom-data-value">Loading…</div>');const update=()=>updateJsonBlock(el,block);update();startCustomBlockInterval(block.id,update,Math.max(1,Number(c.refreshMin)||5)*60000);return;}
  if(type==='integration'){el.innerHTML=blockCardHtml(block,'<div class="custom-data-value">Loading integration…</div>');const update=()=>updateIntegrationBlock(el,block);update();startCustomBlockInterval(block.id,update,Math.max(1,Number(c.refreshMin)||integrationManifest(c.plugin)?.refreshMin||5)*60000);return;}
}
async function fetchSavedBlockText(block){
  const res=await resilientFetch(serverPath('/api/block-source?block='+encodeURIComponent(block.id)),{cache:'no-store'},{timeoutMs:18000,attempts:2});
  LibreDisplayRuntime.getModule('remote').noteCacheResponse('block:'+block.id,res);
  if(!res.ok){let msg=await res.text().catch(()=>res.statusText);try{msg=JSON.parse(msg).error||msg}catch{};throw new Error(msg||('HTTP '+res.status));}
  return await res.text();
}
async function updateRssBlock(el,block){const c=block.config||{},list=el.querySelector('.custom-rss-list');if(!list)return;try{const text=await fetchSavedBlockText(block),doc=new DOMParser().parseFromString(text,'text/xml');let items=[...doc.querySelectorAll('item')];if(!items.length)items=[...doc.querySelectorAll('entry')];items=items.slice(0,Math.max(1,Math.min(12,Number(c.items)||5)));if(!items.length)throw new Error('No feed items found');list.innerHTML=items.map(it=>{const title=it.querySelector('title')?.textContent?.trim()||'Untitled';let link=it.querySelector('link')?.getAttribute('href')||it.querySelector('link')?.textContent?.trim()||'';link=safeHttpUrl(link);const date=it.querySelector('pubDate,published,updated')?.textContent?.trim()||'';let d='';if(date){const parsed=new Date(date);if(!Number.isNaN(parsed.getTime()))d=parsed.toLocaleDateString(undefined,{month:'short',day:'numeric'});}return `<div class="custom-rss-item"><a ${link?`href="${escHtml(link)}" target="_blank" rel="noopener"`:''}>${escHtml(title)}</a>${d?`<div class="custom-rss-meta">${escHtml(d)}</div>`:''}</div>`;}).join('');}catch(e){const unsaved=layoutEditorActive&&!cfg.customBlocks?.some(x=>x.id===block.id);list.innerHTML=`<div class="custom-block-error">${unsaved?'Save & Apply the layout to start this feed.':'RSS error: '+escHtml(e?.message||e)}</div>`;}}
function renderIntegrationGeneric(data){
  if(data==null)return '<div class="custom-block-error">No data returned.</div>';
  if(typeof data==='string'||typeof data==='number'||typeof data==='boolean')return `<div class="custom-data-value">${escHtml(String(data))}</div>`;
  if(data&&typeof data==='object'&&['string','number','boolean'].includes(typeof data.value))return `<div class="custom-data-value">${escHtml(String(data.prefix||''))}${escHtml(String(data.value))}${escHtml(String(data.suffix||''))}</div>${data.detail?`<div class="integration-data-detail custom-rss-meta">${escHtml(String(data.detail))}</div>`:''}`;
  if(Array.isArray(data?.items))return `<div class="custom-rss-list">${data.items.slice(0,20).map(x=>`<div class="custom-rss-item">${escHtml(typeof x==='object'?(x.label??x.name??x.value??JSON.stringify(x)):x)}</div>`).join('')}</div>`;
  return `<div class="custom-data-raw">${escHtml(JSON.stringify(data,null,2))}</div>`;
}
async function runIntegrationTaskAction(el,block,manifest,task){const action=task.completed&&manifest.actions?.includes('reopen')?'reopen':'complete';const payload={id:task.id,href:task.href||'',etag:task.etag||'',listId:task.listId||'',taskListId:task.taskListId||'',projectId:task.projectId||'',workspaceId:task.workspaceId||'',boardId:task.boardId||''};try{const res=await resilientFetch(serverPath('/api/integration-action'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({block:block.id,action,payload}),cache:'no-store'});const data=await res.json().catch(()=>({}));if(!res.ok||!data.ok)throw new Error(data.error||('HTTP '+res.status));await updateIntegrationBlock(el,block);}catch(e){alert(`${manifest.name} task update failed: ${e.message||e}`);}}
function renderIntegrationTasks(el,block,manifest,data){const tasks=Array.isArray(data?.tasks)?data.tasks:[],canWrite=bootstrapApi.SESSION_ROLE==='owner'||bootstrapApi.SESSION_ROLE==='editor';const body=tasks.length?`<div class="integration-task-list">${tasks.map((t,i)=>{const meta=[t.dueText||t.due,t.listName||t.projectName,t.description].filter(Boolean).join(' · ');return `<div class="integration-task${t.completed?' done':''}"><button type="button" data-task-index="${i}" title="${canWrite?(t.completed?'Reopen':'Complete')+' task':'Read-only display'}" ${canWrite?'':'disabled aria-disabled="true"'}>${t.completed?'✓':'○'}</button><div><div class="integration-task-title">${escHtml(t.title||'Untitled task')}</div>${meta?`<div class="integration-task-meta">${escHtml(meta)}</div>`:''}</div></div>`;}).join('')}</div>`:'<div class="custom-todo-empty">No matching tasks.</div>';el.innerHTML=blockCardHtml(block,`<div class="integration-task-shell">${body}</div>`);if(canWrite)for(const btn of el.querySelectorAll('[data-task-index]'))btn.addEventListener('click',()=>runIntegrationTaskAction(el,block,manifest,tasks[Number(btn.dataset.taskIndex)]));}
function renderIntegrationNowPlaying(el,block,data){const image=safeHttpUrl(data?.image||''),duration=Math.max(0,Number(data?.durationMs)||0),progress=Math.max(0,Number(data?.progressMs)||0),pct=duration?Math.max(0,Math.min(100,(progress/duration)*100)):0,details=`<div class="integration-now-copy"><div class="integration-now-title">${escHtml(data?.title||'Nothing playing')}</div>${data?.artist?`<div class="integration-now-artist">${escHtml(data.artist)}</div>`:''}${data?.album?`<div class="integration-now-album">${escHtml(data.album)}</div>`:''}${duration?`<div class="integration-now-progress"><span style="width:${pct.toFixed(2)}%"></span></div>`:''}<div class="integration-now-state">${escHtml(data?.provider||'Now playing')} · ${escHtml(data?.isPlaying?'Playing':(data?.state||'Paused'))}</div></div>`;el.innerHTML=blockCardHtml(block,`<div class="integration-now-playing${image?'':' no-art'}">${image?`<img class="integration-now-art" src="${escHtml(image)}" alt="">`:''}${details}</div>`);}
function renderIntegrationPhotos(el,block,manifest,data){
  const timerKey='photo:'+block.id,photos=Array.isArray(data?.photos)?data.photos:[];stopCustomBlockTimer(timerKey);
  const commit=body=>{el.innerHTML=blockCardHtml(block,`<div class="integration-photo-shell integration-photo">${body}</div>`);attachIntegrationInternalLayout(el,block,manifest);};
  if(!photos.length){commit('<div class="integration-empty">No photos found.</div>');return;}
  let index=Math.floor(Date.now()/1000/Math.max(5,Number(data.intervalSec)||30))%photos.length;
  const show=()=>{const p=photos[index%photos.length]||{};let src='';if(data.protected)src=serverPath('/api/integration-media?block='+encodeURIComponent(block.id)+'&item='+encodeURIComponent(p.id||''));else src=safeHttpUrl(p.url||'');commit(src?`<img src="${escHtml(src)}" alt="">${p.name?`<div class="integration-photo-caption">${escHtml(p.name)}</div>`:''}`:'<div class="integration-empty">Photo URL unavailable.</div>');index=(index+1)%photos.length;};
  show();if(photos.length>1)startCustomBlockInterval(timerKey,show,Math.max(5,Number(data.intervalSec)||30)*1000);
}
function renderIntegrationStatus(el,block,data){
 const sitewatcher=block.config?.plugin==='sitewatcher',page=sitewatcher&&data?.statusPage&&safeHttpUrl(data.statusPage);
 const link=page?`<a class="integration-status-link" href="${escHtml(page)}" target="_blank" rel="noopener noreferrer">View status page ↗</a>`:'';
 const details=Array.isArray(data?.details)?data.details.filter(x=>x&&x.value!==undefined&&x.value!==null&&String(x.value)!==''):[],title=String(data?.title||'').trim(),value=(data?.value===undefined||data?.value===null)?'—':String(data.value);el.innerHTML=blockCardHtml(block,`<div class="integration-status${sitewatcher?' sitewatcher-status':''}">${title?`<div class="integration-status-title">${escHtml(title)}</div>`:''}<div class="integration-status-value${sitewatcher&&!data?.suffix?' status-message':''}">${escHtml(value)}${escHtml(data?.suffix||'')}</div>${data?.provider?`<div class="integration-status-provider">${escHtml(data.provider)}</div>`:''}${details.length?`<div class="integration-status-details">${details.map(x=>`<div class="integration-status-detail"><b>${escHtml(x.label||'')}</b><span>${escHtml(String(x.value))}</span></div>`).join('')}</div>`:''}${link}</div>`);}
function renderIntegrationMap(el,block,data){const src=safeHttpUrl(data?.embedUrl||''),title=String(data?.title||'').trim(),body=`${title?`<div class="integration-map-title">${escHtml(title)}</div>`:''}${src?`<iframe class="integration-map" loading="lazy" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin" src="${escHtml(src)}"></iframe>`:'<div class="integration-empty">Map unavailable.</div>'}`;el.innerHTML=blockCardHtml(block,`<div class="integration-map-shell">${body}</div>`);}
function renderIntegrationMessages(el,block,data){const rows=Array.isArray(data?.messages)?data.messages:[],title=String(data?.title||'').trim(),body=rows.length?`<div class="integration-messages">${rows.map(m=>`<div class="integration-message"><div class="integration-message-text">${escHtml(m.text||'')}</div><div class="integration-message-meta">${escHtml([m.user,m.ts].filter(Boolean).join(' · '))}</div></div>`).join('')}</div>`:'<div class="integration-empty">No messages.</div>';el.innerHTML=blockCardHtml(block,`<div class="integration-message-shell">${title?`<div class="integration-message-title">${escHtml(title)}</div>`:''}${body}</div>`);}
function attachIntegrationInternalLayout(el,block,manifest){try{LibreDisplayRuntime.getModule('layout').attachIntegrationLayout(el,block,manifest);}catch{}}
async function updateIntegrationBlock(el,block){const c=block.config||{},manifest=integrationManifest(c.plugin);if(!manifest){el.innerHTML=blockCardHtml(block,'<div class="custom-block-error">Integration plugin is not installed.</div>');return;}try{const res=await resilientFetch(serverPath('/api/integration-data?block='+encodeURIComponent(block.id)),{cache:'no-store'},{timeoutMs:24000,attempts:2});LibreDisplayRuntime.getModule('remote').noteCacheResponse('integration:'+block.id,res,manifest.name||'integration',{leaseMs:Math.max(120000,Math.min(1800000,(Number(c.refreshMin)||Number(manifest.refreshMin)||5)*120000))});if(!res.ok){let msg=await res.text();try{msg=JSON.parse(msg).error||msg}catch{};throw new Error(msg||('HTTP '+res.status));}const data=await res.json();
 if(manifest.id==='sitewatcher'){
   const cache=res.headers?.get('X-LibreDisplay-Cache');
   if(cache==='stale'||cache==='refreshing'){data.value=cache==='stale'?'Data unavailable':'Refreshing';data.suffix='';data.provider=cache==='stale'?'Last refresh failed':'Awaiting current data';}
 }
 if(manifest.clientScript){if(typeof window.LibreDisplayIntegrationRenderers?.[manifest.id]!=='function')await integrationsApi.ensureIntegrationClientScript?.(manifest);const renderer=window.LibreDisplayIntegrationRenderers?.[manifest.id];if(typeof renderer!=='function')throw new Error('Integration display module failed to load. Reload the display or check the LibreDisplay service log.');el.innerHTML=blockCardHtml(block,'<div class="integration-render-host"></div>');const target=el.querySelector('.integration-render-host');renderer(target,data,block,manifest);attachIntegrationInternalLayout(el,block,manifest);return;}if(manifest.kind==='tasks'&&Array.isArray(data?.tasks)){renderIntegrationTasks(el,block,manifest,data);attachIntegrationInternalLayout(el,block,manifest);return;}if(manifest.kind==='now-playing'&&data?.kind==='now-playing'){renderIntegrationNowPlaying(el,block,data);attachIntegrationInternalLayout(el,block,manifest);return;}if(manifest.kind==='photos'&&data?.kind==='photos'){renderIntegrationPhotos(el,block,manifest,data);return;}if(manifest.kind==='status'&&data?.kind==='status'){renderIntegrationStatus(el,block,data);attachIntegrationInternalLayout(el,block,manifest);return;}if(manifest.kind==='map'&&data?.kind==='map'){renderIntegrationMap(el,block,data);attachIntegrationInternalLayout(el,block,manifest);return;}if(manifest.kind==='messages'&&data?.kind==='messages'){renderIntegrationMessages(el,block,data);attachIntegrationInternalLayout(el,block,manifest);return;}el.innerHTML=blockCardHtml(block,`<div class="integration-data">${renderIntegrationGeneric(data)}</div>`);attachIntegrationInternalLayout(el,block,manifest);}catch(e){const unsaved=layoutEditorActive&&!cfg.customBlocks?.some(x=>x.id===block.id);el.innerHTML=blockCardHtml(block,`<div class="custom-block-error">${unsaved?'Save & Apply the layout to start this integration.':'Integration error: '+escHtml(e?.message||e)}</div>`);}}
function jsonPathGet(obj,path){if(!String(path||'').trim())return obj;return String(path).replace(/\[(\d+)\]/g,'.$1').split('.').filter(Boolean).reduce((v,k)=>v==null?undefined:v[k],obj);}
async function updateJsonBlock(el,block){const c=block.config||{};try{const text=await fetchSavedBlockText(block);let data;try{data=JSON.parse(text);}catch{data=text;}const val=jsonPathGet(data,c.path||'');if(val===undefined)throw new Error('Path not found');el.innerHTML=blockCardHtml(block,jsonVizHtml(val,c));}catch(e){const unsaved=layoutEditorActive&&!cfg.customBlocks?.some(x=>x.id===block.id);el.innerHTML=blockCardHtml(block,`<div class="custom-block-error">${unsaved?'Save & Apply the layout to start this data block.':'Data error: '+escHtml(e?.message||e)}</div>`);}}
function openBlockCatalog(){if(!layoutEditorActive)return;const grid=document.getElementById('block-catalog-grid');grid.innerHTML='';for(const [type,info] of Object.entries(BLOCK_TYPE_INFO)){if(type==='integration')continue;const b=document.createElement('button');b.type='button';b.className='block-catalog-card';b.dataset.search=(type+' '+info.name+' '+info.desc).toLowerCase();b.innerHTML=`<span class="block-catalog-icon">${escHtml(info.icon)}</span><span class="block-catalog-name">${escHtml(info.name)}</span><span class="block-catalog-desc">${escHtml(info.desc)}</span>`;b.addEventListener('click',()=>beginAddBlock(type));grid.appendChild(b);}for(const manifest of integrationsApi.integrationManifests){const b=document.createElement('button');b.type='button';b.className='block-catalog-card';b.dataset.search=('integration '+manifest.id+' '+manifest.name+' '+manifest.description).toLowerCase();b.innerHTML=`<span class="block-catalog-icon">${escHtml(manifest.icon||'◇')}</span><span class="block-catalog-name">${escHtml(manifest.name)}</span><span class="block-catalog-desc">${escHtml(manifest.description||'Server-side integration')}</span>`;b.addEventListener('click',()=>beginAddIntegration(manifest.id));grid.appendChild(b);}const search=document.getElementById('block-catalog-search');if(search)search.value='';document.getElementById('block-catalog').classList.add('show');setTimeout(()=>search?.focus(),30);}
function filterBlockCatalog(value){const q=String(value||'').trim().toLowerCase();for(const card of document.querySelectorAll('#block-catalog-grid .block-catalog-card'))card.style.display=!q||String(card.dataset.search||'').includes(q)?'':'none';}
function closeBlockCatalog(){document.getElementById('block-catalog')?.classList.remove('show');}
function beginAddBlock(type){closeBlockCatalog();blockConfigEditingId='';blockConfigEditingType=type;openBlockConfigEditor(type,defaultBlockConfig(type),BLOCK_TYPE_INFO[type]?.name||'Block');}
function beginAddIntegration(pluginId){const manifest=integrationManifest(pluginId);if(!manifest)return;const c=defaultBlockConfig('integration');c.plugin=manifest.id;c.title=manifest.name;c.refreshMin=manifest.refreshMin||5;c.settings={};for(const field of manifest.settings||[])c.settings[field.key]=field.default??(field.type==='checkbox'?false:'');closeBlockCatalog();blockConfigEditingId='';blockConfigEditingType='integration';openBlockConfigEditor('integration',c,manifest.name);}
function configureSelectedCustomBlock(){const id=customKeyId(layoutSelectedKey),b=customBlockById(id,layoutCustomBlocksDraft);if(!b)return;blockConfigEditingId=id;blockConfigEditingType=b.type;openBlockConfigEditor(b.type,{...b.config},b.name);}
function duplicateSelectedCustomBlock(){pushLayoutHistory();const id=customKeyId(layoutSelectedKey),b=customBlockById(id,layoutCustomBlocksDraft);if(!b)return;const copy=JSON.parse(JSON.stringify(b));copy.id=makeBlockId();copy.name=(b.name||BLOCK_TYPE_INFO[b.type]?.name||'Block')+' Copy';copy.rect={...b.rect,x:Math.min(.96-b.rect.w,b.rect.x+.025),y:Math.min(.96-b.rect.h,b.rect.y+.025)};layoutCustomBlocksDraft.push(copy);renderCustomBlocks(layoutCustomBlocksDraft);renderLayoutEditorBoxes();selectLayoutBlock(customBlockKey(copy.id));}
function deleteSelectedCustomBlock(confirmDelete=true){const id=customKeyId(layoutSelectedKey),b=customBlockById(id,layoutCustomBlocksDraft);if(!b)return false;if(confirmDelete&&!confirm(`Delete “${b.name||BLOCK_TYPE_INFO[b.type]?.name||'block'}”?`))return false;pushLayoutHistory();layoutCustomBlocksDraft=layoutCustomBlocksDraft.filter(x=>x.id!==id);layoutSelectedKey='';renderCustomBlocks(layoutCustomBlocksDraft);renderLayoutEditorBoxes();refreshToolbarCustomActions();return true;}
function openBlockConfigEditor(type,c,name){const info=BLOCK_TYPE_INFO[type]||{name:'Block'};document.getElementById('block-config-title').textContent=(blockConfigEditingId?'Configure ':'Add ')+info.name;document.getElementById('block-config-sub').textContent='Organized like Settings: open only the section you need. Use ? for contextual help. Changes are saved with this display and Profiles.';document.getElementById('block-config-fields').innerHTML=blockConfigFieldsHtml(type,c||{},name||info.name);document.getElementById('block-config-modal').classList.add('show');if(type==='windmaps')initWindmapsEditor(c||{});}
function closeBlockConfig(){windmapsFramingObserver?.disconnect();windmapsFramingObserver=null;document.getElementById('bc-wm-preview')?.replaceChildren();document.getElementById('block-config-modal')?.classList.remove('show');blockConfigEditingId='';blockConfigEditingType='';}
function blockHelpTipHtml(title,help){const text=String(help||'').trim();if(!text)return '';const safeTitle=String(title||'Setting').trim()||'Setting';return ` <button class="help-tip block-editor-help" type="button" aria-label="${escHtml(safeTitle)} help" aria-expanded="false" aria-controls="context-help-popover" data-help-title="${escHtml(safeTitle)}" data-help="${escHtml(text)}">?</button>`;}
function blockFieldLabelHtml(label,id='',help=''){return `<label${id?` for="${escHtml(id)}"`:''}>${escHtml(label)}${blockHelpTipHtml(label,help)}</label>`;}
function bf(label,id,value='',type='text',extra='',full=false,help=''){return `<div class="block-field${full?' full':''}">${blockFieldLabelHtml(label,id,help)}<input id="${id}" type="${type}" value="${escHtml(value)}" ${extra}></div>`;}
function bsel(label,id,value,opts,full=false,help=''){return `<div class="block-field${full?' full':''}">${blockFieldLabelHtml(label,id,help)}<select id="${id}">${opts.map(([v,l])=>`<option value="${escHtml(v)}"${String(v)===String(value)?' selected':''}>${escHtml(l)}</option>`).join('')}</select></div>`;}
function bcheck(label,id,on,help=''){return `<div class="block-field check"><input id="${id}" type="checkbox"${on?' checked':''}>${blockFieldLabelHtml(label,id,help)}</div>`;}
function blockEditorSection(key,title,desc,body,open=false,help=''){if(!String(body||'').trim())return '';return `<details class="block-editor-section block-field full" data-block-editor-section="${escHtml(key)}"${open?' open':''}><summary><span class="block-editor-section-copy"><b>${escHtml(title)}</b><small>${escHtml(desc)}</small></span>${blockHelpTipHtml(title,help||desc)}</summary><div class="block-editor-section-body block-config-grid">${body}</div></details>`;}
function integrationSettingValue(settings,key,fallback){if(settings&&Object.prototype.hasOwnProperty.call(settings,key))return settings[key];const normalized=String(key||'').toLowerCase();if(settings&&Object.prototype.hasOwnProperty.call(settings,normalized))return settings[normalized];return fallback;}
function integrationFieldGroup(field){if(field?.section)return 'section';const key=String(field?.key||'').toLowerCase();if(/token|secret|password|apikey|api_key|clientid|client_id|username|account/.test(key))return 'account';if(field?.required||/url|list|project|board|workspace|channel|album|folder|feed|station|symbol|currency|route|stop|location|city|lat|lon|id$/.test(key))return 'source';return 'optional';}
function integrationFieldHtml(field,settings){
  const id='bc-int-'+field.key,value=integrationSettingValue(settings,field.key,field.default??''),help=field.help||'';
  if(field.type==='checkbox')return `<div class="integration-field-wrap">${bcheck(field.label,id,!!value,help)}</div>`;
  if(field.type==='select')return `<div class="integration-field-wrap full">${bsel(field.label,id,value,(field.options||[]).map(x=>[x.value,x.label]),true,help)}</div>`;
  if(field.type==='textarea')return `<div class="block-field full integration-field-wrap">${blockFieldLabelHtml(field.label,id,help)}<textarea id="${id}"${field.placeholder?` placeholder="${escHtml(field.placeholder)}"`:''}>${escHtml(value)}</textarea></div>`;
  const type=['password','url','number','color'].includes(field.type)?field.type:'text',attrs=[];
  if(field.required)attrs.push('required');if(field.placeholder)attrs.push(`placeholder="${escHtml(field.placeholder)}"`);
  if(field.type==='number'){for(const key of ['min','max','step'])if(field[key]!==undefined&&field[key]!==null&&field[key]!=='')attrs.push(`${key}="${escHtml(field[key])}"`);}
  return `<div class="integration-field-wrap${field.type==='color'?' integration-color-field':''}">${bf(field.label,id,value,type,attrs.join(' '),true,help)}</div>`;
}
function integrationLayoutPartsForConfig(manifest){return integrationsApi.integrationLayoutParts?.(manifest)||(Array.isArray(manifest?.layoutParts)?manifest.layoutParts:[]);}
function integrationLayoutRootKeyForConfig(parts){return parts.find(x=>x?.root)?.key||'outer';}
function integrationLayoutPresetValue(c,rootKey){const row=c?._internalLayout?.[rootKey]||{};if(Number(row.columns)===2)return 'two';if(Number(row.columns)===3)return 'three';if(row.direction==='column')return 'vertical';if(row.direction==='row')return 'horizontal';return 'provider';}
function integrationPartToggleHtml(part,c,settings,fieldMap){
  const mapped=part.visibilitySetting?fieldMap.get(part.visibilitySetting):null;
  if(mapped?.type==='checkbox')return integrationFieldHtml({...mapped,label:part.label||mapped.label},settings);
  const id='bc-int-part-'+part.key,shown=c?._internalLayout?.[part.key]?.hidden!==true;
  return `<div class="integration-field-wrap integration-layout-visibility"><div class="block-field check"><input id="${escHtml(id)}" type="checkbox" data-integration-layout-part="${escHtml(part.key)}"${shown?' checked':''}><label for="${escHtml(id)}">${escHtml(part.label||part.key)}</label></div></div>`;
}
function blockLayoutPartsForConfig(type,c={}){if(type==='integration')return integrationLayoutPartsForConfig(integrationManifest(c.plugin));return blockLayoutParts({type,config:c});}
function ordinaryPartToggleHtml(part,c){const id='bc-part-'+part.key,shown=c?._internalLayout?.[part.key]?.hidden!==true;return `<div class="integration-field-wrap integration-layout-visibility"><div class="block-field check"><input id="${escHtml(id)}" type="checkbox" data-block-layout-part="${escHtml(part.key)}"${shown?' checked':''}><label for="${escHtml(id)}">${escHtml(part.label||part.key)}</label></div></div>`;}
function ordinaryLayoutFieldsHtml(type,c){const parts=blockLayoutPartsForConfig(type,c);if(!parts.length)return '';const rootKey=integrationLayoutRootKeyForConfig(parts),major=parts.filter(x=>x&&x.key!==rootKey&&x.parent===rootKey),details=parts.filter(x=>x&&x.key!==rootKey&&x.parent&&x.parent!==rootKey);if(!major.length)return '';return `<div class="block-field full integration-section-visibility">${blockFieldLabelHtml('Sections shown','', 'These switches affect presentation only. Hide or show major parts without deleting the element or its data.')}<div class="block-dialog-sub">Turn whole sections off while keeping this element configured.</div><div class="integration-visibility-grid">${major.map(part=>ordinaryPartToggleHtml(part,c)).join('')}</div>${details.length?`<details class="integration-subsection-visibility"><summary>Subsections shown ${blockHelpTipHtml('Subsections shown','Fine-grained presentation controls for labels, metadata, values, and nested pieces.')}</summary><div class="block-dialog-sub">Optional fine-grained visibility for the pieces inside each section.</div><div class="integration-visibility-grid">${details.map(part=>ordinaryPartToggleHtml(part,c)).join('')}</div></details>`:''}</div>`;}
function readOrdinaryPresentation(type,c){for(const input of document.querySelectorAll('[data-block-layout-part]')){const key=String(input.dataset.blockLayoutPart||'');if(!key)continue;c._internalLayout=c._internalLayout&&typeof c._internalLayout==='object'?c._internalLayout:{};const row=c._internalLayout[key]&&typeof c._internalLayout[key]==='object'?c._internalLayout[key]:{};row.hidden=!input.checked;c._internalLayout[key]=row;}if(c._internalLayout&&!Object.keys(c._internalLayout).length)delete c._internalLayout;return c;}
function integrationSettingsFieldsHtml(c){
  const manifest=integrationManifest(c.plugin);if(!manifest)return `<div class="block-field full"><label>Integration</label><div class="block-dialog-sub">This integration plugin is not installed on the server.</div></div>`;
  const access=integrationsApi.integrationAccessLabel?.(manifest)||'Access model not declared',dataPath=integrationsApi.integrationDataLabel?.(manifest)||'Data path not declared';let h=`<input id="bc-plugin" type="hidden" value="${escHtml(manifest.id)}"><div class="block-field full integration-setup-head"><label>${escHtml(manifest.name)}</label><div class="block-dialog-sub">${escHtml(manifest.description||'Server-side LibreDisplay integration')} · ${escHtml(manifest.category||'Integration')} · ${escHtml(access)} · ${escHtml(dataPath)}</div>${manifest.privacyNote?`<div class="block-dialog-sub integration-privacy-copy">${escHtml(manifest.privacyNote)}</div>`:''}${manifest.freedomAlternative?`<div class="block-dialog-sub integration-alternative"><b>Freedom-first:</b> ${escHtml(manifest.freedomAlternative)}</div>`:''}</div>`;
  const settings=c.settings&&typeof c.settings==='object'?c.settings:{},fields=manifest.settings||[],sectioned=fields.some(field=>field.section),layoutParts=integrationLayoutPartsForConfig(manifest),rootKey=integrationLayoutRootKeyForConfig(layoutParts),fieldMap=new Map(fields.map(field=>[field.key,field])),visibilitySeen=new Set();
  const rootPart=layoutParts.find(x=>x.key===rootKey),majorParts=layoutParts.filter(x=>x&&x.key!==rootKey&&x.parent===rootKey),detailParts=layoutParts.filter(x=>x&&x.key!==rootKey&&x.parent&&x.parent!==rootKey);
  const blockTitlePart={key:'blockTitle',label:'Block title'};
  const collectVisibilitySetting=part=>{if(part?.visibilitySetting&&fieldMap.get(part.visibilitySetting)?.type==='checkbox')visibilitySeen.add(part.visibilitySetting);};
  majorParts.forEach(collectVisibilitySetting);detailParts.forEach(collectVisibilitySetting);
  const regularFields=visibilitySeen.size?fields.filter(field=>!visibilitySeen.has(field.key)):fields;
  const majorToggleRows=majorParts,visibilityFields=majorToggleRows,detailToggleRows=detailParts.filter(part=>part.key!=='blockTitle');
  const detailsGroup=(title,desc,rows,open=false)=>{if(!rows.length)return '';const body=rows.map(f=>integrationFieldHtml(f,settings)).join('');return `<details class="integration-setup-more integration-custom-section block-field full"${open?' open':''}><summary><span>${escHtml(title)}</span><small>${rows.length} control${rows.length===1?'':'s'}</small>${blockHelpTipHtml(title,desc||'Provider-specific controls for this section.')}</summary><div class="integration-setup-grid">${body}</div></details>`;};
  if(visibilityFields.length){
    h+=`<div class="block-field full integration-section-visibility">${blockFieldLabelHtml('Sections shown','', 'These switches affect presentation only. Hide any major integration section without disconnecting its provider or deleting data.')}<div class="block-dialog-sub">Turn whole sections off without changing the provider connection or deleting its data.</div><div class="integration-visibility-grid">${visibilityFields.map(part=>integrationPartToggleHtml(part,c,settings,fieldMap)).join('')}</div>${detailToggleRows.length?`<details class="integration-subsection-visibility"><summary>Subsections shown ${blockHelpTipHtml('Subsections shown','Fine-grained presentation controls for nested labels, metadata, captions, controls, and other pieces. Hide them without changing provider data.')}</summary><div class="block-dialog-sub">Optional fine-grained visibility for labels, metadata, captions, controls, and other nested pieces.</div><div class="integration-visibility-grid">${detailToggleRows.map(part=>integrationPartToggleHtml(part,c,settings,fieldMap)).join('')}</div></details>`:''}</div>`;
  }
  if(rootPart?.container&&majorParts.length){
    h+=`<div class="block-field full integration-layout-quick">${blockFieldLabelHtml('Section arrangement','bc-int-layout-preset','Choose the overall relationship between major sections. Provider default keeps the integration’s native layout; the other choices use LibreDisplay’s shared layout system.')}<div class="block-dialog-sub">Keep the provider layout, stack sections, place them side by side, use a three-column grid, or wrap horizontally. Arrange still provides drag, resize, and exact placement.</div>${bsel('Major section layout','bc-int-layout-preset',integrationLayoutPresetValue(c,rootKey),[['provider','Provider default'],['vertical','Vertical stack'],['two','Side by side · 2 columns'],['three','3-column grid'],['horizontal','Horizontal wrap']],true)}</div>`;
  }
  if(sectioned){
    const sections=[];for(const field of regularFields){const title=String(field.section||'More options');let row=sections.find(x=>x.title===title);if(!row){row={title,desc:field.sectionHelp||'',open:field.sectionOpen===true,fields:[]};sections.push(row);}if(!row.desc&&field.sectionHelp)row.desc=field.sectionHelp;if(field.sectionOpen===true)row.open=true;row.fields.push(field);}h+=`<div class="block-field full integration-customization-note"><label>Customize this integration</label><div class="block-dialog-sub">Provider-specific controls live here. Layout, section visibility, and Arrange behavior stay consistent across integrations.</div></div>`;for(const section of sections)h+=detailsGroup(section.title,section.desc,section.fields,section.open);
  }else{
    const groups={account:[],source:[],optional:[]};for(const field of regularFields)groups[integrationFieldGroup(field)].push(field);const group=(title,desc,rows,details=false)=>{if(!rows.length)return '';const body=rows.map(f=>integrationFieldHtml(f,settings)).join('');return details?`<details class="integration-setup-more block-field full"><summary>${escHtml(title)}</summary><div class="block-dialog-sub">${escHtml(desc)}</div><div class="integration-setup-grid">${body}</div></details>`:`<div class="block-field full integration-setup-group"><label>${escHtml(title)}</label><div class="block-dialog-sub">${escHtml(desc)}</div><div class="integration-setup-grid">${body}</div></div>`;};h+=group('Account connection','Credentials stay on your LibreDisplay server and are never included in display-safe status responses.',groups.account)+group('What to show','Choose the source, list, project, album, route, or other provider-specific content.',groups.source)+group('More options','Optional filters and provider-specific tuning.',groups.optional,true);
  }
  h+=bf('Refresh every minutes','bc-refresh',c.refreshMin??manifest.refreshMin??5,'number','min="1" max="1440"')+bcheck('Show translucent card','bc-card',c.card!==false);return h;
}
function readIntegrationSettings(pluginId){const manifest=integrationManifest(pluginId),out={};if(!manifest)return out;for(const field of manifest.settings||[]){const id='bc-int-'+field.key;out[field.key]=field.type==='checkbox'?bc(id):(field.type==='number'?(Number(bv(id))||0):bv(id));}return out;}
function readIntegrationPresentation(manifest,c){
  if(!manifest||!c)return c;
  const parts=integrationLayoutPartsForConfig(manifest),rootKey=integrationLayoutRootKeyForConfig(parts),fieldMap=new Map((manifest.settings||[]).map(field=>[field.key,field]));
  c._internalLayout=c._internalLayout&&typeof c._internalLayout==='object'&&!Array.isArray(c._internalLayout)?c._internalLayout:{};
  const setShown=(key,shown)=>{let row=c._internalLayout[key];if(!shown){if(!row||typeof row!=='object'||Array.isArray(row))row={};row.hidden=true;c._internalLayout[key]=row;return;}if(row&&typeof row==='object'&&!Array.isArray(row)){delete row.hidden;if(!Object.keys(row).length)delete c._internalLayout[key];}};
  const titleToggle=document.getElementById('bc-u-show-title')||document.getElementById('bc-int-part-blockTitle');if(titleToggle)setShown('blockTitle',titleToggle.checked);
  for(const part of parts){if(!part?.key||part.key===rootKey)continue;const mapped=part.visibilitySetting?fieldMap.get(part.visibilitySetting):null;if(mapped?.type==='checkbox')continue;const input=document.getElementById('bc-int-part-'+part.key);if(input)setShown(part.key,input.checked);}
  const preset=document.getElementById('bc-int-layout-preset')?.value;if(preset&&parts.find(x=>x.key===rootKey)?.container){let row=c._internalLayout[rootKey];if(!row||typeof row!=='object'||Array.isArray(row))row={};delete row.direction;delete row.columns;if(preset==='vertical')row.direction='column';else if(preset==='horizontal')row.direction='row';else if(preset==='two')row.columns=2;else if(preset==='three')row.columns=3;if(Object.keys(row).length)c._internalLayout[rootKey]=row;else delete c._internalLayout[rootKey];}
  return c;
}
function windmapsFieldsHtml(c){let view=windmapsDefaultView();try{if(c.url)view=parseWindmapsMapUrl(c.url);}catch{}const origin=location.origin;return bsel('Map host','bc-wm-host',!c.url||view.origin==='device'?'device':'external',[['device','This LibreDisplay device'],['external','Another Windmaps server']],true)+'<div id="bc-wm-device" class="block-field full">All local maps share the same wind data.<div id="bc-wm-host-status" class="windmaps-editor-status" role="status">Checking local hosting…</div><div class="windmaps-editor-actions"><button type="button" id="bc-wm-enable-btn" class="btn-util">Enable hosting</button><button type="button" id="bc-wm-refresh-btn" class="btn-util">Refresh wind data</button><button type="button" id="bc-wm-check-btn" class="btn-util">Check status</button></div></div><div id="bc-wm-remote" class="block-field full"><div class="block-dialog-sub">In LibreWindmaps, pan and zoom to your region, select Display area, choose the map style, and copy its display URL. On the Windmaps host, add <strong>'+escHtml(origin)+'</strong> under Trusted display access. Use the host’s LAN address, not localhost, when viewing from another device.</div></div>'+bf('Import a LibreWindmaps map link','bc-wm-import',view.origin==='device'?'':c.url||'','url','placeholder="http://192.168.1.10:8766/display/map?…" maxlength="4096"',true)+'<div class="block-field full windmaps-editor-actions"><button type="button" id="bc-wm-import-btn" class="btn-util">Import map link</button><button type="button" id="bc-wm-home-btn" class="btn-util">Use display location</button></div>'+bf('Windmaps server address','bc-wm-origin',view.origin==='device'?'':view.origin,'url','placeholder="http://192.168.1.10:8766" maxlength="2048"',true)+bf('Center latitude','bc-wm-lat',view.lat,'number','min="24" max="50" step="any"')+bf('Center longitude','bc-wm-lon',view.lon,'number','min="-125" max="-66" step="any"')+bf('Map zoom (1 = contiguous USA)','bc-wm-zoom',view.zoom,'number','min="1" max="32" step="any"')+Object.entries(WINDMAPS_CHOICES).map(([key,opts])=>bsel({mode:'Wind visualization',theme:'Map theme',units:'Wind speed units',timezone:'Map time zone',cityDetail:'City labels',quality:'Rendering quality'}[key],'bc-wm-'+key,view[key],opts)).join('')+bcheck('Animate wind (Flow, Classic and Speed)','bc-wm-motion',view.motion)+bcheck('Show map legend','bc-wm-legend',view.legend)+'<div class="block-field full windmaps-editor-actions"><button type="button" class="btn-util" id="bc-wm-preview-btn">Preview &amp; frame map</button><button type="button" class="btn-util" id="bc-wm-zoom-out-btn" aria-label="Zoom out">−</button><button type="button" class="btn-util" id="bc-wm-zoom-in-btn" aria-label="Zoom in">+</button><button type="button" class="btn-util" id="bc-wm-reset-view-btn">Full USA</button><button type="button" class="btn-util" id="bc-wm-open-btn">Open map in new tab</button></div><div class="block-field full"><div id="bc-wm-status" class="windmaps-editor-status" role="status"></div><div id="bc-wm-preview" class="windmaps-editor-preview" hidden></div></div><input type="hidden" id="bc-wm-pin" value="'+escHtml(view.pin?JSON.stringify(view.pin):'')+'">'+bcheck('Keep marker from imported link','bc-wm-keep-pin',!!view.pin);}
function fitWindmapsFramingPreview(preview=document.getElementById('bc-wm-preview')){
  const frame=preview?.querySelector('iframe[data-preview-src]');if(!frame||preview.hidden)return;
  const w=Number(frame.dataset.previewWidth),h=Number(frame.dataset.previewHeight),available=preview.clientWidth;
  if(!(w>0&&h>0&&available>0))return;
  const scale=available/w;frame.style.width=w+'px';frame.style.height=h+'px';frame.style.transform='scale('+scale+')';
}
function windmapsPreviewCameraMessage(data){
  if(data?.type!=='librewindmaps-camera-v1'||!Number.isFinite(data.lat)||!Number.isFinite(data.lon)||!windmapsCoordinates(data.lat,data.lon)||!Number.isFinite(data.zoom)||data.zoom<1||data.zoom>32)return false;
  const preview=document.getElementById('bc-wm-preview');if(!preview||preview.hidden)return false;
  for(const [key,value] of Object.entries({lat:data.lat,lon:data.lon,zoom:data.zoom})){const input=document.getElementById('bc-wm-'+key);if(input)input.value=String(Number(value.toFixed(6)));}
  const status=document.getElementById('bc-wm-status');if(status){status.textContent='Map framing updated. Save the block to keep this view.';status.classList.remove('error');}
  return true;
}
function windmapsPreviewMessage(event){
  const preview=document.getElementById('bc-wm-preview'),frame=preview?.querySelector('iframe');
  if(!frame||preview.hidden||event.source!==frame.contentWindow)return;
  let expected;try{expected=new URL(frame.getAttribute('src')||frame.dataset.previewSrc,location.href).origin;}catch{return;}
  if(event.origin!==expected||event.data?.type!=='librewindmaps-camera-v1'||!Number.isFinite(event.data.lat)||!Number.isFinite(event.data.lon)||!windmapsCoordinates(event.data.lat,event.data.lon)||!Number.isFinite(event.data.zoom)||event.data.zoom<1||event.data.zoom>32)return;
  frame.dataset.cameraReady='1';
  if(document.body.classList.contains('remote-layout-proxy')){
    const doc=LibreDisplayRuntime.getModule('layout')?.remoteLayoutInnerDocument?.();
    const child=doc?.defaultView?.LibreDisplayRuntime?.getModule('blocks');
    if(child?.windmapsPreviewCameraMessage?.(event.data))LibreDisplayRuntime.getModule('layout')?.scheduleRemoteLayoutProxySync?.(0,true);
  }else windmapsPreviewCameraMessage(event.data);
}
window.addEventListener('message',windmapsPreviewMessage);
function windmapsEditorView(){const view={origin:bv('bc-wm-host')==='device'?'device':bv('bc-wm-origin'),lat:bv('bc-wm-lat'),lon:bv('bc-wm-lon'),zoom:bv('bc-wm-zoom'),motion:bc('bc-wm-motion'),legend:bc('bc-wm-legend'),pin:null};for(const key of Object.keys(WINDMAPS_CHOICES))view[key]=bv('bc-wm-'+key);if(bc('bc-wm-keep-pin'))try{view.pin=JSON.parse(bv('bc-wm-pin'));}catch{}return view;}
function initWindmapsEditor(c){
  const get=id=>document.getElementById(id),status=get('bc-wm-status'),preview=get('bc-wm-preview'),host=get('bc-wm-host'),hostStatus=get('bc-wm-host-status');
  const rect=(blockConfigEditingId?customBlockById(blockConfigEditingId,layoutCustomBlocksDraft)?.rect:null)||defaultBlockRect('windmaps'),vp=layoutViewportSize(),existingFrame=blockConfigEditingId&&document.querySelector('.custom-block[data-block-id="'+CSS.escape(blockConfigEditingId)+'"] .windmaps-map-frame');
  const targetW=Math.max(1,Math.round(existingFrame?.clientWidth||vp.width*rect.w)),targetH=Math.max(1,Math.round(existingFrame?.clientHeight||vp.height*rect.h));
  preview.style.aspectRatio=String(targetW/targetH);
  windmapsFramingObserver?.disconnect();
  if(typeof ResizeObserver==='function'){windmapsFramingObserver=new ResizeObserver(()=>fitWindmapsFramingPreview(preview));windmapsFramingObserver.observe(preview);}
  const tell=(message,error=false)=>{status.textContent=message;status.classList.toggle('error',error);};
  const hidePreview=()=>{preview.replaceChildren();preview.hidden=true;};
  const setView=view=>{for(const key of ['origin','lat','lon','zoom',...Object.keys(WINDMAPS_CHOICES)])get('bc-wm-'+key).value=view[key];get('bc-wm-motion').checked=view.motion;get('bc-wm-legend').checked=view.legend;get('bc-wm-pin').value=view.pin?JSON.stringify(view.pin):'';get('bc-wm-keep-pin').checked=!!view.pin;};
  let checking=false;
  const buttons=['enable','refresh','check'].map(key=>get('bc-wm-'+key+'-btn'));
  const checkHost=async(action='status')=>{
    if(checking||host.value!=='device')return null;
    checking=true;buttons.forEach(button=>button.disabled=true);
    hostStatus.textContent=action==='enable'?'Starting local Windmaps…':action==='refresh'?'Requesting NOAA wind data…':'Checking local hosting…';
    try{
      const state=await windmapsLocalStatus(action);
      if(!hostStatus.isConnected)return null;
      hostStatus.textContent=windmapsStatusText(state);hostStatus.classList.toggle('error',!state.running&&state.enabled);
      if(state.running&&action==='enable'&&!preview.hidden){const frame=preview.querySelector('iframe');if(frame){const retry=new URL(frame.dataset.previewSrc||frame.src,location.href);retry.searchParams.set('ldRetry',String(Date.now()));frame.dataset.previewSrc=retry.href;if(!document.documentElement.classList.contains('ld-native-live-child'))frame.src=retry.href;}}
      return state;
    }catch(e){hostStatus.textContent=e.message;hostStatus.classList.add('error');return null;}
    finally{checking=false;buttons.forEach(button=>button.disabled=false);}
  };
  const syncHost=()=>{
    const device=host.value==='device';get('bc-wm-device').style.display=device?'':'none';
    for(const el of [get('bc-wm-remote'),get('bc-wm-import-btn'),get('bc-wm-import').closest('.block-field'),get('bc-wm-origin').closest('.block-field')])el.style.display=device?'none':'';
    hidePreview();tell('');if(device)void checkHost();
  };
  host.addEventListener('change',syncHost);syncHost();
  buttons[0].addEventListener('click',()=>checkHost('enable'));
  buttons[1].addEventListener('click',()=>checkHost('refresh'));
  buttons[2].addEventListener('click',()=>checkHost());
  const importLink=()=>{
    try{const view=parseWindmapsMapUrl(bv('bc-wm-import'));if(view.origin==='device')throw Error('Select This LibreDisplay device to use a local map.');setView(view);hidePreview();const local=['localhost','127.0.0.1','[::1]'].includes(new URL(view.origin).hostname);tell(local?'Map imported. Replace localhost with the Windmaps LAN address if the display is another device.':'Map settings imported. Preview or adjust the region, then save.');}catch(e){tell(e.message,true);}
  };
  get('bc-wm-import-btn').addEventListener('click',importLink);get('bc-wm-import').addEventListener('change',()=>{if(bv('bc-wm-import').trim())importLink();});
  get('bc-wm-home-btn').addEventListener('click',()=>{const {lat,lon}=configApi.cfg||{};if(!windmapsCoordinates(lat,lon)){tell('Set a LibreDisplay location within the contiguous USA first.',true);return;}get('bc-wm-lat').value=lat;get('bc-wm-lon').value=lon;if(Number(bv('bc-wm-zoom'))<=1)get('bc-wm-zoom').value=8;hidePreview();tell('Map centered on your LibreDisplay location.');});
  const show=open=>{
    try{
      const url=windmapsFrameUrl(windmapsMapUrl(windmapsEditorView()));
      if(open){window.open(url,'_blank','noopener,noreferrer');return;}
      hidePreview();const frame=document.createElement('iframe');frame.title='LibreWindmaps map framing preview';frame.setAttribute('sandbox','allow-scripts allow-same-origin');frame.referrerPolicy='no-referrer';
      const editorUrl=new URL(url,location.href);editorUrl.searchParams.set('ldEditor','1');editorUrl.searchParams.set('ldParent',location.origin);frame.dataset.previewSrc=editorUrl.href;frame.dataset.previewWidth=String(targetW);frame.dataset.previewHeight=String(targetH);
      if(!document.documentElement.classList.contains('ld-native-live-child'))frame.src=editorUrl.href;
      preview.appendChild(frame);preview.hidden=false;fitWindmapsFramingPreview(preview);
      if(host.value==='device'){tell('Drag to pan, scroll or pinch to zoom. The preview uses the block’s proportions.');void checkHost();}
      else tell('For an external server, use the numerical camera controls or import a regional link. Interactive framing requires a compatible Windmaps server.');
    }catch(e){tell(e.message,true);}
  };
  get('bc-wm-preview-btn').addEventListener('click',()=>show(false));
  const stepZoom=factor=>{const input=get('bc-wm-zoom');input.value=String(Math.max(1,Math.min(32,Math.round((Number(input.value)||1)*factor*1000)/1000)));show(false);};
  get('bc-wm-zoom-out-btn').addEventListener('click',()=>stepZoom(1/1.2));get('bc-wm-zoom-in-btn').addEventListener('click',()=>stepZoom(1.2));
  get('bc-wm-reset-view-btn').addEventListener('click',()=>{get('bc-wm-zoom').value='1';show(false);});get('bc-wm-open-btn').addEventListener('click',()=>show(true));
  for(const key of ['origin','lat','lon','zoom',...Object.keys(WINDMAPS_CHOICES),'motion','legend','keep-pin'])get('bc-wm-'+key).addEventListener('change',()=>{if(!preview.hidden){hidePreview();tell('Map settings changed. Select Preview map to see the updated view.');}});
  if(c.url&&host.value!=='device'&&!get('bc-wm-origin').value)tell('The saved map URL is invalid or incompatible with this page. Import a valid Windmaps map link.',true);
}

function blockConfigFieldsHtml(type,c,name){
  let content='';
  if(type==='calendarview')content+=bf('Title','bc-title',c.title||'Calendar')+bsel('View','bc-mode',c.mode||'agenda',[['agenda','Agenda'],['upnext','Up Next'],['month','Month'],['week','Week schedule']])+bsel('Calendar source','bc-source',c.source||'all',calendarBlockFeedOptions(),true)+bsel('Agenda range','bc-days',c.days||14,[['7','7 days'],['14','14 days'],['30','30 days'],['45','45 days'],['60','60 days']])+bf('Maximum events','bc-items',c.maxItems??10,'number','min="1" max="30"')+bf('Month events/day','bc-epd',c.eventsPerDay??2,'number','min="1" max="4"')+bsel('Week starts','bc-weekstart',c.weekStart||'monday',[['monday','Monday'],['sunday','Sunday'],['today','Today (week view only)']])+bf('Week start hour','bc-starthour',c.weekStartHour??6,'number','min="0" max="22"')+bf('Week end hour','bc-endhour',c.weekEndHour??22,'number','min="2" max="24"')+bcheck('Show event times','bc-showtimes',c.showTimes!==false)+bcheck('Show translucent card','bc-card',c.card!==false);
  if(type==='weatherview')content+=bf('Title','bc-title',c.title||'Weather')+bsel('View','bc-mode',c.mode||'current',[['current','Current conditions'],['hourly','Hourly forecast'],['daily','Daily forecast'],['details','Weather details']])+bsel('Hourly range','bc-hours',c.hours||12,[['3','3 hours'],['6','6 hours'],['9','9 hours'],['12','12 hours'],['18','18 hours'],['24','24 hours']])+bsel('Daily range','bc-days',c.days||7,[['3','3 days'],['5','5 days'],['7','7 days'],['10','10 days'],['12','12 days'],['14','14 days']])+bcheck('Show precipitation chance','bc-precip',c.showPrecip!==false)+bcheck('Show translucent card','bc-card',c.card!==false);
  if(type==='text')content+=bf('Optional small title','bc-title',c.title||'')+`<div class="block-field full"><label for="bc-text">Text / simple Markdown</label><textarea id="bc-text">${escHtml(c.text||'')}</textarea></div>`+bcheck('Show translucent card','bc-card',c.card!==false);
  if(type==='countdown')content+=bf('Title','bc-title',c.title||'Countdown')+bf('Target date/time','bc-target',c.target||'','datetime-local')+bf('Small label','bc-label',c.label||'')+bcheck('Show seconds','bc-seconds',c.showSeconds!==false)+bcheck('Show translucent card','bc-card',c.card!==false);
  if(type==='image')content+=bf('Image URL','bc-url',c.url||'','url','placeholder="https://…"',true)+bsel('Image fit','bc-fit',c.fit||'cover',[['cover','Fill block (cover)'],['contain','Show whole image (contain)']])+bcheck('Show translucent card','bc-card',c.card===true);
  if(type==='qr')content+=bf('Title','bc-title',c.title||'QR Code')+bf('Text or URL to encode','bc-value',c.value||'','text','',true)+bcheck('Show translucent card','bc-card',c.card!==false);
  if(type==='shape')content+=bsel('Shape','bc-shape',c.shape||'rectangle',[['rectangle','Rectangle'],['oval','Oval'],['line','Line']])+bf('Color','bc-color',c.color||'#ffffff','color')+bf('Opacity %','bc-opacity',c.opacity??20,'number','min="0" max="100"')+bf('Corner radius px','bc-radius',c.radius??18,'number','min="0" max="100"')+bf('Border / line width px','bc-border',c.border??0,'number','min="0" max="20"');
  if(type==='button')content+=bf('Button label','bc-label',c.label||'Open Link')+bf('Destination URL','bc-url',c.url||'','url','placeholder="https://…"',true)+bcheck('Open in new tab','bc-newtab',c.newTab!==false);
  if(type==='rss')content+=bf('Title','bc-title',c.title||'Headlines')+bf('RSS / Atom URL','bc-url',c.url||'','url','placeholder="https://…"',true)+bf('Headlines to show','bc-items',c.items??5,'number','min="1" max="12"')+bf('Refresh every minutes','bc-refresh',c.refreshMin??15,'number','min="1" max="240"')+bcheck('Show translucent card','bc-card',c.card!==false);
  if(type==='windmaps')content+=windmapsFieldsHtml(c);
  if(type==='iframe')content+=bf('Web page URL','bc-url',c.url||'','url','placeholder="https://…"',true)+`<div class="block-field full"><label>Note</label><div class="block-dialog-sub">Some websites block iframe embedding. Those sites will remain blank or show a browser error.</div></div>`+bcheck('Show translucent card','bc-card',c.card===true);
  if(type==='video')content+=bf('YouTube or Vimeo URL','bc-url',c.url||'','url','placeholder="https://youtube.com/watch?v=…"',true)+bcheck('Autoplay','bc-autoplay',c.autoplay!==false)+bcheck('Mute','bc-muted',c.muted!==false)+bcheck('Show player controls','bc-controls',c.controls!==false)+bcheck('Show translucent card','bc-card',c.card===true);
  if(type==='json')content+=bf('Title','bc-title',c.title||'Data')+bf('JSON or text URL','bc-url',c.url||'','url','placeholder="https://…"',true)+bf('JSON path (optional)','bc-path',c.path||'','text','placeholder="weather.temperature or items[0].name"',true)+bsel('Visualization','bc-viz',c.visualization||'value',[["value","Value card"],["gauge","Gauge"],["progress","Progress bar"],["sparkline","Sparkline"],["line","Line chart"],["bar","Bar chart"],["table","Table"],["raw","Raw / preformatted"]])+bf('Prefix','bc-prefix',c.prefix||'')+bf('Suffix','bc-suffix',c.suffix||'')+bf('Minimum','bc-min',c.min??0,'number')+bf('Maximum','bc-max',c.max??100,'number')+bf('Series value key (optional)','bc-valuekey',c.valueKey||'','text','placeholder="value"')+bf('Series label key (optional)','bc-labelkey',c.labelKey||'','text','placeholder="time"')+bf('Table columns (comma separated)','bc-columns',c.columns||'','text','placeholder="name,value,status"',true)+bf('Maximum chart/table rows','bc-maxpoints',c.maxPoints??30,'number','min="2" max="100"')+bcheck('Fill area under line','bc-chart-area',c.chartArea===true)+bcheck('Show point markers','bc-chart-points',c.chartPoints===true)+bcheck('Show chart grid','bc-chart-grid',c.chartGrid!==false)+bf('Refresh every minutes','bc-refresh',c.refreshMin??5,'number','min="1" max="240"')+bcheck('Show translucent card','bc-card',c.card!==false);
  if(type==='todo')content+=bf('Title','bc-title',c.title||'Checklist')+`<div class="block-field full"><label for="bc-items">Items — one per line</label><textarea id="bc-items">${escHtml(c.items||'')}</textarea></div>`+bcheck('Show completed items','bc-showcompleted',c.showCompleted!==false)+bcheck('Show translucent card','bc-card',c.card!==false);
  if(type==='family')content+=bf('Title','bc-title',c.title||'Family Chores')+bsel('Household member','bc-member',c.memberId||'',[['','Everyone'],...((configApi.householdCache?.members||[]).map(m=>[m.id,m.name]))])+bcheck('Show completed chores','bc-showcompleted',c.showCompleted===true)+bcheck('Show rewards','bc-showrewards',c.showRewards!==false)+bcheck('Show translucent card','bc-card',c.card!==false);
  if(type==='scheduled')content+=bf('Title','bc-title',c.title||'Reminder')+`<div class="block-field full"><label for="bc-message">Message / simple Markdown</label><textarea id="bc-message">${escHtml(c.message||'')}</textarea></div>`+bsel('Days','bc-schedule',c.schedule||'weekdays',[['everyday','Every day'],['weekdays','Weekdays'],['weekends','Weekends'],['custom','Custom day numbers']])+bf('Custom days 0=Sun … 6=Sat','bc-days',c.days||'1,2,3,4,5','text','placeholder="0,1,2,3,4,5,6"')+bf('Start time','bc-start',c.start||'18:00','time')+bf('End time','bc-end',c.end||'22:00','time')+bcheck('Hide block while inactive','bc-hideinactive',c.hideInactive!==false)+bcheck('Show translucent card','bc-card',c.card!==false);
  if(type==='daily')content+=bf('Title','bc-title',c.title||'Daily')+bsel('Content','bc-source',c.source||'facts',[['facts','Built-in facts'],['prompts','Built-in prompts'],['custom','My own daily messages']])+`<div class="block-field full"><label for="bc-custom">Custom messages — one per line</label><textarea id="bc-custom">${escHtml(c.custom||'')}</textarea></div>`+bcheck('Show translucent card','bc-card',c.card!==false);
  if(type==='airquality')content+=bf('Title','bc-title',c.title||'Air Quality')+bf('Refresh every minutes','bc-refresh',c.refreshMin??15,'number','min="5" max="240"')+bcheck('Show PM2.5 / PM10 / UV details','bc-details',c.showDetails!==false)+bcheck('Show translucent card','bc-card',c.card!==false);
  if(type==='suntimes')content+=bf('Title','bc-title',c.title||'Sun')+bcheck('Show daylight duration','bc-daylight',c.showDaylight!==false)+bcheck('Show translucent card','bc-card',c.card!==false);
  if(type==='icon')content+=bf('Symbol / emoji','bc-glyph',c.glyph||'★','text','maxlength="8"')+bcheck('Show translucent card','bc-card',c.card===true);
  if(type==='integration')content+=integrationSettingsFieldsHtml(c);
  const legacyTitleHidden=c?._internalLayout?.blockTitle?.hidden===true;
  const general=bf('Block name','bc-name',name||BLOCK_TYPE_INFO[type]?.name||'Block','text','',false,'This is the name LibreDisplay uses for this block in Arrange and editing tools. It does not have to be shown on the dashboard.')
    +bcheck('Show element title / header','bc-u-show-title',c._showTitle!==false&&!legacyTitleHidden,'Hides the outer LibreDisplay block title such as “Deadhead · Grateful Dead” while keeping the integration content itself. Provider-specific headers can be toggled separately under Sections shown.')
    +bcheck('Visible','bc-u-visible',c._visible!==false,'Temporarily hides the whole block without deleting its configuration.')
    +bsel('Card style','bc-u-cardmode',c._cardMode||'auto',[['auto','Use block default'],['card','Force glass card'],['transparent','Force transparent']],false,'Controls the outer surface only. Transparent is useful for compact text, quote, photo, or minimalist layouts.');
  const layout= bcheck('Lock position / size','bc-u-locked',c._locked===true,'Prevents accidental block movement and resizing in Arrange while keeping the block editable.')
    +bf('Content size %','bc-u-content-scale',c._contentScale??100,'number','min="50" max="200" step="5"',false,'Scales content inside the block without changing the block’s outer dimensions.')
    +bf('Opacity %','bc-u-opacity',c._opacity??100,'number','min="10" max="100"',false,'Changes the opacity of the entire block.')
    +bf('Layer (1 back – 99 front)','bc-u-layer',c._layer??10,'number','min="1" max="99"',false,'Controls stacking when blocks overlap. Higher values appear in front.');
  const schedule=bsel('Scheduled visibility','bc-u-vismode',c._visMode||'always',[['always','Always'],['weekdays','Weekdays'],['weekends','Weekends'],['custom','Custom days']],false,'Choose when this block is allowed to appear. This does not delete or disconnect it.')
    +bf('Custom days 0=Sun … 6=Sat','bc-u-visdays',c._visDays||'0,1,2,3,4,5,6','text','',false,'Used only with Custom days. Enter weekday numbers separated by commas.')
    +bf('Visible from','bc-u-visstart',c._visStart||'00:00','time','',false,'Optional local start time for scheduled visibility.')
    +bf('Visible until','bc-u-visend',c._visEnd||'00:00','time','',false,'Optional local end time. Matching start/end times mean all day.');
  if(type!=='integration'){const ordinaryLayout=ordinaryLayoutFieldsHtml(type,c);if(ordinaryLayout)content=ordinaryLayout+content;}
  const contentTitle=type==='integration'?'Integration sections & provider':(blockLayoutPartsForConfig(type,c).length?'Content & sections':'Content');
  const contentDesc=type==='integration'?'Choose exactly which integration sections appear, how they are arranged, and which provider data to use.':'Configure the content and behavior unique to this element.';
  return blockEditorSection('general','General & display','Identity, title/header, visibility, and outer surface.',general,true,'Start here for the controls that every LibreDisplay element shares. The visible title/header can be removed independently from provider content.')
    +blockEditorSection('content',contentTitle,contentDesc,content,!blockConfigEditingId||type==='windmaps','Provider- or element-specific controls live here. Integration section switches change presentation only; provider connections and saved data remain intact.')
    +blockEditorSection('layout','Layout & appearance','Sizing, locking, opacity, and stacking.',layout,false,'These are block-level presentation controls. Arrange provides direct drag/resize plus deeper per-section placement.')
    +blockEditorSection('schedule','Schedule','Optional unattended visibility rules.',schedule,false,'Use this when a block should appear only on certain days or during a time window.');
}
function bv(id){return document.getElementById(id)?.value??'';}function bc(id){return !!document.getElementById(id)?.checked;}
function readBlockConfig(type){const existing=blockConfigEditingId?customBlockById(blockConfigEditingId,layoutCustomBlocksDraft)?.config||{}:{};const c={_visible:bc('bc-u-visible'),_showTitle:bc('bc-u-show-title'),_locked:bc('bc-u-locked'),_contentScale:Math.max(50,Math.min(200,Number(bv('bc-u-content-scale'))||100)),_opacity:Math.max(20,Math.min(100,Number(bv('bc-u-opacity'))||100)),_layer:Math.max(1,Math.min(99,Number(bv('bc-u-layer'))||10)),_hAlign:existing._hAlign||'auto',_vAlign:existing._vAlign||'auto',_fontFamily:existing._fontFamily||'',_textColor:existing._textColor||'',_partStyles:JSON.parse(JSON.stringify(existing._partStyles||{})),_internalLayout:JSON.parse(JSON.stringify(existing._internalLayout||{})),_cardMode:['auto','card','transparent'].includes(bv('bc-u-cardmode'))?bv('bc-u-cardmode'):'auto',_visMode:['always','weekdays','weekends','custom'].includes(bv('bc-u-vismode'))?bv('bc-u-vismode'):'always',_visDays:bv('bc-u-visdays').replace(/[^0-6,]/g,'').slice(0,30),_visStart:bv('bc-u-visstart')||'00:00',_visEnd:bv('bc-u-visend')||'00:00'};if(document.getElementById('bc-title'))c.title=bv('bc-title').slice(0,120);if(document.getElementById('bc-card'))c.card=bc('bc-card');if(type==='calendarview'){c.mode=['agenda','upnext','month','week'].includes(bv('bc-mode'))?bv('bc-mode'):'agenda';c.source=bv('bc-source')||'all';c.days=Math.max(7,Math.min(60,Number(bv('bc-days'))||14));c.maxItems=Math.max(1,Math.min(30,Number(bv('bc-items'))||10));c.eventsPerDay=Math.max(1,Math.min(4,Number(bv('bc-epd'))||2));c.weekStart=['monday','sunday','today'].includes(bv('bc-weekstart'))?bv('bc-weekstart'):'monday';c.weekStartHour=Math.max(0,Math.min(22,Number(bv('bc-starthour'))||6));c.weekEndHour=Math.max(c.weekStartHour+2,Math.min(24,Number(bv('bc-endhour'))||22));c.showTimes=bc('bc-showtimes');}if(type==='weatherview'){c.mode=['current','hourly','daily','details'].includes(bv('bc-mode'))?bv('bc-mode'):'current';c.hours=[3,6,9,12,18,24].includes(Number(bv('bc-hours')))?Number(bv('bc-hours')):12;c.days=[3,5,7,10,12,14].includes(Number(bv('bc-days')))?Number(bv('bc-days')):7;c.showPrecip=bc('bc-precip');}if(type==='text')c.text=bv('bc-text').slice(0,12000);if(type==='countdown'){c.target=bv('bc-target');c.label=bv('bc-label').slice(0,120);c.showSeconds=bc('bc-seconds');}if(type==='image'){c.url=bv('bc-url').trim();c.fit=bv('bc-fit')==='contain'?'contain':'cover';}if(type==='qr')c.value=bv('bc-value').slice(0,4000);if(type==='shape'){c.shape=bv('bc-shape');c.color=bv('bc-color');c.opacity=Math.max(0,Math.min(100,Number(bv('bc-opacity'))||0));c.radius=Math.max(0,Math.min(100,Number(bv('bc-radius'))||0));c.border=Math.max(0,Math.min(20,Number(bv('bc-border'))||0));}if(type==='button'){c.label=bv('bc-label').slice(0,120);c.url=bv('bc-url').trim();c.newTab=bc('bc-newtab');}if(type==='rss'){c.url=bv('bc-url').trim();c.items=Math.max(1,Math.min(12,Number(bv('bc-items'))||5));c.refreshMin=Math.max(1,Math.min(240,Number(bv('bc-refresh'))||15));}if(type==='iframe')c.url=bv('bc-url').trim();if(type==='video'){c.url=bv('bc-url').trim();c.autoplay=bc('bc-autoplay');c.muted=bc('bc-muted');c.controls=bc('bc-controls');}if(type==='json'){c.url=bv('bc-url').trim();c.path=bv('bc-path').trim().slice(0,300);c.prefix=bv('bc-prefix').slice(0,100);c.suffix=bv('bc-suffix').slice(0,100);c.refreshMin=Math.max(1,Math.min(240,Number(bv('bc-refresh'))||5));c.visualization=['value','gauge','progress','sparkline','line','bar','table','raw'].includes(bv('bc-viz'))?bv('bc-viz'):'value';c.raw=c.visualization==='raw';c.min=Number(bv('bc-min'))||0;c.max=Number.isFinite(Number(bv('bc-max')))?Number(bv('bc-max')):100;c.valueKey=bv('bc-valuekey').trim().slice(0,120);c.labelKey=bv('bc-labelkey').trim().slice(0,120);c.columns=bv('bc-columns').trim().slice(0,500);c.maxPoints=Math.max(2,Math.min(100,Number(bv('bc-maxpoints'))||30));c.chartArea=bc('bc-chart-area');c.chartPoints=bc('bc-chart-points');c.chartGrid=bc('bc-chart-grid');}if(type==='todo'){c.items=bv('bc-items').slice(0,12000);c.showCompleted=bc('bc-showcompleted');const old=blockConfigEditingId?customBlockById(blockConfigEditingId,layoutCustomBlocksDraft):null;c.done=Array.isArray(old?.config?.done)?old.config.done:[];}if(type==='family'){c.memberId=bv('bc-member');c.showCompleted=bc('bc-showcompleted');c.showRewards=bc('bc-showrewards');}if(type==='scheduled'){c.message=bv('bc-message').slice(0,12000);c.schedule=['everyday','weekdays','weekends','custom'].includes(bv('bc-schedule'))?bv('bc-schedule'):'weekdays';c.days=bv('bc-days').replace(/[^0-6,]/g,'').slice(0,30);c.start=bv('bc-start')||'00:00';c.end=bv('bc-end')||'00:00';c.hideInactive=bc('bc-hideinactive');}if(type==='daily'){c.source=['facts','prompts','custom'].includes(bv('bc-source'))?bv('bc-source'):'facts';c.custom=bv('bc-custom').slice(0,12000);}if(type==='airquality'){c.refreshMin=Math.max(5,Math.min(240,Number(bv('bc-refresh'))||15));c.showDetails=bc('bc-details');}if(type==='windmaps'){c.url=windmapsMapUrl(windmapsEditorView());c.card=false;delete c.title;}if(type==='suntimes')c.showDaylight=bc('bc-daylight');if(type==='icon')c.glyph=bv('bc-glyph').slice(0,8)||'★';if(type==='integration'){c.plugin=bv('bc-plugin');const manifest=integrationManifest(c.plugin);c.settings=readIntegrationSettings(c.plugin);c.refreshMin=Math.max(1,Math.min(1440,Number(bv('bc-refresh'))||manifest?.refreshMin||5));readIntegrationPresentation(manifest,c);}else if(blockLayoutPartsForConfig(type,c).length)readOrdinaryPresentation(type,c);return c;}
function saveBlockConfig(){const type=blockConfigEditingType;if(!BLOCK_TYPE_INFO[type])return;const name=(bv('bc-name')||BLOCK_TYPE_INFO[type].name).trim().slice(0,80);let config;try{config=readBlockConfig(type);}catch(e){const status=document.getElementById('bc-wm-status');if(status){status.textContent=e.message;status.classList.add('error');return;}throw e;}pushLayoutHistory();if(blockConfigEditingId){const b=customBlockById(blockConfigEditingId,layoutCustomBlocksDraft);if(b){b.name=name;b.config=config;}}else{const b={id:makeBlockId(),type,name,rect:defaultBlockRect(type),config};layoutCustomBlocksDraft.push(b);layoutSelectedKey=customBlockKey(b.id);}document.getElementById('bc-wm-preview')?.replaceChildren();document.getElementById('block-config-modal')?.classList.remove('show');blockConfigEditingId='';blockConfigEditingType='';renderCustomBlocks(layoutCustomBlocksDraft);renderLayoutEditorBoxes();selectLayoutBlock(layoutSelectedKey);}
function refreshToolbarCustomActions(){const custom=!!customKeyId(layoutSelectedKey);for(const id of ['layout-configure-block','layout-duplicate-block','layout-delete-block','layout-layer-back','layout-layer-front'])document.getElementById(id)?.classList.toggle('block-action-hidden',!custom);}
function changeSelectedBlockLayer(delta){pushLayoutHistory();const id=customKeyId(layoutSelectedKey),b=customBlockById(id,layoutCustomBlocksDraft);if(!b)return;b.config=b.config||{};b.config._layer=Math.max(1,Math.min(99,(Number(b.config._layer)||10)+Number(delta||0)));renderCustomBlocks(layoutCustomBlocksDraft);renderLayoutEditorBoxes();selectLayoutBlock(layoutSelectedKey);}
LibreDisplayRuntime.exposeModule("blocks", {makeBlockId,simpleMarkdown,defaultBlockRect,defaultBlockConfig,windmapsCoordinates,windmapsDefaultView,windmapsMapUrl,parseWindmapsMapUrl,windmapsFieldsHtml,windmapsPreviewCameraMessage,fitWindmapsFramingPreview,renderWindmapsBlock,customBlockById,customKeyId,customBlockKey,customBlockMin,customBlockRenderConfig,customBlockRectSanitize,customBlockRectForDisplay,normalizeCustomBlockDraftRects,clearCustomBlockTimers,customBlockSignature,blockScheduleActive,blockCardEnabled,blockTitleVisible,applyElementInspectorStyle,customBlockZIndex,applyCustomBlockUniversalState,updateCustomBlockUniversalStates,ensureCustomBlocksRendered,applyCustomBlockRect,fitAirQualityBlockBoundary,blockCardHtml,renderCustomBlocks,calendarBlockFeedOptions,customCalendarEvents,customCalendarColor,customCalendarTime,renderCalendarViewBlock,renderWeatherViewBlock,refreshCustomDataBlocks,dailyIndex,scheduledBlockActive,todoLines,persistTodoState,aqiCategory,loadLocalAirQuality,saveLocalAirQuality,notifyAirQualityUpdated,getAirQualityData,updateAirQualityBlock,videoEmbedUrl,loadHousehold,familyClientId,householdAction,householdMemberName,toggleHouseholdChore,redeemHouseholdReward,updateFamilyBlock,parseFamilyLines,loadHouseholdSettings,saveHouseholdSettings,setHouseholdPin,clearHouseholdPin,refreshFamilyBlocks,jsonSeries,jsonTableHtml,jsonChartHtml,jsonVizHtml,renderCustomBlockContent,fetchSavedBlockText,updateRssBlock,renderIntegrationGeneric,runIntegrationTaskAction,renderIntegrationTasks,renderIntegrationNowPlaying,renderIntegrationPhotos,renderIntegrationStatus,renderIntegrationMap,renderIntegrationMessages,updateIntegrationBlock,jsonPathGet,updateJsonBlock,openBlockCatalog,filterBlockCatalog,closeBlockCatalog,beginAddBlock,beginAddIntegration,configureSelectedCustomBlock,duplicateSelectedCustomBlock,deleteSelectedCustomBlock,openBlockConfigEditor,closeBlockConfig,bf,bsel,bcheck,integrationSettingValue,integrationFieldGroup,integrationFieldHtml,integrationLayoutPartsForConfig,integrationLayoutRootKeyForConfig,integrationLayoutPresetValue,integrationPartToggleHtml,integrationSettingsFieldsHtml,readIntegrationSettings,readIntegrationPresentation,blockConfigFieldsHtml,bv,readBlockConfig,saveBlockConfig,refreshToolbarCustomActions,changeSelectedBlockLayer,blockLayoutParts,blockSupportsInternalLayout}, {
  "customBlockTimers": {configurable:true,get:()=>customBlockTimers,set:(value)=>{customBlockTimers=value;}},
  "customBlockRenderSignature": {configurable:true,get:()=>customBlockRenderSignature,set:(value)=>{customBlockRenderSignature=value;}},
  "blockConfigEditingId": {configurable:true,get:()=>blockConfigEditingId,set:(value)=>{blockConfigEditingId=value;}},
  "blockConfigEditingType": {configurable:true,get:()=>blockConfigEditingType,set:(value)=>{blockConfigEditingType=value;}},
  "layoutCustomBlocksDraft": {configurable:true,get:()=>layoutCustomBlocksDraft,set:(value)=>{layoutCustomBlocksDraft=value;}},
  "layoutCustomBlocksOriginal": {configurable:true,get:()=>layoutCustomBlocksOriginal,set:(value)=>{layoutCustomBlocksOriginal=value;}},
  "BUILTIN_DAILY_FACTS": {configurable:true,get:()=>BUILTIN_DAILY_FACTS},
  "BUILTIN_DAILY_PROMPTS": {configurable:true,get:()=>BUILTIN_DAILY_PROMPTS},
  "airQualityCache": {configurable:true,get:()=>airQualityCache,set:(value)=>{airQualityCache=value;}},
}, {globalFunctions:['defaultBlockRect','customBlockById','customKeyId','customBlockKey','customBlockMin','customBlockRectSanitize','customBlockRectForDisplay','normalizeCustomBlockDraftRects','applyElementInspectorStyle','applyCustomBlockUniversalState','updateCustomBlockUniversalStates','ensureCustomBlocksRendered','applyCustomBlockRect','renderCustomBlocks','refreshCustomDataBlocks','aqiCategory','getAirQualityData','loadHousehold','loadHouseholdSettings','saveHouseholdSettings','setHouseholdPin','clearHouseholdPin','refreshFamilyBlocks','openBlockCatalog','filterBlockCatalog','closeBlockCatalog','beginAddIntegration','configureSelectedCustomBlock','duplicateSelectedCustomBlock','deleteSelectedCustomBlock','closeBlockConfig','saveBlockConfig','refreshToolbarCustomActions','changeSelectedBlockLayer'],globalStates:['customBlockRenderSignature','layoutCustomBlocksDraft','layoutCustomBlocksOriginal']});
}
