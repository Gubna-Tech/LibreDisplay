// LibreDisplay source section: /js/layout/index.js
{
// Layout model, sizing, inspector, and protected Arrange editor core.
const {saveCfg}=LibreDisplayRuntime.getModule('config');
const {weatherDetailColumnCount}=LibreDisplayRuntime.getModule('weather');
const {uiCfg,escHtml,normalizeHexColor}=LibreDisplayRuntime.getModule('shared');
const performanceApi=LibreDisplayRuntime.getModule('performance');
const LAYOUT_BLOCK_DEFS={
  calendar:{selector:'#top-strip',label:'Calendar',minW:320,minH:90},
  current:{selector:'.wx-main',label:'Current Weather',minW:140,minH:120},
  clock:{selector:'#clock-block',label:'Clock & Date',minW:190,minH:105},
  details:{selector:'.wx-details',label:'Weather Details',minW:250,minH:65},
  daily:{selector:'#wx-forecast',label:'Daily Forecast',minW:280,minH:80},
  hourly:{selector:'#wx-hourly-block',label:'Hourly Forecast',minW:280,minH:80},
  alerts:{selector:'#alert-zone',label:'Weather Alerts',minW:360,minH:110}
};
const LAYOUT_PART_DEFS={
  calendar:[
    {key:'dayNumber',label:'Day number',selector:'.day-num',parent:'.day-heading'},
    {key:'dayLabel',label:'Day / date label',selector:'.day-label',parent:'.day-heading'},
    {key:'eventText',label:'All event text',selector:'.event-item',movable:false},
    {key:'eventTitle',label:'Event titles',selector:'.event-title',parent:'.event-item'},
    {key:'eventTime',label:'Event times',selector:'.event-time',parent:'.event-item'},
    {key:'eventLocation',label:'Event locations',selector:'.event-location',parent:'.event-item',size:{em:.82}},
    {key:'eventDescription',label:'Event descriptions',selector:'.event-description',parent:'.event-item',size:{em:.82}},
    {key:'emptyText',label:'No events text',selector:'.no-events',parent:'.day-col'}
  ],
  current:[
    {key:'locationLabel',label:'Location / display label',selector:'.wx-location',parent:'.wx-main'},
    {key:'temperature',label:'Temperature',selector:'.wx-temp',parent:'.wx-main'},
    {key:'icon',label:'Weather icon',selector:'.wx-icon-big',parent:'.wx-main'},
    {key:'condition',label:'Condition',selector:'.wx-cond',parent:'.wx-main'},
    {key:'feelsLike',label:'Feels like',selector:'.wx-feels',parent:'.wx-main'},
    {key:'moonSummary',label:'Moon group styling',selector:'.wx-moon-info',movable:false},
    {key:'moonIcon',label:'Moon disc',selector:'.wx-moon-mini',parent:'.wx-main'},
    {key:'moonIllumination',label:'Moon illumination',selector:'.wx-moon-pct',parent:'.wx-main'},
    {key:'moonPhase',label:'Moon phase name',selector:'.wx-moon-phase-name',parent:'.wx-main'},
    {key:'moonEvent',label:'Next lunar event',selector:'.wx-moon-next',parent:'.wx-main'}
  ],
  clock:[
    {key:'time',label:'Main time',selector:'.clock-time',parent:'#clock-block'},
    {key:'seconds',label:'Seconds / AM-PM',selector:'.clock-sec',parent:'#clock-block'},
    {key:'date',label:'Date',selector:'.clock-date',parent:'#clock-block'}
  ],
  details:[
    {key:'icon',label:'Detail icons',selector:'.wd-icon',parent:'.wx-detail'},
    {key:'label',label:'Detail labels',selector:'.wd-label',parent:'.wx-detail'},
    {key:'value',label:'Detail values',selector:'.wd-val',parent:'.wx-detail'}
  ],
  daily:[
    {key:'day',label:'Day names',selector:'.fc-day-name',parent:'.fc-col',centerBalance:true},
    {key:'icon',label:'Forecast icons',selector:'.fc-icon',parent:'.fc-col',centerBalance:true},
    {key:'precip',label:'Rain chance',selector:'.fc-rain',parent:'.fc-col',centerBalance:true},
    {key:'highTemperature',label:'High temperatures',selector:'.fc-hi',parent:'.fc-col',centerBalance:true,balanceFlow:false},
    {key:'lowTemperature',label:'Low temperatures',selector:'.fc-lo',parent:'.fc-col',centerBalance:true,balanceFlow:false}
  ],
  hourly:[
    {key:'card',label:'Hourly card surfaces',selector:'.hr-col',movable:false},
    {key:'time',label:'Hour labels',selector:'.hr-time',parent:'.hr-col',centerBalance:true},
    {key:'icon',label:'Forecast icons',selector:'.hr-icon',parent:'.hr-col',centerBalance:true},
    {key:'temperature',label:'Temperatures',selector:'.hr-temp',parent:'.hr-col',centerBalance:true},
    {key:'precip',label:'Rain chance',selector:'.hr-rain',parent:'.hr-col',centerBalance:true},
    {key:'wind',label:'Wind speed / direction',selector:'.hr-wind',parent:'.hr-col',centerBalance:true}
  ],
  alerts:[
    {key:'icon',label:'Alert icon',selector:'.alert-icon',parent:'.alert-card'},
    {key:'title',label:'Alert title',selector:'.alert-title',parent:'.alert-card'},
    {key:'expiry',label:'Expiry',selector:'.alert-expiry',parent:'.alert-card'},
    {key:'body',label:'Alert body',selector:'.alert-text',parent:'.alert-card'},
    {key:'meta',label:'Alert details',selector:'.alert-meta',parent:'.alert-card'}
  ]
};
const BUILTIN_LAYOUT_ROOT_SELECTORS={calendar:'#top-strip',current:'.wx-main',clock:'#clock-block',details:'.wx-details',daily:'#wx-forecast',hourly:'#wx-hourly-block',alerts:'#alert-zone'};
const BUILTIN_FREE_PARENT_MIN_HEIGHT={calendar:'3.4em',details:'4.5em',daily:'7em',hourly:'8.5em',alerts:'6em'};
const CUSTOM_LAYOUT_PART_DEFS={
  calendarview:[{key:'title',label:'Block title',selectors:'.custom-block-title',size:{px:11}},{key:'eventTitle',label:'Event titles',selectors:'.custom-cal-event-title,.custom-cal-next-title,.custom-cal-month-event,.custom-cal-week-event',size:{clamp:[12,1,17]}},{key:'eventTime',label:'Event times / dates',selectors:'.custom-cal-when,.custom-cal-next-time',size:{px:11}},{key:'meta',label:'Calendar labels',selectors:'.custom-cal-event-meta,.custom-cal-month-dow,.custom-cal-month-num,.custom-cal-week-head>div',size:{px:10}}],
  weatherview:[{key:'title',label:'Block title',selectors:'.custom-block-title',size:{px:11}},{key:'temperature',label:'Temperature / values',selectors:'.custom-weather-temp',size:{clamp:[34,5.2,94]}},{key:'icon',label:'Weather icon',selectors:'.custom-weather-icon',size:{clamp:[42,5,88]}},{key:'condition',label:'Condition',selectors:'.custom-weather-cond',size:{clamp:[12,1.1,18]}},{key:'meta',label:'Secondary details',selectors:'.custom-weather-muted',size:{px:11}}],
  text:[{key:'title',label:'Block title',selectors:'.custom-block-title',size:{px:11}},{key:'content',label:'Text content',selectors:'.custom-text-content',size:{clamp:[16,1.6,30]}}],
  countdown:[{key:'title',label:'Block title',selectors:'.custom-block-title',size:{px:11}},{key:'value',label:'Countdown value',selectors:'.custom-countdown-value',size:{clamp:[28,4,70]}},{key:'subtitle',label:'Countdown subtitle',selectors:'.custom-countdown-sub',size:{clamp:[11,1,16]}}],
  rss:[{key:'title',label:'Block title',selectors:'.custom-block-title',size:{px:11}},{key:'headline',label:'Headlines',selectors:'.custom-rss-item a',size:{clamp:[12,1,17]}},{key:'meta',label:'Dates / metadata',selectors:'.custom-rss-meta',size:{px:10}}],
  json:[{key:'title',label:'Block title',selectors:'.custom-block-title',size:{px:11}},{key:'value',label:'Primary value',selectors:'.custom-data-value,.custom-data-gauge-value',size:{clamp:[22,3,56]}},{key:'table',label:'Table text',selectors:'.custom-data-table',size:{clamp:[10,.9,14]}}],
  todo:[{key:'title',label:'Block title',selectors:'.custom-block-title',size:{px:11}},{key:'item',label:'Checklist items',selectors:'.custom-todo-item',size:{clamp:[12,1,17]}},{key:'empty',label:'Empty message',selectors:'.custom-todo-empty',size:{px:12}}],
  scheduled:[{key:'title',label:'Block title',selectors:'.custom-block-title',size:{px:11}},{key:'message',label:'Scheduled message',selectors:'.custom-scheduled-message',size:{clamp:[18,2.2,42]}},{key:'inactive',label:'Inactive message',selectors:'.custom-scheduled-inactive',size:{px:12}}],
  daily:[{key:'title',label:'Block title',selectors:'.custom-block-title',size:{px:11}},{key:'kicker',label:'Kicker / subtitle',selectors:'.custom-daily-kicker',size:{px:10}},{key:'text',label:'Daily text',selectors:'.custom-daily-text',size:{clamp:[17,2,36]}}],
  airquality:[{key:'title',label:'Block title',selectors:'.custom-block-title',size:{px:11}},{key:'value',label:'AQI value',selectors:'.custom-aq-value',size:{clamp:[40,5,88]}},{key:'label',label:'AQI label',selectors:'.custom-aq-label',size:{clamp:[14,1.3,22]}},{key:'meta',label:'AQI details',selectors:'.custom-aq-meta',size:{px:11}}],
  suntimes:[{key:'title',label:'Block title',selectors:'.custom-block-title',size:{px:11}},{key:'icon',label:'Sun icons',selectors:'.custom-sun-icon',size:{px:24}},{key:'label',label:'Sun labels',selectors:'.custom-sun-k',size:{px:9}},{key:'value',label:'Sun times',selectors:'.custom-sun-v',size:{clamp:[16,1.7,27]}},{key:'meta',label:'Daylight detail',selectors:'.custom-sun-daylight',size:{px:11}}],
  icon:[{key:'glyph',label:'Icon / glyph',selectors:'.custom-icon-glyph',size:{clamp:[38,8,150]}}],
  button:[{key:'label',label:'Button label',selectors:'.custom-link-button',size:null}],
  family:[{key:'title',label:'Block title',selectors:'.custom-block-title',size:{px:11}},{key:'item',label:'Chore titles',selectors:'.custom-family-chore',size:{clamp:[12,1,16]}},{key:'meta',label:'Member / points text',selectors:'.custom-family-member,.custom-family-points,.custom-family-reward,.integration-task-meta',size:{px:10}}],
  integration:[{key:'title',label:'Block title',selectors:'.custom-block-title',size:{px:11}},{key:'primary',label:'Primary text',selectors:'.integration-task-title,.integration-now-title,.integration-status-value,.integration-message-text',size:{clamp:[12,1,16]}},{key:'meta',label:'Secondary text',selectors:'.integration-task-meta,.integration-now-artist,.integration-now-album,.integration-now-state,.integration-status-provider,.integration-message-meta,.integration-photo-caption',size:{px:10}}]
};
const GENERIC_CUSTOM_PART_DEFS=[{key:'title',label:'Block title',selectors:'.custom-block-title',size:{px:11}}];
const LAYOUT_PART_FONT_FAMILIES=['','Inter','system','Noto Sans','DejaVu Sans','Liberation Sans','Trebuchet MS','DejaVu Serif','Georgia','monospace'];
function customLayoutPartDefs(type){return CUSTOM_LAYOUT_PART_DEFS[type]||GENERIC_CUSTOM_PART_DEFS;}
function customBlockLayoutPartDefs(block){
  if(!block||block.type!=='integration')return customLayoutPartDefs(block?.type);
  let manifest=null,parts=[];try{const api=LibreDisplayRuntime.getModule('integrations');manifest=api?.integrationManifest?.(block?.config?.plugin)||null;parts=api?.integrationLayoutParts?.(manifest)||[];}catch{}
  const dynamic=parts.filter(x=>x&&x.key&&x.selector&&x.root!==true&&x.movable!==false).map(x=>({key:String(x.key),label:String(x.label||x.key),selectors:String(x.selector),size:{em:1}}));
  const title={key:'title',label:'Block title',selectors:'.custom-block-title',size:{px:11}};
  return [title,...dynamic.filter(x=>x.key!=='title')];
}
function normalizePartStyleValue(raw={}){const weight=String(raw.fontWeight||''),mode=raw.mode==='free'?'free':'flow',num=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;return {scale:Math.min(300,Math.max(25,num(raw.scale,100))),fontFamily:LAYOUT_PART_FONT_FAMILIES.includes(raw.fontFamily)?raw.fontFamily:'',textColor:/^#[0-9a-f]{6}$/i.test(raw.textColor||'')?String(raw.textColor).toLowerCase():'',opacity:Math.min(100,Math.max(5,num(raw.opacity,100))),fontWeight:['','200','300','400','500','600','700','800','900'].includes(weight)?weight:'',fontStyle:['','normal','italic'].includes(raw.fontStyle)?raw.fontStyle:'',textDecoration:['','none','underline','line-through'].includes(raw.textDecoration)?raw.textDecoration:'',lineHeight:Math.min(220,Math.max(60,num(raw.lineHeight,100))),letterSpacing:Math.min(12,Math.max(-4,num(raw.letterSpacing,0))),textAlign:['auto','left','center','right'].includes(raw.textAlign)?raw.textAlign:'auto',vAlign:['auto','top','middle','bottom'].includes(raw.vAlign)?raw.vAlign:'auto',visible:raw.visible!==false,backgroundColor:/^#[0-9a-f]{6}$/i.test(raw.backgroundColor||'')?String(raw.backgroundColor).toLowerCase():'#000000',backgroundOpacity:Math.min(100,Math.max(0,num(raw.backgroundOpacity,0))),backgroundRadius:Math.min(40,Math.max(0,num(raw.backgroundRadius,0))),paddingX:Math.min(40,Math.max(0,num(raw.paddingX,0))),paddingY:Math.min(30,Math.max(0,num(raw.paddingY,0))),mode,x:Math.min(200,Math.max(-100,num(raw.x,0))),y:Math.min(200,Math.max(-100,num(raw.y,0))),w:Math.min(200,Math.max(2,num(raw.w,20))),h:Math.min(200,Math.max(2,num(raw.h,10))),z:Math.min(99,Math.max(0,Math.round(num(raw.z,2)))),preserveFlow:raw.preserveFlow===true,originX:Math.min(200,Math.max(-100,num(raw.originX,num(raw.x,0)))),originY:Math.min(200,Math.max(-100,num(raw.originY,num(raw.y,0)))),freeSize:raw.freeSize===true};}
function normalizePartStyleMap(raw,defs=[]){const src=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{},out={};for(const def of defs||[]){if(src[def.key]&&typeof src[def.key]==='object'&&!Array.isArray(src[def.key]))out[def.key]=normalizePartStyleValue(src[def.key]);}return out;}
function normalizeBuiltInPartStyleTree(raw){
  const src=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{},out={};
  for(const [key,defs] of Object.entries(LAYOUT_PART_DEFS)){
    const row=src[key]&&typeof src[key]==='object'&&!Array.isArray(src[key])?src[key]:{},map=normalizePartStyleMap(row,defs),known=new Set(defs.map(def=>def.key));
    // Preserve unknown safe part keys for forward/backward compatibility. Hourly
    // temperature/rain/wind are first-class again, so never collapse them into a
    // single metrics style: an older saved individual override should stay individual.
    for(const [part,value] of Object.entries(row)){
      if(known.has(part)||!/^[a-zA-Z0-9_-]{1,64}$/.test(part)||!value||typeof value!=='object'||Array.isArray(value))continue;
      map[part]=normalizePartStyleValue(value);
    }
    if(Object.keys(map).length)out[key]=map;
  }
  return out;
}
function partStyleHasOverride(st){const s=normalizePartStyleValue(st);return s.scale!==100||!!s.fontFamily||!!s.textColor||s.opacity!==100||!!s.fontWeight||!!s.fontStyle||!!s.textDecoration||s.lineHeight!==100||Math.abs(s.letterSpacing)>.001||s.textAlign!=='auto'||s.vAlign!=='auto'||s.visible===false||s.backgroundOpacity>0||s.backgroundRadius>0||s.paddingX>0||s.paddingY>0||s.mode==='free';}
function partStyleExtras(st){const s=normalizePartStyleValue(st);let css='';if(s.fontFamily)css+=`font-family:${fontCssValue(s.fontFamily)}!important;`;if(s.textColor)css+=`color:${s.textColor}!important;`;if(s.opacity!==100)css+=`opacity:${(s.opacity/100).toFixed(3)}!important;`;if(s.fontWeight)css+=`font-weight:${s.fontWeight}!important;`;if(s.fontStyle)css+=`font-style:${s.fontStyle}!important;`;if(s.textDecoration)css+=`text-decoration:${s.textDecoration}!important;`;if(s.lineHeight!==100)css+=`line-height:${(s.lineHeight/100).toFixed(3)}!important;`;if(Math.abs(s.letterSpacing)>.001)css+=`letter-spacing:${s.letterSpacing.toFixed(2)}px!important;`;if(s.textAlign!=='auto')css+=`text-align:${s.textAlign}!important;justify-content:${s.textAlign==='left'?'flex-start':s.textAlign==='right'?'flex-end':'center'}!important;`;if(s.backgroundOpacity>0){const h=s.backgroundColor.slice(1),r=parseInt(h.slice(0,2),16),g=parseInt(h.slice(2,4),16),b=parseInt(h.slice(4,6),16);css+=`background-color:rgba(${r},${g},${b},${(s.backgroundOpacity/100).toFixed(3)})!important;`;}if(s.backgroundRadius>0)css+=`border-radius:${s.backgroundRadius.toFixed(1)}px!important;`;if(s.paddingX>0||s.paddingY>0)css+=`padding:${s.paddingY.toFixed(1)}px ${s.paddingX.toFixed(1)}px!important;box-sizing:border-box!important;`;if(s.visible===false)css+='display:none!important;';return css;}
function customPartFontSize(size,scale){const f=Math.min(3,Math.max(.25,Number(scale)||1));if(!size)return '';if(Number.isFinite(Number(size.px)))return `${(Number(size.px)*f).toFixed(2)}px`;if(Array.isArray(size.clamp)&&size.clamp.length===3)return `clamp(${(Number(size.clamp[0])*f).toFixed(2)}px,${(Number(size.clamp[1])*f).toFixed(3)}vw,${(Number(size.clamp[2])*f).toFixed(2)}px)`;if(Number.isFinite(Number(size.em)))return `${(Number(size.em)*f).toFixed(3)}em`;return '';}
function buildCustomLayoutPartCss(source=cfg){let css='';for(const block of source.customBlocks||[]){const defs=customBlockLayoutPartDefs(block),styles=normalizePartStyleMap(block.config?._partStyles,defs),scope=`.custom-block[data-block-id="${String(block.id||'').replace(/[^a-zA-Z0-9_-]/g,'')}"]`;for(const def of defs){const st=styles[def.key];if(!st||!partStyleHasOverride(st))continue;const selectors=String(def.selectors||'').split(',').map(x=>x.trim()).filter(Boolean).map(x=>`${scope} ${x}`).join(',');if(!selectors)continue;const size=st.scale!==100?customPartFontSize(def.size,st.scale/100):'';css+=`${selectors}{${size?`font-size:${size}!important;`:''}${partStyleExtras(st)}}
`;}}return css;}
function builtInPartSelector(blockKey,def){const root=BUILTIN_LAYOUT_ROOT_SELECTORS[blockKey]||'',sel=String(def?.selector||'').trim();return root&&sel?`${root} ${sel}`:'';}
function builtInPartScaleAnchorX(blockKey,partKey,row=null,source=null){const def=builtInPartDef(blockKey,partKey),st=normalizePartStyleValue(row||{});if(st.textAlign==='center')return 'center';if(st.textAlign==='right')return 'right';if(st.textAlign==='left')return 'left';const active=source||(layoutEditorActive?{layoutElementStyle:layoutElementStyleDraft}:cfg),blockAlign=active?.layoutElementStyle?.[blockKey]?.hAlign||'auto';if(blockAlign==='center')return 'center';if(blockAlign==='right')return 'right';if(blockAlign==='left')return 'left';return def?.centerBalance===true?'center':'left';}
function buildBuiltInPartLayoutCss(source=cfg){let css='';const tree=source?.layoutPartStyle&&typeof source.layoutPartStyle==='object'?source.layoutPartStyle:{};for(const [blockKey,defs] of Object.entries(LAYOUT_PART_DEFS)){const rows=tree?.[blockKey]||{},freeParents=new Set(),visualOverflowParents=new Set();for(const def of defs){const st=normalizePartStyleValue(rows?.[def.key]||{}),selector=builtInPartSelector(blockKey,def);if(!selector||!partStyleHasOverride(st))continue;let extra=partStyleExtras(st),parent=String(def.parent||BUILTIN_LAYOUT_ROOT_SELECTORS[blockKey]||'').trim(),anchorX=builtInPartScaleAnchorX(blockKey,def.key,st,source);if(def.centerBalance===true&&def.balanceFlow!==false){if(st.mode==='free'&&!st.preserveFlow)extra+='align-self:auto!important;margin-left:0!important;margin-right:0!important;';else if(anchorX==='center')extra+='align-self:center!important;margin-left:auto!important;margin-right:auto!important;';else if(anchorX==='right')extra+='align-self:flex-end!important;margin-left:auto!important;margin-right:0!important;';else extra+='align-self:flex-start!important;margin-left:0!important;margin-right:auto!important;';}if(st.scale!==100){const factor=(st.scale/100).toFixed(4),calendarBase={dayNumber:'--ld-cal-day-number-base',dayLabel:'--ld-cal-day-label-base',eventTitle:'--ld-cal-event-title-base',eventTime:'--ld-cal-event-time-base',emptyText:'--ld-cal-empty-base'};
    if(blockKey==='calendar'&&calendarBase[def.key]){extra+=`font-size:calc(var(${calendarBase[def.key]}) * ${factor})!important;scale:1!important;`;}
    else if(blockKey==='calendar'&&['eventText','eventLocation','eventDescription'].includes(def.key)){extra+=`font-size:calc(${def.key==='eventText'?'1em':'.82em'} * ${factor})!important;scale:1!important;`;}
    else{const originX=anchorX,originY=st.vAlign==='top'?'top':st.vAlign==='bottom'?'bottom':'center';extra+=`scale:${factor}!important;transform-origin:${originX} ${originY}!important;`;if(parent)visualOverflowParents.add(parent);}}if(st.mode==='free'&&def.movable!==false){if(st.preserveFlow){const dx=st.x-st.originX,dy=st.y-st.originY;if(parent)visualOverflowParents.add(parent);extra+=`position:relative!important;left:var(--ld-part-flow-x,0px)!important;top:var(--ld-part-flow-y,0px)!important;translate:none!important;z-index:${st.z}!important;${st.freeSize?`width:${st.w.toFixed(3)}%!important;height:${st.h.toFixed(3)}%!important;max-width:none!important;min-width:0!important;box-sizing:border-box!important;`:''}`;}else{const root=BUILTIN_LAYOUT_ROOT_SELECTORS[blockKey]||'';if(parent)freeParents.add(parent);extra+=`position:absolute!important;left:${st.x.toFixed(3)}%!important;top:${st.y.toFixed(3)}%!important;width:${st.w.toFixed(3)}%!important;height:${st.h.toFixed(3)}%!important;z-index:${st.z}!important;margin:0!important;max-width:none!important;min-width:0!important;box-sizing:border-box!important;`;}}css+=`${selector}{${extra}}
`;}for(const parent of new Set([...visualOverflowParents,...freeParents])){const root=BUILTIN_LAYOUT_ROOT_SELECTORS[blockKey]||'',parentSelector=parent===root?parent:`${root} ${parent}`,minHeight=freeParents.has(parent)?BUILTIN_FREE_PARENT_MIN_HEIGHT[blockKey]||'':'';css+=`${parentSelector}{${freeParents.has(parent)?'position:relative!important;':''}overflow:visible!important;contain:layout style!important;${minHeight?`min-height:${minHeight}!important;`:''}}
`;}}return css;}
function applyBuiltInPartFlowOffsets(source=cfg){const tree=source?.layoutPartStyle&&typeof source.layoutPartStyle==='object'?source.layoutPartStyle:{};for(const [blockKey,defs] of Object.entries(LAYOUT_PART_DEFS)){const rows=tree?.[blockKey]||{};for(const def of defs){const st=normalizePartStyleValue(rows?.[def.key]||{}),targets=builtInPartTargets(blockKey,def.key);for(const el of targets){if(st.mode==='free'&&st.preserveFlow&&def.movable!==false){const parent=builtInPartParentElement(blockKey,def,el),pr=parent?.getBoundingClientRect?.();if(pr&&pr.width>1&&pr.height>1){el.style.setProperty('--ld-part-flow-x',`${((st.x-st.originX)/100*pr.width).toFixed(3)}px`);el.style.setProperty('--ld-part-flow-y',`${((st.y-st.originY)/100*pr.height).toFixed(3)}px`);continue;}}el.style.removeProperty('--ld-part-flow-x');el.style.removeProperty('--ld-part-flow-y');}}}}
let builtInPartFlowOffsetRaf=0;
function activeBuiltInPartFlowSource(){return layoutEditorActive?{layoutPartStyle:layoutPartStyleDraft}:cfg;}
function scheduleBuiltInPartFlowOffsets(){if(builtInPartFlowOffsetRaf)return;builtInPartFlowOffsetRaf=requestAnimationFrame(()=>{builtInPartFlowOffsetRaf=0;applyBuiltInPartFlowOffsets(activeBuiltInPartFlowSource());});}
const LAYOUT_INSPECTOR_POS_KEY='libredisplay-layout-inspector-pos-v1';
const REMOTE_LAYOUT_INSPECTOR_POS_KEY='libredisplay-remote-layout-inspector-pos-v1';
function layoutInspectorPositionKey(){return remoteLayoutProxyActive?REMOTE_LAYOUT_INSPECTOR_POS_KEY:LAYOUT_INSPECTOR_POS_KEY;}
let layoutInspectorDragState=null;
function layoutInspectorClamp(left,top){const el=document.getElementById('layout-properties');if(!el)return {left:14,top:72};const rect=el.getBoundingClientRect(),pad=8;return {left:Math.max(pad,Math.min(innerWidth-rect.width-pad,Number(left)||pad)),top:Math.max(pad,Math.min(innerHeight-rect.height-pad,Number(top)||pad))};}
function setLayoutInspectorPosition(left,top,persist=false){const el=document.getElementById('layout-properties');if(!el)return;const p=layoutInspectorClamp(left,top);el.style.left=p.left+'px';el.style.top=p.top+'px';el.style.right='auto';el.style.bottom='auto';if(persist){const rect=el.getBoundingClientRect(),availX=Math.max(1,innerWidth-rect.width-16),availY=Math.max(1,innerHeight-rect.height-16);try{localStorage.setItem(layoutInspectorPositionKey(),JSON.stringify({x:Math.max(0,Math.min(1,(p.left-8)/availX)),y:Math.max(0,Math.min(1,(p.top-8)/availY))}));}catch{}}}
function restoreLayoutInspectorPosition(){const el=document.getElementById('layout-properties');if(!el)return;let saved=null;try{saved=JSON.parse(localStorage.getItem(layoutInspectorPositionKey())||'null');}catch{}if(saved&&Number.isFinite(Number(saved.x))&&Number.isFinite(Number(saved.y))){requestAnimationFrame(()=>{const rect=el.getBoundingClientRect(),availX=Math.max(1,innerWidth-rect.width-16),availY=Math.max(1,innerHeight-rect.height-16);setLayoutInspectorPosition(8+availX*Math.max(0,Math.min(1,Number(saved.x))),8+availY*Math.max(0,Math.min(1,Number(saved.y))),false);});}else{el.style.removeProperty('left');el.style.removeProperty('bottom');el.style.top=remoteLayoutProxyActive?'118px':'72px';el.style.right='14px';requestAnimationFrame(keepLayoutInspectorOnScreen);}}
function resetLayoutInspectorPosition(){try{localStorage.removeItem(layoutInspectorPositionKey());}catch{}restoreLayoutInspectorPosition();}
function keepLayoutInspectorOnScreen(){const el=document.getElementById('layout-properties');if(!(layoutEditorActive||remoteLayoutProxyActive)||!el?.classList.contains('show'))return;const r=el.getBoundingClientRect();setLayoutInspectorPosition(r.left,r.top,false);}
function toggleLayoutInspectorCollapse(){const el=document.getElementById('layout-properties'),btn=document.getElementById('layout-properties-collapse');if(!el)return;el.classList.toggle('collapsed');if(btn)btn.textContent=el.classList.contains('collapsed')?'+':'−';requestAnimationFrame(keepLayoutInspectorOnScreen);}
function initLayoutInspectorDrag(){const handle=document.getElementById('layout-properties-drag-handle');if(!handle||handle.dataset.dragBound==='1')return;handle.dataset.dragBound='1';handle.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('button,input,select,label'))return;const el=document.getElementById('layout-properties');if(!el)return;const r=el.getBoundingClientRect();layoutInspectorDragState={pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,left:r.left,top:r.top};el.classList.add('dragging');try{handle.setPointerCapture?.(e.pointerId);}catch{}e.preventDefault();});document.addEventListener('pointermove',e=>{const st=layoutInspectorDragState;if(!st||st.pointerId!==e.pointerId)return;setLayoutInspectorPosition(st.left+(e.clientX-st.startX),st.top+(e.clientY-st.startY),false);e.preventDefault();},{passive:false});const done=e=>{const st=layoutInspectorDragState;if(!st||st.pointerId!==e.pointerId)return;layoutInspectorDragState=null;document.getElementById('layout-properties')?.classList.remove('dragging');const r=document.getElementById('layout-properties')?.getBoundingClientRect();if(r)setLayoutInspectorPosition(r.left,r.top,true);};document.addEventListener('pointerup',done);document.addEventListener('pointercancel',done);}
let layoutEditorActive=false;
let layoutSessionViewport=null;
let layoutEditorDraft={};
let layoutEditorOriginal=null;
let layoutSelectedKey='';
let layoutSelectedKeys=[];
let layoutPointerState=null;
let layoutContentScaleDraft={};
let layoutElementStyleDraft={};
let layoutPartStyleDraft={};
let layoutSelectedPart='whole';
let layoutSelectedPartKeys=[];
let layoutScaleEditActive=false;
let layoutStyleEditField='';
let layoutPartFineEditField='';
let currentWeatherLayoutDraft='stacked',currentWeatherPartLayoutDraft={},currentWeatherPartPointerState=null;
let layoutUndoStack=[],layoutRedoStack=[];
function layoutHistorySnapshot(){return {layout:JSON.parse(JSON.stringify(layoutEditorDraft||{})),custom:JSON.parse(JSON.stringify(layoutCustomBlocksDraft||[])),contentScale:JSON.parse(JSON.stringify(layoutContentScaleDraft||{})),elementStyle:JSON.parse(JSON.stringify(layoutElementStyleDraft||{})),partStyle:JSON.parse(JSON.stringify(layoutPartStyleDraft||{})),currentWeatherLayout:currentWeatherLayoutDraft,currentWeatherPartLayout:JSON.parse(JSON.stringify(currentWeatherPartLayoutDraft||{})),selected:layoutSelectedKey,selectedKeys:[...layoutSelectedKeys],selectedPart:layoutSelectedPart,selectedParts:[...layoutSelectedPartKeys]};}
function updateLayoutHistoryButtons(){const u=document.getElementById('layout-undo'),r=document.getElementById('layout-redo');if(u)u.disabled=!layoutUndoStack.length;if(r)r.disabled=!layoutRedoStack.length;}
function pushLayoutHistory(){if(!layoutEditorActive)return;layoutUndoStack.push(layoutHistorySnapshot());if(layoutUndoStack.length>60)layoutUndoStack.shift();layoutRedoStack=[];updateLayoutHistoryButtons();}
function restoreLayoutHistorySnapshot(snap){if(!snap)return;layoutEditorDraft=JSON.parse(JSON.stringify(snap.layout||{}));layoutCustomBlocksDraft=JSON.parse(JSON.stringify(snap.custom||[]));layoutContentScaleDraft=JSON.parse(JSON.stringify(snap.contentScale||{}));layoutElementStyleDraft=JSON.parse(JSON.stringify(snap.elementStyle||{}));layoutPartStyleDraft=JSON.parse(JSON.stringify(snap.partStyle||{}));currentWeatherLayoutDraft=snap.currentWeatherLayout||cfg.currentWeatherLayout||'stacked';currentWeatherPartLayoutDraft=JSON.parse(JSON.stringify(snap.currentWeatherPartLayout||{}));syncPhysicalEditorEditsFromDraft();layoutSelectedKey=snap.selected||'';layoutSelectedKeys=Array.isArray(snap.selectedKeys)?snap.selectedKeys.filter(layoutSelectionKeyIsValid):(layoutSelectedKey?[layoutSelectedKey]:[]);if(layoutSelectedKey&&!layoutSelectedKeys.includes(layoutSelectedKey))layoutSelectedKeys.push(layoutSelectedKey);layoutSelectedPart=snap.selectedPart||'whole';layoutSelectedPartKeys=Array.isArray(snap.selectedParts)?snap.selectedParts.filter(x=>x&&x!=='whole'):(layoutSelectedPart&&layoutSelectedPart!=='whole'?[layoutSelectedPart]:[]);if(layoutSelectedPart!=='whole'&&!layoutSelectedPartKeys.includes(layoutSelectedPart))layoutSelectedPartKeys.push(layoutSelectedPart);cfg.layoutMode='custom';cfg.layoutBlocks=JSON.parse(JSON.stringify(layoutEditorDraft));renderCustomBlocks(layoutCustomBlocksDraft);for(const [key,r] of Object.entries(layoutEditorDraft))applyOneLayoutRect(key,r);applyLayoutEditorContentScalePreview();renderLayoutEditorBoxes();refreshToolbarCustomActions();refreshLayoutPartPicker();updateLayoutHistoryButtons();}
function undoLayoutEditor(){if(!layoutEditorActive||!layoutUndoStack.length)return;layoutRedoStack.push(layoutHistorySnapshot());restoreLayoutHistorySnapshot(layoutUndoStack.pop());}
function redoLayoutEditor(){if(!layoutEditorActive||!layoutRedoStack.length)return;layoutUndoStack.push(layoutHistorySnapshot());restoreLayoutHistorySnapshot(layoutRedoStack.pop());}
function clamp01(v){return Math.max(0,Math.min(1,Number(v)||0));}
function readLayoutViewport(){
  if(LAYOUT_PREVIEW_MODE){
    const params=LibreDisplayRuntime.getModule('bootstrap')?.PAGE_PARAMS;
    const forcedWidth=Math.round(Number(params?.get?.('targetWidth'))||0),forcedHeight=Math.round(Number(params?.get?.('targetHeight'))||0);
    if(forcedWidth>=480&&forcedHeight>=270&&forcedWidth<=7680&&forcedHeight<=4320)return {width:forcedWidth,height:forcedHeight};
  }
  const root=document.documentElement;
  return {width:Math.max(1,Math.round(root?.clientWidth||window.innerWidth||1)),height:Math.max(1,Math.round(root?.clientHeight||window.innerHeight||1))};
}
function layoutViewportSize(){
  if(layoutSessionViewport&&Number(layoutSessionViewport.width)>0&&Number(layoutSessionViewport.height)>0)return layoutSessionViewport;
  return readLayoutViewport();
}
function refreshLayoutSessionViewport(){layoutSessionViewport=readLayoutViewport();return layoutSessionViewport;}
function normalizedRectFromPx(r){
  const vp=layoutViewportSize();
  return {x:Number(r?.left||0)/vp.width,y:Number(r?.top||0)/vp.height,w:Number(r?.width||0)/vp.width,h:Number(r?.height||0)/vp.height};
}
function pxRectFromNormalized(r){
  const vp=layoutViewportSize();
  return {left:(Number(r?.x)||0)*vp.width,top:(Number(r?.y)||0)*vp.height,width:(Number(r?.w)||.25)*vp.width,height:(Number(r?.h)||.15)*vp.height};
}
function validLayoutRect(r){return r&&[r.x,r.y,r.w,r.h].every(v=>Number.isFinite(Number(v)))&&Number(r.w)>0&&Number(r.h)>0;}
function validStoredLayoutRect(r){
  if(!validLayoutRect(r))return false;
  const x=Number(r.x),y=Number(r.y),w=Number(r.w),h=Number(r.h),eps=.000001;
  return x>=-eps&&y>=-eps&&w<=1+eps&&h<=1+eps&&x+w<=1+eps&&y+h<=1+eps;
}
function cloneLayoutRect(r){return {x:Number(r.x),y:Number(r.y),w:Number(r.w),h:Number(r.h)};}
function sanitizeLayoutRect(key,r){
  const def=LAYOUT_BLOCK_DEFS[key],vp=layoutViewportSize();
  if(!def)return r;
  let px=pxRectFromNormalized(r||{});
  px.width=Math.max(def.minW,Math.min(vp.width,px.width));
  px.height=Math.max(def.minH,Math.min(vp.height,px.height));
  px.left=Math.max(0,Math.min(vp.width-px.width,px.left));
  px.top=Math.max(0,Math.min(vp.height-px.height,px.top));
  return normalizedRectFromPx(px);
}
function layoutRectForDisplay(key,r){
  if(validStoredLayoutRect(r))return cloneLayoutRect(r);
  if(validLayoutRect(r))return sanitizeLayoutRect(key,r);
  return null;
}
function clearCustomLayoutStyles(){
  document.body.classList.remove('custom-layout');
  for(const def of Object.values(LAYOUT_BLOCK_DEFS)){
    const el=document.querySelector(def.selector);if(!el)continue;
    for(const prop of ['position','left','top','width','height','right','bottom'])el.style.removeProperty(prop);
  }
  for(const sel of ['#wx-left','#wx-right']){
    const el=document.querySelector(sel);if(!el)continue;
    for(const prop of ['position','left','top','width','height','right','bottom'])el.style.removeProperty(prop);
  }
  const legend=document.getElementById('calendar-legend');
  if(legend){for(const p of ['left','top','right','width'])legend.style.removeProperty(p);}
}
function applyOneLayoutRect(key,r){
  const def=LAYOUT_BLOCK_DEFS[key],el=def?document.querySelector(def.selector):null,clean=def?layoutRectForDisplay(key,r):null;if(!def||!el||!clean)return;
  const px=pxRectFromNormalized(clean);
  el.style.position='fixed';
  el.style.left=px.left.toFixed(1)+'px';
  el.style.top=px.top.toFixed(1)+'px';
  el.style.width=px.width.toFixed(1)+'px';
  el.style.height=px.height.toFixed(1)+'px';
  el.style.right='auto';el.style.bottom='auto';
  if(key==='calendar'){
    const legend=document.getElementById('calendar-legend');
    if(legend){legend.style.left=px.left.toFixed(1)+'px';legend.style.top=(px.top+px.height+3).toFixed(1)+'px';legend.style.right='auto';legend.style.width=px.width.toFixed(1)+'px';}
  }
}
function applyCustomLayout(source=cfg){
  const custom=source?.layoutMode==='custom'&&source.layoutBlocks&&Object.keys(source.layoutBlocks).length;
  if(!custom){clearCustomLayoutStyles();clearBuiltInLayoutAutoFit();return;}
  document.body.classList.add('custom-layout');
  for(const key of Object.keys(LAYOUT_BLOCK_DEFS)){
    const r=source.layoutBlocks[key];if(validLayoutRect(r))applyOneLayoutRect(key,r);
  }
  bindBuiltInLayoutAutoFitObserver();scheduleBuiltInLayoutAutoFit();
}
function applyBuiltInElementStyles(source=cfg){const styles=source?.layoutElementStyle&&typeof source.layoutElementStyle==='object'?source.layoutElementStyle:{};for(const [key,def] of Object.entries(LAYOUT_BLOCK_DEFS)){const el=document.querySelector(def.selector);if(!el)continue;const st=styles[key]||{};applyElementInspectorStyle(el,st);el.style.opacity=String(Math.min(1,Math.max(.2,(Number(st.opacity)||100)/100)));if(st.fitContent===false&&Number.isFinite(Number(st.frozenFit))){const fit=Math.min(1,Math.max(.15,Number(st.frozenFit)));el.style.setProperty(`--ld-layout-fit-${key}`,fit.toFixed(4));}}}
let builtInLayoutAutoFitRaf=0;
let builtInLayoutAutoFitDeferredTimer=0;
let builtInLayoutAutoFitIdleHandle=0;
let builtInLayoutAutoFitObserver=null;
let builtInLayoutAutoFitResizeObserver=null;
let builtInLayoutAutoFitSuspended=false;
let builtInLayoutAutoFitProcessing=false;
const builtInLayoutAutoFitPending=new Set();
const builtInLayoutAutoFitQueue=[];
let builtInLayoutAutoFitBatchWorkMs=0;
let builtInLayoutAutoFitStats={runs:0,totalMs:0,maxMs:0,lastMs:0,lastAt:0,skippedClockText:0,fastSkips:0,resizeSkips:0,idleSchedules:0,keys:{}};
const builtInLayoutObservedBoxes=new Map();
const BUILTIN_LAYOUT_AUTOFIT_KEYS=['calendar','current','clock','details','daily','hourly'];
const BUILTIN_LAYOUT_PART_FIT_SELECTORS={
  current:{locationLabel:'.wx-location',temperature:'.wx-temp',icon:'.wx-icon-big',condition:'.wx-cond',feelsLike:'.wx-feels',moonSummary:'.wx-moon-info',moonIcon:'.wx-moon-mini',moonIllumination:'.wx-moon-pct',moonPhase:'.wx-moon-phase-name',moonEvent:'.wx-moon-next'},
  clock:{time:'.clock-time',seconds:'.clock-sec',date:'.clock-date'},
  details:{icon:'.wd-icon',label:'.wd-label',value:'.wd-val'},
  daily:{day:'.fc-day-name',icon:'.fc-icon',precip:'.fc-rain',temperature:'.fc-hi,.fc-lo',highTemperature:'.fc-hi',lowTemperature:'.fc-lo'},
  hourly:{time:'.hr-time',icon:'.hr-icon',metrics:'.hr-meta .hr-metric',temperature:'.hr-temp',precip:'.hr-rain',wind:'.hr-wind'}
};
function builtInLayoutAutoFitElement(key){return key==='calendar'?document.getElementById('top-strip'):key==='current'?document.querySelector('.wx-main'):key==='clock'?document.getElementById('clock-block'):key==='details'?document.querySelector('.wx-details'):key==='daily'?document.getElementById('wx-forecast'):key==='hourly'?document.getElementById('wx-hourly-block'):null;}
function withNeutralizedBuiltInPartScale(key,measure,source=cfg){
  const root=builtInLayoutAutoFitElement(key),selectors=BUILTIN_LAYOUT_PART_FIT_SELECTORS[key],styles=source?.layoutPartStyle?.[key];
  if(!root||!selectors||!styles||typeof styles!=='object')return measure();
  const nodes=new Set();for(const [part,raw] of Object.entries(styles)){const selector=selectors[part],scale=normalizePartStyleValue(raw).scale;if(!selector||Math.abs(scale-100)<.0001)continue;try{for(const el of root.querySelectorAll(selector))nodes.add(el);}catch{}}
  if(!nodes.size)return measure();const prior=[];try{for(const el of nodes){prior.push([el,el.style.getPropertyValue('scale'),el.style.getPropertyPriority('scale')]);el.style.setProperty('scale','1','important');}return measure();}finally{for(const [el,value,priority] of prior){if(value)el.style.setProperty('scale',value,priority);else el.style.removeProperty('scale');}}
}
function builtInLayoutAutoFitKeyForNode(node){const el=node instanceof Element?node:node?.parentElement;if(!el)return '';if(el.closest('#top-strip'))return 'calendar';if(el.closest('.wx-main'))return 'current';if(el.closest('#clock-block'))return 'clock';if(el.closest('.wx-details'))return 'details';if(el.closest('#wx-forecast'))return 'daily';if(el.closest('#wx-hourly-block'))return 'hourly';return '';}
function builtInLayoutAutoFitSnapshot(){return {runs:builtInLayoutAutoFitStats.runs,totalMs:Number(builtInLayoutAutoFitStats.totalMs.toFixed(1)),maxMs:Number(builtInLayoutAutoFitStats.maxMs.toFixed(1)),lastMs:Number(builtInLayoutAutoFitStats.lastMs.toFixed(1)),lastAt:builtInLayoutAutoFitStats.lastAt,skippedClockText:builtInLayoutAutoFitStats.skippedClockText,fastSkips:builtInLayoutAutoFitStats.fastSkips,resizeSkips:builtInLayoutAutoFitStats.resizeSkips,idleSchedules:builtInLayoutAutoFitStats.idleSchedules,suspended:builtInLayoutAutoFitSuspended,processing:builtInLayoutAutoFitProcessing,deferredPending:!!builtInLayoutAutoFitDeferredTimer,idlePending:!!builtInLayoutAutoFitIdleHandle,pending:[...builtInLayoutAutoFitQueue,...builtInLayoutAutoFitPending],keys:Object.fromEntries(Object.entries(builtInLayoutAutoFitStats.keys).map(([key,value])=>[key,{runs:value.runs,totalMs:Number(value.totalMs.toFixed(1)),maxMs:Number(value.maxMs.toFixed(1))}]))};}
function setBuiltInLayoutAutoFitSuspended(value,options={}){const next=!!value;if(next===builtInLayoutAutoFitSuspended)return next;builtInLayoutAutoFitSuspended=next;if(!next&&options.reschedule!==false&&document.body.classList.contains('custom-layout'))scheduleBuiltInLayoutAutoFit();return next;}
function clearBuiltInLayoutAutoFit(){
  if(builtInPartFlowOffsetRaf){cancelAnimationFrame(builtInPartFlowOffsetRaf);builtInPartFlowOffsetRaf=0;}if(builtInLayoutAutoFitRaf){cancelAnimationFrame(builtInLayoutAutoFitRaf);builtInLayoutAutoFitRaf=0;}if(builtInLayoutAutoFitDeferredTimer){clearTimeout(builtInLayoutAutoFitDeferredTimer);builtInLayoutAutoFitDeferredTimer=0;}if(builtInLayoutAutoFitIdleHandle&&typeof cancelIdleCallback==='function')cancelIdleCallback(builtInLayoutAutoFitIdleHandle);builtInLayoutAutoFitIdleHandle=0;builtInLayoutAutoFitPending.clear();builtInLayoutAutoFitQueue.length=0;builtInLayoutAutoFitBatchWorkMs=0;builtInLayoutAutoFitProcessing=false;
  const calendar=document.getElementById('top-strip'),current=document.querySelector('.wx-main'),clock=document.getElementById('clock-block'),details=document.querySelector('.wx-details'),daily=document.getElementById('wx-forecast'),hourly=document.getElementById('wx-hourly-block');
  calendar?.style.removeProperty('--ld-layout-calendar-row');calendar?.style.removeProperty('--ld-layout-fit-calendar');
  current?.style.removeProperty('--ld-layout-fit-current');clock?.style.removeProperty('--ld-layout-fit-clock');details?.style.removeProperty('--ld-layout-fit-details');
  daily?.style.removeProperty('--ld-layout-fit-daily');hourly?.style.removeProperty('--ld-layout-fit-hourly');
}
function clampLayoutFit(v){return Math.max(.46,Math.min(1,Number.isFinite(v)?v:1));}
function calendarFitScale(el){
  if(!el||el.clientWidth<2||el.clientHeight<2)return 1;
  const items=[...el.querySelectorAll(':scope > .day-col')];if(!items.length)return 1;
  const css=getComputedStyle(el),cols=Math.max(1,String(css.gridTemplateColumns||'').split(/\s+/).filter(Boolean).length),rows=Math.max(1,Math.ceil(items.length/cols)),rowGap=Math.max(0,parseFloat(css.rowGap)||0),padTop=Math.max(0,parseFloat(css.paddingTop)||0),padBottom=Math.max(0,parseFloat(css.paddingBottom)||0);
  const base=Math.max(1,parseFloat(css.getPropertyValue('--ld-layout-calendar-row-base'))||150),usableH=Math.max(1,el.clientHeight-padTop-padBottom-rowGap*(rows-1)),rowHeight=Math.max(22,Math.min(base,usableH/rows));
  // Calendar typography never auto-shrinks. The computed row is only a minimum:
  // wrapped events increase the row's max-content height and naturally push
  // following events (and later calendar rows) down while #top-strip handles overflow.
  el.style.setProperty('--ld-layout-calendar-row',rowHeight.toFixed(2)+'px');
  return 1;
}
function forecastFitScale(block,gridSelector,itemSelector){
  if(!block||block.clientWidth<2||block.clientHeight<2)return 1;
  const grid=gridSelector?block.querySelector(gridSelector):block;if(!grid)return 1;
  const items=[...grid.querySelectorAll(itemSelector)];if(!items.length)return 1;
  let ratio=Math.min(1,(block.clientHeight-2)/Math.max(1,grid.scrollHeight));
  for(const item of items){ratio=Math.min(ratio,(item.clientWidth-2)/Math.max(1,item.scrollWidth),(block.clientHeight-2)/Math.max(1,item.scrollHeight));}
  return clampLayoutFit(ratio);
}
function currentWeatherFitScale(el){
  if(!el||el.clientWidth<2||el.clientHeight<2)return 1;
  const kids=[...el.children].filter(x=>x instanceof HTMLElement&&getComputedStyle(x).display!=='none');if(!kids.length)return 1;
  const needW=Math.max(1,el.scrollWidth,...kids.map(x=>Math.max(x.scrollWidth,x.getBoundingClientRect().width)));
  const needH=Math.max(1,el.scrollHeight);
  return clampLayoutFit(Math.min((el.clientWidth-2)/needW,(el.clientHeight-2)/needH));
}
function clockFitScale(el){
  if(!el||el.clientWidth<2||el.clientHeight<2)return 1;
  const kids=[...el.children].filter(x=>x instanceof HTMLElement);if(!kids.length)return 1;
  const needW=Math.max(1,...kids.map(x=>{const zoom=parseFloat(getComputedStyle(x).zoom)||1;return Math.max(x.scrollWidth*zoom,x.getBoundingClientRect().width);}));
  const needH=Math.max(1,el.scrollHeight);
  return clampLayoutFit(Math.min((el.clientWidth-2)/needW,(el.clientHeight-2)/needH));
}
function syncWeatherDetailsArrangeGrid(el){
  if(!el)return 0;
  const count=el.querySelectorAll(':scope > .wx-detail').length;if(!count)return 0;
  const cols=weatherDetailColumnCount(count),value=`repeat(${cols},minmax(0,1fr))`;
  if(el.style.gridTemplateColumns!==value)el.style.gridTemplateColumns=value;
  return cols;
}
function weatherDetailsFitScale(el){
  if(!el||el.clientWidth<2||el.clientHeight<2)return 1;
  const cells=[...el.querySelectorAll(':scope > .wx-detail')];if(!cells.length)return 1;
  let ratio=1;
  for(const cell of cells){
    const cw=Math.max(1,cell.clientWidth-2),ch=Math.max(1,cell.clientHeight-1),sw=Math.max(1,cell.scrollWidth),sh=Math.max(1,cell.scrollHeight);
    ratio=Math.min(ratio,cw/sw,ch/sh);
  }
  ratio=Math.min(ratio,(el.clientHeight-2)/Math.max(1,el.scrollHeight));
  return clampLayoutFit(ratio);
}
function weatherDetailsRequiredWidth(el){
  if(!el)return 0;
  const cells=[...el.querySelectorAll(':scope > .wx-detail')].filter(cell=>getComputedStyle(cell).display!=='none');if(!cells.length)return 0;
  const prior=el.style.getPropertyValue('--ld-layout-fit-details');el.style.setProperty('--ld-layout-fit-details','1');
  const cols=weatherDetailColumnCount(cells.length),widths=Array.from({length:cols},()=>0);
  for(let i=0;i<cells.length;i++){
    const cell=cells[i],children=[...cell.children].filter(node=>node instanceof HTMLElement&&getComputedStyle(node).display!=='none'),need=Math.max(cell.scrollWidth,...children.map(node=>node.scrollWidth||node.getBoundingClientRect().width),1);
    widths[i%cols]=Math.max(widths[i%cols],need);
  }
  const cs=getComputedStyle(el),chrome=(parseFloat(cs.paddingLeft)||0)+(parseFloat(cs.paddingRight)||0)+(parseFloat(cs.borderLeftWidth)||0)+(parseFloat(cs.borderRightWidth)||0),required=Math.ceil(Math.max(...widths,1)*cols+chrome+Math.max(0,cols-1)*4+8);
  if(prior)el.style.setProperty('--ld-layout-fit-details',prior);else el.style.removeProperty('--ld-layout-fit-details');
  return Math.max(LAYOUT_BLOCK_DEFS.details.minW,required);
}
function ensureWeatherDetailsContentBoundary(el=document.querySelector('.wx-details')){
  if(!el||getComputedStyle(el).display==='none'||!document.body.classList.contains('custom-layout'))return null;
  const vp=layoutViewportSize(),r=el.getBoundingClientRect();if(r.width<2||r.height<2)return null;
  const required=Math.min(vp.width,weatherDetailsRequiredWidth(el)||r.width),flowSource=layoutEditorActive?{layoutPartStyle:layoutPartStyleDraft}:cfg,hasFreeParts=builtInPartFreeModeActive('details',flowSource);
  // Saved Arrange rectangles are authoritative in normal display mode. Earlier
  // AQI fitting changed the live outer rectangle after weather rendered, so the
  // kiosk could overlap neighboring blocks even though Arrange still showed the
  // saved geometry. Only Arrange may grow the draft boundary, where that growth
  // is visible to the user and can be persisted. Free internal-part layouts are
  // never auto-resized because their geometry is explicitly user-controlled.
  if(!layoutEditorActive||hasFreeParts)return {left:r.left,width:r.width,right:r.right,required,changed:false,constrained:required>r.width+.5};
  const width=Math.min(vp.width,Math.max(r.width,required)),left=Math.max(0,Math.min(vp.width-width,r.left)),changed=Math.abs(width-r.width)>.5||Math.abs(left-r.left)>.5;
  if(changed){el.style.left=left.toFixed(1)+'px';el.style.width=width.toFixed(1)+'px';if(layoutEditorDraft?.details){layoutEditorDraft.details=normalizedRectFromPx({left,top:r.top,width,height:r.height});renderLayoutEditorBoxes();}}
  return {left,width,right:left+width,required,changed,constrained:false};
}
function resetBuiltInLayoutFitForKey(key){const el=builtInLayoutAutoFitElement(key);if(!el)return null;if(key==='calendar'){el.style.setProperty('--ld-layout-fit-calendar','1');el.style.removeProperty('--ld-layout-calendar-row');}else el.style.setProperty(`--ld-layout-fit-${key}`,'1');return el;}
function builtInLayoutFitFastPath(key,el){if(!el||key==='calendar'||layoutEditorActive||!layoutFrameFitContentEnabled(key))return false;const raw=parseFloat(el.style.getPropertyValue(`--ld-layout-fit-${key}`)||'1');if(!Number.isFinite(raw)||raw<.999)return false;const fits=(node)=>!node||((node.scrollWidth||0)<=Math.ceil((node.clientWidth||0)+1)&&(node.scrollHeight||0)<=Math.ceil((node.clientHeight||0)+1));if(!fits(el))return false;if(key==='daily')return [...el.querySelectorAll(':scope > .fc-col')].every(fits);if(key==='hourly')return [...el.querySelectorAll('.wx-hourly > .hr-col')].every(fits);if(key==='details')return [...el.querySelectorAll(':scope > .wx-detail')].every(fits);return true;}
function builtInPartFreeModeActive(key,source=cfg){const rows=source?.layoutPartStyle?.[key];if(!rows||typeof rows!=='object')return false;return (LAYOUT_PART_DEFS[key]||[]).some(def=>def.movable!==false&&normalizePartStyleValue(rows?.[def.key]||{}).mode==='free');}
function measureBuiltInLayoutFitForKey(key,el){if(!el)return 1;if(!layoutFrameFitContentEnabled(key))return 1;if(builtInPartFreeModeActive(key))return 1;if(key==='current'&&(cfg.currentWeatherLayout==='free'||el.dataset?.weatherLayout==='free'))return 1;const measure=()=>{if(key==='calendar')return calendarFitScale(el);if(key==='current')return currentWeatherFitScale(el);if(key==='clock')return clockFitScale(el);if(key==='details')return weatherDetailsFitScale(el);if(key==='daily')return forecastFitScale(el,null,':scope > .fc-col');if(key==='hourly')return forecastFitScale(el,'.wx-hourly',':scope > .hr-col');return 1;};return withNeutralizedBuiltInPartScale(key,measure);}
function updateBuiltInLayoutAutoFit(){
  builtInLayoutAutoFitRaf=0;if(builtInLayoutAutoFitProcessing)return;builtInLayoutAutoFitProcessing=true;
  try{
    if(!document.body.classList.contains('custom-layout')){clearBuiltInLayoutAutoFit();return;}
    if(builtInLayoutAutoFitSuspended)return;
    if(!builtInLayoutAutoFitQueue.length){const keys=builtInLayoutAutoFitPending.size?[...builtInLayoutAutoFitPending]:BUILTIN_LAYOUT_AUTOFIT_KEYS.slice();builtInLayoutAutoFitPending.clear();const details=keys.includes('details')?builtInLayoutAutoFitElement('details'):null;if(details)syncWeatherDetailsArrangeGrid(details);builtInLayoutAutoFitQueue.push(...keys);builtInLayoutAutoFitBatchWorkMs=0;}
    const key=builtInLayoutAutoFitQueue.shift();if(!key)return;
    const started=performance.now(),existing=builtInLayoutAutoFitElement(key);if(existing&&!layoutFrameFitContentEnabled(key)){const frozen=layoutEditorActive?layoutElementStyleDraft?.[key]?.frozenFit:cfg.layoutElementStyle?.[key]?.frozenFit;if(Number.isFinite(Number(frozen)))existing.style.setProperty(`--ld-layout-fit-${key}`,Math.min(1,Math.max(.15,Number(frozen))).toFixed(4));builtInLayoutAutoFitStats.fastSkips++;return;}const fast=builtInLayoutFitFastPath(key,existing),el=fast?existing:resetBuiltInLayoutFitForKey(key);
    if(fast){builtInLayoutAutoFitStats.fastSkips++;const stats=builtInLayoutAutoFitStats.keys[key]||(builtInLayoutAutoFitStats.keys[key]={runs:0,totalMs:0,maxMs:0});stats.runs++;}
    else if(el){const keyStarted=performance.now(),scale=measureBuiltInLayoutFitForKey(key,el),prop=`--ld-layout-fit-${key}`,next=scale.toFixed(4);if(el.style.getPropertyValue(prop)!==next)el.style.setProperty(prop,next);const elapsed=performance.now()-keyStarted,stats=builtInLayoutAutoFitStats.keys[key]||(builtInLayoutAutoFitStats.keys[key]={runs:0,totalMs:0,maxMs:0});stats.runs++;stats.totalMs+=elapsed;stats.maxMs=Math.max(stats.maxMs,elapsed);}
    builtInLayoutAutoFitBatchWorkMs+=performance.now()-started;
    if(!builtInLayoutAutoFitQueue.length){const elapsed=builtInLayoutAutoFitBatchWorkMs;builtInLayoutAutoFitStats.runs++;builtInLayoutAutoFitStats.totalMs+=elapsed;builtInLayoutAutoFitStats.maxMs=Math.max(builtInLayoutAutoFitStats.maxMs,elapsed);builtInLayoutAutoFitStats.lastMs=elapsed;builtInLayoutAutoFitStats.lastAt=Date.now();builtInLayoutAutoFitBatchWorkMs=0;}
  }finally{builtInLayoutAutoFitProcessing=false;if(!builtInLayoutAutoFitSuspended&&(builtInLayoutAutoFitQueue.length||builtInLayoutAutoFitPending.size))startBuiltInLayoutAutoFit();}
}
function queueBuiltInLayoutAutoFitKeys(keys){const list=Array.isArray(keys)?keys:[keys];for(const key of list){if(BUILTIN_LAYOUT_AUTOFIT_KEYS.includes(key))builtInLayoutAutoFitPending.add(key);}if(!keys)for(const key of BUILTIN_LAYOUT_AUTOFIT_KEYS)builtInLayoutAutoFitPending.add(key);}
function startBuiltInLayoutAutoFit(){if(builtInLayoutAutoFitSuspended||builtInLayoutAutoFitRaf||builtInLayoutAutoFitIdleHandle||builtInLayoutAutoFitProcessing)return;const launch=()=>{builtInLayoutAutoFitIdleHandle=0;if(!builtInLayoutAutoFitSuspended&&!builtInLayoutAutoFitRaf&&!builtInLayoutAutoFitProcessing)builtInLayoutAutoFitRaf=requestAnimationFrame(updateBuiltInLayoutAutoFit);};if(!layoutEditorActive&&typeof requestIdleCallback==='function'){builtInLayoutAutoFitStats.idleSchedules++;builtInLayoutAutoFitIdleHandle=requestIdleCallback(launch,{timeout:performanceApi.frontendCapabilities().pi4Class?2800:1600});}else launch();}
function scheduleBuiltInLayoutAutoFit(keys){
  queueBuiltInLayoutAutoFitKeys(keys);if(builtInLayoutAutoFitDeferredTimer){clearTimeout(builtInLayoutAutoFitDeferredTimer);builtInLayoutAutoFitDeferredTimer=0;}startBuiltInLayoutAutoFit();
}
function scheduleBuiltInLayoutAutoFitDeferred(keys,delay=96){
  queueBuiltInLayoutAutoFitKeys(keys);if(builtInLayoutAutoFitSuspended)return;if(builtInLayoutAutoFitDeferredTimer)clearTimeout(builtInLayoutAutoFitDeferredTimer);builtInLayoutAutoFitDeferredTimer=setTimeout(()=>{builtInLayoutAutoFitDeferredTimer=0;startBuiltInLayoutAutoFit();},Math.max(40,Number(delay)||96));
}
function bindBuiltInLayoutAutoFitObserver(){
  const targets=BUILTIN_LAYOUT_AUTOFIT_KEYS.map(key=>builtInLayoutAutoFitElement(key)).filter(Boolean);
  if(!builtInLayoutAutoFitObserver){builtInLayoutAutoFitObserver=new MutationObserver(records=>{const keys=new Set();for(const record of records){const key=builtInLayoutAutoFitKeyForNode(record.target);if(!key)continue;const el=record.target instanceof Element?record.target:record.target?.parentElement;if(key==='clock'&&el?.closest('#clock-sec'))continue;if(key==='clock'&&!layoutEditorActive&&el?.closest('.clock-time')){builtInLayoutAutoFitStats.skippedClockText++;continue;}keys.add(key);}if(keys.size){scheduleBuiltInPartFlowOffsets();scheduleBuiltInLayoutAutoFitDeferred([...keys],layoutEditorActive?96:(performanceApi.frontendCapabilities().pi4Class?700:220));}});for(const el of targets)builtInLayoutAutoFitObserver.observe(el,{subtree:true,childList:true,characterData:true});}
  if(!builtInLayoutAutoFitResizeObserver&&typeof ResizeObserver==='function'){builtInLayoutAutoFitResizeObserver=new ResizeObserver(entries=>{const keys=new Set();for(const entry of entries){const key=builtInLayoutAutoFitKeyForNode(entry.target);if(!key)continue;const box=entry.contentRect||entry.target.getBoundingClientRect(),sig=`${Math.round((box.width||0)*2)/2}x${Math.round((box.height||0)*2)/2}`,prior=builtInLayoutObservedBoxes.get(key);if(prior===sig){builtInLayoutAutoFitStats.resizeSkips++;continue;}builtInLayoutObservedBoxes.set(key,sig);keys.add(key);}if(keys.size){scheduleBuiltInPartFlowOffsets();scheduleBuiltInLayoutAutoFitDeferred([...keys],layoutEditorActive?120:(performanceApi.frontendCapabilities().pi4Class?900:360));}});for(const el of targets)builtInLayoutAutoFitResizeObserver.observe(el);}
}
function updateLayoutModeStatus(source=cfg){
  const el=document.getElementById('layout-mode-status');if(!el)return;
  const custom=source?.layoutMode==='custom'&&source.layoutBlocks&&Object.keys(source.layoutBlocks).length;
  const added=(source?.customBlocks||cfg.customBlocks||[]).length;el.textContent=(custom?'Layout: custom arrangement saved · 7 built-in blocks':'Layout: default locked arrangement · 7 built-in blocks')+(added?` · ${added} added block${added===1?'':'s'}`:'');
}
function layoutVisualRect(key,el){
  const r=el?.getBoundingClientRect?.();
  if(r&&r.width>=2&&r.height>=2)return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,x:r.left,y:r.top,width:r.width,height:r.height};
  if(!el)return null;
  const cs=getComputedStyle(el),vp=layoutViewportSize();
  const left=Number.parseFloat(cs.left),right=Number.parseFloat(cs.right),top=Number.parseFloat(cs.top),bottom=Number.parseFloat(cs.bottom);
  if(cs.position==='fixed'&&[left,right,top,bottom].every(Number.isFinite)){
    const width=Math.max(0,vp.width-left-right),height=Math.max(0,vp.height-top-bottom);
    if(width>=2&&height>=2)return {left,top,right:left+width,bottom:top+height,x:left,y:top,width,height};
  }
  return null;
}
function gridTrackPixels(el){
  const raw=getComputedStyle(el||document.documentElement).gridTemplateColumns||'';
  return raw.split(/\s+/).map(v=>Number.parseFloat(v)).filter(Number.isFinite);
}
function defaultFineBlockFallback(key){
  const vp=layoutViewportSize(),leftEl=document.getElementById('wx-left'),rightEl=document.getElementById('wx-right');
  const left=leftEl?.getBoundingClientRect(),right=rightEl?.getBoundingClientRect(),ui=uiCfg();
  const side=Number(ui.sidePaddingPx)||28,calH=Number(ui.calendarBandHeight)||150,bottomH=Number(ui.bottomPanelHeight)||330,leftW=Math.min(vp.width-side*2,Number(ui.leftPanelWidth)||470),gap=22;
  const bottomTop=Math.max(calH+20,vp.height-bottomH),rightLeft=Math.min(vp.width-side,side+leftW+gap),rightWidth=Math.max(280,vp.width-rightLeft-side),rowGap=Math.max(4,Number(ui.forecastRowGapPx)||18),rightRowH=Math.max(80,(bottomH-24-rowGap)/2);
  if(key==='calendar')return {left:0,top:0,width:vp.width,height:calH};
  if(left&&left.width>10){
    if(key==='current'){
      const r=document.querySelector('.wx-main')?.getBoundingClientRect();
      return r&&r.width>10&&r.height>10?{left:r.left,top:r.top,width:r.width,height:r.height}:{left:left.left,top:left.top,width:Math.min(180,left.width),height:Math.max(120,left.height-96)};
    }
    if(key==='clock'){
      const r=document.getElementById('clock-block')?.getBoundingClientRect();
      return r&&r.width>10&&r.height>10?{left:r.left,top:r.top,width:r.width,height:r.height}:{left:left.left+200,top:left.top,width:Math.max(190,left.width-200),height:Math.max(105,left.height-96)};
    }
    if(key==='details'){
      const r=document.querySelector('.wx-details')?.getBoundingClientRect();
      return r&&r.width>10&&r.height>10?{left:r.left,top:r.top,width:r.width,height:r.height}:{left:left.left,top:Math.max(left.top,left.bottom-76),width:left.width,height:76};
    }
  }
  if(key==='current')return {left:side,top:bottomTop,width:Math.min(180,leftW*.40),height:Math.max(120,bottomH-104)};
  if(key==='clock')return {left:side+Math.min(200,leftW*.43),top:bottomTop,width:Math.max(190,leftW-Math.min(200,leftW*.43)),height:Math.max(105,bottomH-104)};
  if(key==='details')return {left:side,top:Math.max(bottomTop,vp.height-92),width:leftW,height:68};
  if(right&&right.width>10){
    const d=document.getElementById('wx-forecast')?.getBoundingClientRect(),h=document.getElementById('wx-hourly-block')?.getBoundingClientRect();
    if(key==='daily'&&d&&d.width>10&&d.height>10)return {left:d.left,top:d.top,width:d.width,height:d.height};
    if(key==='hourly'&&h&&h.width>10&&h.height>10)return {left:h.left,top:h.top,width:h.width,height:h.height};
  }
  if(key==='daily')return {left:rightLeft,top:bottomTop,width:Math.min(rightWidth,vp.width-rightLeft),height:rightRowH};
  if(key==='hourly')return {left:rightLeft,top:Math.min(vp.height-rightRowH,bottomTop+rightRowH+rowGap),width:Math.min(rightWidth,vp.width-rightLeft),height:rightRowH};
  if(key==='alerts'){
    const top=calH+(ui.calendarLegend?36:14),bottom=bottomH+30;
    return {left:side,top,width:Math.max(360,vp.width-side*2),height:Math.max(110,vp.height-top-bottom)};
  }
  return null;
}
function measureDefaultLayoutRects(){
  const wasCustom=document.body.classList.contains('custom-layout'),saved={},hostSaved={};
  for(const [key,def] of Object.entries(LAYOUT_BLOCK_DEFS)){const el=document.querySelector(def.selector);if(el)saved[key]=el.getAttribute('style');}
  for(const sel of ['#wx-left','#wx-right','#bottom']){const el=document.querySelector(sel);if(el)hostSaved[sel]=el.getAttribute('style');}
  const legend=document.getElementById('calendar-legend'),legendStyle=legend?.getAttribute('style');
  document.body.classList.remove('custom-layout');
  for(const def of Object.values(LAYOUT_BLOCK_DEFS)){
    const el=document.querySelector(def.selector);if(!el)continue;
    for(const prop of ['position','left','top','width','height','right','bottom'])el.style.removeProperty(prop);
  }
  for(const sel of ['#wx-left','#wx-right','#bottom']){
    const el=document.querySelector(sel);if(!el)continue;
    for(const prop of ['position','left','top','width','height','right','bottom'])el.style.removeProperty(prop);
  }
  void document.documentElement.offsetHeight;
  const out={};
  for(const [key,def] of Object.entries(LAYOUT_BLOCK_DEFS)){
    const el=document.querySelector(def.selector);if(!el)continue;
    const rect=layoutVisualRect(key,el)||defaultFineBlockFallback(key);
    if(rect&&rect.width>1&&rect.height>1)out[key]=sanitizeLayoutRect(key,normalizedRectFromPx(rect));
  }
  for(const [key,style] of Object.entries(saved)){const el=document.querySelector(LAYOUT_BLOCK_DEFS[key].selector);if(!el)continue;if(style==null)el.removeAttribute('style');else el.setAttribute('style',style);}
  for(const [sel,style] of Object.entries(hostSaved)){const el=document.querySelector(sel);if(!el)continue;if(style==null)el.removeAttribute('style');else el.setAttribute('style',style);}
  if(legend){if(legendStyle==null)legend.removeAttribute('style');else legend.setAttribute('style',legendStyle);}
  if(wasCustom)document.body.classList.add('custom-layout');
  if(cfg.layoutMode==='custom')applyCustomLayout(cfg);
  for(const key of Object.keys(LAYOUT_BLOCK_DEFS)){
    if(validStoredLayoutRect(out[key]))continue;
    const fallback=defaultFineBlockFallback(key);
    if(fallback)out[key]=sanitizeLayoutRect(key,normalizedRectFromPx(fallback));
  }
  return out;
}
function ensureLayoutDraft(){
  const saved=cfg.layoutMode==='custom'&&cfg.layoutBlocks&&Object.keys(cfg.layoutBlocks).length?cfg.layoutBlocks:null;
  const defaults=!saved||Object.keys(LAYOUT_BLOCK_DEFS).some(key=>!validStoredLayoutRect(saved[key]))?measureDefaultLayoutRects():{};
  if(!saved)return defaults;
  const out={};
  for(const key of Object.keys(LAYOUT_BLOCK_DEFS)){
    const saved=cfg.layoutBlocks[key];
    if(validStoredLayoutRect(saved)){out[key]=cloneLayoutRect(saved);continue;}
    if(validStoredLayoutRect(defaults[key])){out[key]=cloneLayoutRect(defaults[key]);continue;}
    const fallback=defaultFineBlockFallback(key);
    if(fallback)out[key]=sanitizeLayoutRect(key,normalizedRectFromPx(fallback));
  }
  return out;
}
function layoutSnapPx(v){
  const grid=Math.max(4,Number(cfg.layoutGridPx)||20);
  return cfg.layoutSnap===false?v:Math.round(v/grid)*grid;
}
function editorSnapPx(v){
  const snap=document.getElementById('layout-toolbar-snap')?.checked!==false;
  const grid=Math.max(4,Number(document.getElementById('layout-toolbar-grid')?.value)||20);
  return snap?Math.round(v/grid)*grid:v;
}
function layoutSelectionKeyIsValid(key){return !!(key&&(LAYOUT_BLOCK_DEFS[key]||customBlockById(customKeyId(key),layoutCustomBlocksDraft)));}
function layoutSelectionKeys(){const out=[];for(const key of layoutSelectedKeys){if(layoutSelectionKeyIsValid(key)&&!out.includes(key))out.push(key);}if(layoutSelectionKeyIsValid(layoutSelectedKey)&&!out.includes(layoutSelectedKey))out.push(layoutSelectedKey);return out;}
function layoutSelectionMovableKeys(){return layoutSelectionKeys().filter(key=>layoutEditorDefForKey(key)?.locked!==true);}
function layoutSelectionBounds(keys=layoutSelectionKeys()){const rects=keys.map(key=>{const r=layoutEditorRectForKey(key);return r?physicalEditorDisplayRect(key,r):null;}).filter(Boolean);if(!rects.length)return null;const left=Math.min(...rects.map(r=>r.left)),top=Math.min(...rects.map(r=>r.top)),right=Math.max(...rects.map(r=>r.left+r.width)),bottom=Math.max(...rects.map(r=>r.top+r.height));return {left,top,width:right-left,height:bottom-top,right,bottom};}
function clearLayoutSmartGuides(){document.querySelectorAll('#layout-editor-layer .layout-smart-guide').forEach(el=>el.remove());}
function renderLayoutSmartGuides(guides=[]){clearLayoutSmartGuides();const layer=document.getElementById('layout-editor-layer');if(!layer)return;for(const guide of guides.filter(g=>g?.role==='center')){const el=document.createElement('div'),moving=guide.movingRect,target=guide.targetRect,segment=moving&&target&&guide.scope!=='screen';el.className='layout-smart-guide '+(guide.axis==='x'?'vertical':'horizontal')+' center'+(segment?' segment':'');if(guide.axis==='x'){el.style.left=guide.value.toFixed(1)+'px';if(segment){const top=Math.min(moving.top,target.top)-6,bottom=Math.max(moving.top+moving.height,target.top+target.height)+6;el.style.top=top.toFixed(1)+'px';el.style.height=Math.max(12,bottom-top).toFixed(1)+'px';el.style.bottom='auto';}}else{el.style.top=guide.value.toFixed(1)+'px';if(segment){const left=Math.min(moving.left,target.left)-6,right=Math.max(moving.left+moving.width,target.left+target.width)+6;el.style.left=left.toFixed(1)+'px';el.style.width=Math.max(12,right-left).toFixed(1)+'px';el.style.right='auto';}}el.dataset.guideLabel=guide.label?`CENTER · ${String(guide.label).toUpperCase()}`:'CENTER';el.dataset.guideTarget=guide.id||'';layer.appendChild(el);}}
function layoutSmartGuidesOn(){return document.getElementById('layout-toolbar-smart-guides')?.checked!==false;}
function setLayoutSmartGuides(on){const input=document.getElementById('layout-toolbar-smart-guides');if(input)input.checked=!!on;if(!on)clearLayoutSmartGuides();}
function layoutSnapCandidate(rect,meta={}){if(!rect)return null;const left=Number(rect.left??rect.x),top=Number(rect.top??rect.y),width=Number(rect.width),height=Number(rect.height);if(![left,top,width,height].every(Number.isFinite)||width<2||height<2)return null;return {left,top,width,height,priority:Number(meta.priority)||0,label:String(meta.label||rect.label||''),id:String(meta.id||rect.id||''),scope:String(meta.scope||rect.scope||'part'),centerThreshold:Number(meta.centerThreshold??rect.centerThreshold)||0,edgeThreshold:Number(meta.edgeThreshold??rect.edgeThreshold)||0};}
function magneticScopeRank(scope){return scope==='sibling'?0:scope==='nearby'?1:scope==='block'?2:scope==='screen'?3:4;}
function bestMagneticAxisSnap(movingStart,movingSize,otherStarts,threshold){const movingCenter=movingStart+movingSize/2;let bestCenter=null;for(const other of otherStarts){if(other.centerAllowed===false)continue;const targetCenter=(other.start+other.end)/2,limit=Math.max(4,Math.min(10,Number(other.centerThreshold)||threshold)),delta=targetCenter-movingCenter,dist=Math.abs(delta);if(dist>limit)continue;const candidate={delta,value:targetCenter,dist,role:'center',label:other.label||'',id:other.id||'',scope:other.scope||'part',targetRect:other.targetRect||null,centerDistance:Number(other.centerDistance)||Number.POSITIVE_INFINITY,scopeRank:magneticScopeRank(other.scope),priority:Number(other.priority)||0};const prev=bestCenter,better=!prev||candidate.centerDistance<prev.centerDistance-.5||(Math.abs(candidate.centerDistance-prev.centerDistance)<=.5&&(candidate.dist<prev.dist-.1||(Math.abs(candidate.dist-prev.dist)<=.1&&(candidate.scopeRank<prev.scopeRank||(candidate.scopeRank===prev.scopeRank&&candidate.priority<prev.priority)))));if(better)bestCenter=candidate;}return bestCenter;}
function magneticSnapForScreenRect(bounds,otherRects=[],threshold=null){if(!layoutSmartGuidesOn()||!bounds||!otherRects.length)return {dx:0,dy:0,guides:[]};const base=Number.isFinite(Number(threshold))?Number(threshold):10,others=otherRects.map(r=>layoutSnapCandidate(r,r)).filter(Boolean),movingCx=bounds.left+bounds.width/2,movingCy=bounds.top+bounds.height/2,axisRows=others.map(r=>{const centerX=r.left+r.width/2,centerY=r.top+r.height/2,centerLimit=Math.max(5,Math.min(12,Number(r.centerThreshold)||base));return {priority:r.priority,label:r.label,id:r.id,scope:r.scope,centerThreshold:r.centerThreshold,edgeThreshold:r.edgeThreshold,centerDistance:Math.hypot(centerX-movingCx,centerY-movingCy),centerEligibleX:Math.abs(centerX-movingCx)<=centerLimit,centerEligibleY:Math.abs(centerY-movingCy)<=centerLimit,targetRect:{left:r.left,top:r.top,width:r.width,height:r.height}};}),eligibleCenters=axisRows.filter(r=>r.centerEligibleX||r.centerEligibleY).sort((a,b)=>a.centerDistance-b.centerDistance||magneticScopeRank(a.scope)-magneticScopeRank(b.scope)||a.priority-b.priority),centerOwner=eligibleCenters[0]||null,ownedRows=axisRows.map(r=>({...r,centerAllowed:!centerOwner||r.id===centerOwner.id})),x=bestMagneticAxisSnap(bounds.left,bounds.width,ownedRows.map((r,i)=>({...r,start:others[i].left,end:others[i].left+others[i].width})),base),y=bestMagneticAxisSnap(bounds.top,bounds.height,ownedRows.map((r,i)=>({...r,start:others[i].top,end:others[i].top+others[i].height})),base),dx=x?.delta||0,dy=y?.delta||0,adjusted={left:bounds.left+dx,top:bounds.top+dy,width:bounds.width,height:bounds.height},guides=[];if(x?.role==='center')guides.push({axis:'x',value:x.value,role:'center',label:x.label,id:x.id,scope:x.scope,movingRect:adjusted,targetRect:x.targetRect});if(y?.role==='center'&&(!guides.length||guides[0].id===y.id))guides.push({axis:'y',value:y.value,role:'center',label:y.label,id:y.id,scope:y.scope,movingRect:adjusted,targetRect:y.targetRect});return {dx,dy,guides};}
function layoutBlockAlignmentRects(excludedKeys=[]){const excluded=new Set(excludedKeys),out=[];for(const key of [...Object.keys(LAYOUT_BLOCK_DEFS),...layoutCustomBlocksDraft.map(b=>customBlockKey(b.id))]){if(excluded.has(key))continue;const r=layoutEditorRectForKey(key),def=layoutEditorDefForKey(key);if(!r)continue;const px=physicalEditorDisplayRect(key,r),candidate=layoutSnapCandidate(px,{priority:1.4,label:def?.label||'Element',id:`block:${key}`,scope:'block',centerThreshold:10,edgeThreshold:6});if(candidate)out.push(candidate);}const vp=layoutViewportSize(),screen=layoutSnapCandidate({left:0,top:0,width:vp.width,height:vp.height},{priority:2.2,label:'Screen',id:'screen',scope:'screen',centerThreshold:10,edgeThreshold:6});if(screen)out.push(screen);return out;}
function customPartAlignmentRects(excludeBlockKey='',movingRect=null){const out=[];let defsApi=null;try{defsApi=LibreDisplayRuntime.getModule('layout')?.integrationPartDefs;}catch{}if(typeof defsApi!=='function')return out;for(const block of layoutCustomBlocksDraft||[]){const key=`custom:${block.id}`;if(key===excludeBlockKey)continue;const root=document.querySelector(`.custom-block[data-block-id="${CSS.escape(block.id)}"]`);if(!root)continue;let defs=[];try{defs=defsApi(block)||[];}catch{}for(const def of defs){if(def.key==='outer'||def.movable===false||!def.selector)continue;let nodes=[];try{nodes=[...root.querySelectorAll(def.selector)];}catch{}for(const el of nodes.slice(0,64)){const r=el.getBoundingClientRect?.();if(!r||r.width<2||r.height<2)continue;const dc=movingRect?Math.hypot((r.left+r.width/2)-(movingRect.left+movingRect.width/2),(r.top+r.height/2)-(movingRect.top+movingRect.height/2)):0;if(dc>720)continue;const c=layoutSnapCandidate(r,{priority:.6+Math.min(2,dc/520),label:`${block.name||'Element'} · ${def.label||'Part'}`,id:`custom-part:${block.id}:${def.key}`,scope:'nearby',centerThreshold:9,edgeThreshold:6});if(c)out.push(c);}}}return out;}
function builtInPartAlignmentRects(blockKey,partKey,target,movingRect){const out=[],seen=new Set(),movingDef=builtInPartDef(blockKey,partKey),movingParent=movingDef?builtInPartParentElement(blockKey,movingDef,target):null,defs=LAYOUT_PART_DEFS[blockKey]||[],add=(rect,meta)=>{const c=layoutSnapCandidate(rect,meta);if(!c)return;const key=[Math.round(c.left),Math.round(c.top),Math.round(c.width),Math.round(c.height),c.id].join('|');if(seen.has(key))return;seen.add(key);out.push(c);};if(movingParent){for(const def of defs){if(def.key===partKey||def.movable===false||!def.selector)continue;let nodes=[];try{nodes=[...movingParent.querySelectorAll(def.selector)];if(movingParent.matches?.(def.selector))nodes.unshift(movingParent);}catch{}for(const el of nodes){if(!el||el===target)continue;const r=builtInPartFootprintRect(blockKey,def.key,el)||el.getBoundingClientRect?.();add(r,{priority:-7.5,label:def.label,id:`local:${blockKey}:${def.key}`,scope:'sibling',centerThreshold:10,edgeThreshold:6});}}}for(const box of document.querySelectorAll('#layout-editor-layer .layout-built-in-part-box')){if(box.dataset.builtInPart===partKey)continue;const def=builtInPartDef(blockKey,box.dataset.builtInPart);add(box.getBoundingClientRect(),{priority:-.6,label:def?.label||'Nearby part',id:`same:${blockKey}:${box.dataset.builtInPart}`,scope:'nearby',centerThreshold:9,edgeThreshold:6});}for(const [otherBlock,otherDefs] of Object.entries(LAYOUT_PART_DEFS)){if(otherBlock===blockKey)continue;for(const def of otherDefs){if(def.movable===false||!def.selector)continue;let nodes=[];try{nodes=[...document.querySelectorAll(`${LAYOUT_BLOCK_DEFS[otherBlock]?.selector||''} ${def.selector}`)];}catch{}for(const el of nodes.slice(0,48)){const r=el.getBoundingClientRect?.();if(!r||r.width<2||r.height<2)continue;const dc=movingRect?Math.hypot((r.left+r.width/2)-(movingRect.left+movingRect.width/2),(r.top+r.height/2)-(movingRect.top+movingRect.height/2)):0;if(dc>720)continue;add(r,{priority:.9+Math.min(2.2,dc/520),label:`${LAYOUT_BLOCK_DEFS[otherBlock]?.label||otherBlock} · ${def.label}`,id:`external:${otherBlock}:${def.key}`,scope:'nearby',centerThreshold:9,edgeThreshold:6});}}}for(const c of customPartAlignmentRects('',movingRect))add(c,c);for(const c of layoutBlockAlignmentRects([blockKey]))add(c,c);return out;}
function genericPartAlignmentRects(movingRect,siblingBoxes=[],excludeBlockKey=''){const out=[],seen=new Set(),add=(rect,meta)=>{const c=layoutSnapCandidate(rect,meta);if(!c)return;const key=[Math.round(c.left),Math.round(c.top),Math.round(c.width),Math.round(c.height),c.id].join('|');if(seen.has(key))return;seen.add(key);out.push(c);};for(const row of siblingBoxes){const rect=row?.rect||row,meta=row?.meta||{};add(rect,{priority:Number(meta.priority??-6.5),label:meta.label||'Nearby part',id:meta.id||'',scope:meta.scope||'sibling',centerThreshold:Number(meta.centerThreshold)||30,edgeThreshold:Number(meta.edgeThreshold)||11});}for(const [blockKey,defs] of Object.entries(LAYOUT_PART_DEFS)){if(blockKey===excludeBlockKey)continue;const rootSel=LAYOUT_BLOCK_DEFS[blockKey]?.selector;if(!rootSel)continue;for(const def of defs){if(def.movable===false||!def.selector)continue;let nodes=[];try{nodes=[...document.querySelectorAll(`${rootSel} ${def.selector}`)];}catch{}for(const el of nodes.slice(0,48)){const r=el.getBoundingClientRect?.();if(!r||r.width<2||r.height<2)continue;const dc=movingRect?Math.hypot((r.left+r.width/2)-(movingRect.left+movingRect.width/2),(r.top+r.height/2)-(movingRect.top+movingRect.height/2)):0;if(dc>720)continue;add(r,{priority:1+Math.min(2,dc/520),label:`${LAYOUT_BLOCK_DEFS[blockKey]?.label||blockKey} · ${def.label}`,id:`external:${blockKey}:${def.key}`,scope:'nearby',centerThreshold:9,edgeThreshold:6});}}}for(const c of customPartAlignmentRects(excludeBlockKey,movingRect))add(c,c);for(const c of layoutBlockAlignmentRects(excludeBlockKey?[excludeBlockKey]:[]))add(c,c);return out;}
function magneticSnapForBounds(bounds,excludedKeys=[]){if(!layoutSmartGuidesOn()||!bounds)return {dx:0,dy:0,guides:[]};return magneticSnapForScreenRect(bounds,layoutBlockAlignmentRects(excludedKeys));}
function renderLayoutEditorBoxes(){
  const layer=document.getElementById('layout-editor-layer');if(!layer)return;
  layer.innerHTML='';
  const entries=[];
  for(const [key,def] of Object.entries(LAYOUT_BLOCK_DEFS)){
    let r=layoutEditorDraft[key];
    if(!validStoredLayoutRect(r)){
      const fallback=defaultFineBlockFallback(key);if(!fallback)continue;
      r=sanitizeLayoutRect(key,normalizedRectFromPx(fallback));layoutEditorDraft[key]=r;
    }
    entries.push({key,label:def.label,r});
  }
  for(const b of layoutCustomBlocksDraft){
    b.rect=customBlockRectForDisplay(b,b.rect);
    entries.push({key:customBlockKey(b.id),label:b.name||BLOCK_TYPE_INFO[b.type]?.name||'Block',r:b.rect});
  }
  entries.sort((a,b)=>(Number(b.r.w)*Number(b.r.h))-(Number(a.r.w)*Number(a.r.h)));
  for(const item of entries){if(physicalEditorGeometry&&!physicalEditorFootprintSafe(item.key))continue;appendLayoutEditBox(layer,item.key,item.label,item.r);}
  refreshLayoutToolbarBlockOptions();
  updateLayoutSelectedInfo();renderCurrentWeatherPartBoxes();renderBuiltInPartBoxes();
}
function physicalEditorFootprintSafe(key){return !!physicalEditorFootprint(key)||physicalEditedKeys.has(key);}
function appendLayoutEditBox(layer,key,label,r){const px=physicalEditorDisplayRect(key,r),def=layoutEditorDefForKey(key),locked=def?.locked===true,selected=layoutSelectionKeys().includes(key),box=document.createElement('div');box.className='layout-edit-box'+(selected?' selected':'')+(layoutSelectedKey===key?' primary-selected':'')+(locked?' locked':'');box.dataset.layoutKey=key;box.style.left=px.left+'px';box.style.top=px.top+'px';box.style.width=px.width+'px';box.style.height=px.height+'px';box.innerHTML=`<div class="layout-edit-label">${escHtml(label)}${locked?' · 🔒':''}</div><div class="layout-resize-handle nw" data-resize="nw" title="Resize from top left"></div><div class="layout-resize-handle ne" data-resize="ne" title="Resize from top right"></div><div class="layout-resize-handle sw" data-resize="sw" title="Resize from bottom left"></div><div class="layout-resize-handle se" data-resize="se" title="Resize from bottom right"></div>`;box.addEventListener('pointerdown',beginLayoutPointer);if(customKeyId(key)){box.title='Double-click to configure this added block · Shift/Ctrl/Cmd-click to multi-select';box.addEventListener('dblclick',e=>{e.preventDefault();selectLayoutBlock(key);configureSelectedCustomBlock();});}else box.title='Shift/Ctrl/Cmd-click to multi-select';layer.appendChild(box);}
function refreshLayoutToolbarBlockOptions(){const picker=document.getElementById('layout-toolbar-block');if(!picker)return;const current=layoutSelectedKey;picker.innerHTML='<option value="">Choose…</option>'+Object.entries(LAYOUT_BLOCK_DEFS).map(([k,d])=>`<option value="${k}">${escHtml(d.label)}</option>`).join('')+(layoutCustomBlocksDraft.length?'<optgroup label="Added blocks">'+layoutCustomBlocksDraft.map(b=>`<option value="${customBlockKey(b.id)}">${escHtml(b.name||BLOCK_TYPE_INFO[b.type]?.name||'Block')}</option>`).join('')+'</optgroup>':'');picker.value=current||'';}
let ownerLiveEditorAnchors=null;function usesOwnerLiveEditorScene(){return document.documentElement.classList.contains('ld-native-live-child');}
function captureOwnerLiveEditorAnchors(){if(!usesOwnerLiveEditorScene())return null;const anchors=new Map();const put=(key,element,saved)=>{if(!validStoredLayoutRect(saved)||!element)return;const actual=element.getBoundingClientRect(),base=pxRectFromNormalized(saved);if(actual.width<2||actual.height<2)return;anchors.set(key,{dx:actual.left-base.left,dy:actual.top-base.top,dw:actual.width-base.width,dh:actual.height-base.height});};for(const [key,def] of Object.entries(LAYOUT_BLOCK_DEFS))put(key,document.querySelector(def.selector),layoutEditorDraft[key]);for(const block of layoutCustomBlocksDraft)put(customBlockKey(block.id),[...document.querySelectorAll('.custom-block[data-block-id]')].find(el=>el.dataset.blockId===block.id),block.rect);return anchors;}
let physicalEditorGeometry=null; let physicalEditorAnchors=null; const physicalEditedKeys=new Set(); function physicalEditorFootprint(key){return physicalEditorGeometry?.roots?.get(key)||null;} function physicalPartFootprint(blockKey,partKey,index=0){if(usesOwnerLiveEditorScene())return null;return physicalEditedParts.has(`${blockKey}:${partKey}`)?null:(physicalEditorGeometry?.parts?.get(`${blockKey}:${partKey}:${index}`)||null);} function physicalPartWasEdited(blockKey,partKey){return physicalEditedParts.has(`${blockKey}:${partKey}`);} function physicalEditorIsMapped(){return !!(physicalEditorGeometry&&physicalEditorAnchors);} function markPhysicalPartEdited(blockKey,partKey){physicalEditedParts.add(`${blockKey}:${partKey}`);} function physicalEditorSnapshotState(){return physicalEditorGeometry?{capturedAt:physicalEditorGeometry.capturedAt,revision:physicalEditorGeometry.revision,savedAt:physicalEditorGeometry.savedAt,keys:[...physicalEditorGeometry.roots.keys()],anchored:physicalEditorAnchors?.size||0}:null;} function physicalStoredRectForKey(key){const id=customKeyId(key);return id?customBlockById(id,layoutCustomBlocksDraft)?.rect:layoutEditorDraft[key];} function physicalEditorAnchorForKey(key){return physicalEditorAnchors?.get(key)||null;} function syncPhysicalEditorEditsFromDraft(){ if(!physicalEditorAnchors)return; physicalEditedKeys.clear(); for(const [key,anchor] of physicalEditorAnchors){const saved=physicalStoredRectForKey(key); if(saved&&['x','y','w','h'].some(k=>Math.abs(Number(saved[k])-Number(anchor.saved[k]))>0.000001))physicalEditedKeys.add(key); } } function physicalEditorDisplayRect(key,source=null){const saved=pxRectFromNormalized(source||physicalStoredRectForKey(key)),local=ownerLiveEditorAnchors?.get(key);if(usesOwnerLiveEditorScene()){if(!local)return saved;return {left:saved.left+local.dx,top:saved.top+local.dy,width:saved.width+local.dw,height:saved.height+local.dh};}const anchor=physicalEditorAnchorForKey(key),reported=physicalEditorFootprint(key);if(!anchor)return reported||saved;if(!physicalEditedKeys.has(key)&&reported)return reported;return {left:saved.left+anchor.dx,top:saved.top+anchor.dy,width:saved.width+anchor.dw,height:saved.height+anchor.dh};} function anchorPhysicalEditorDraft(){ if(!physicalEditorGeometry||!layoutEditorActive)return false; const anchors=new Map(); const expected=[...Object.keys(LAYOUT_BLOCK_DEFS),...layoutCustomBlocksDraft.map(b=>customBlockKey(b.id))]; for(const key of expected){ const pi=physicalEditorFootprint(key),saved=physicalStoredRectForKey(key); if(!pi||!validStoredLayoutRect(saved))return false; const local=pxRectFromNormalized(saved); anchors.set(key,{dx:pi.left-local.left,dy:pi.top-local.top,dw:pi.width-local.width,dh:pi.height-local.height,saved:cloneLayoutRect(saved),physical:{...pi}}); } physicalEditorAnchors=anchors;physicalEditedKeys.clear();return true; } function setPhysicalEditorGeometry(snapshot){ if(!snapshot||!Array.isArray(snapshot.entities)||!snapshot.entities.length||!snapshot.width||!snapshot.height)return false; const vp=layoutViewportSize();if(Math.abs(vp.width-snapshot.width)>2||Math.abs(vp.height-snapshot.height)>2)return false; if(physicalEditorAnchors&&Number(snapshot.configSavedAt)!==Number(physicalEditorGeometry?.savedAt))return false; const rect=(row)=>{const x=Number(row?.x),y=Number(row?.y),w=Number(row?.w),h=Number(row?.h);return [x,y,w,h].every(Number.isFinite)&&w>1&&h>1&&x>=-2&&y>=-2&&x+w<=vp.width+2&&y+h<=vp.height+2?{left:x,top:y,width:w,height:h}:null;}; const roots=new Map(),parts=new Map(); for(const row of snapshot.entities){const key=String(row.key||'');if(!LAYOUT_BLOCK_DEFS[key]&&!customKeyId(key))continue;const value=rect(row.footprint);if(!value||roots.has(key))return false;roots.set(key,value);} if(!['calendar','clock','current','daily','hourly'].every(key=>roots.has(key)))return false; if(physicalEditorAnchors&&[...physicalEditorAnchors.keys()].some(key=>!roots.has(key)&&!customKeyId(key)))return false; for(const row of snapshot.parts||[]){const value=rect(row.footprint);if(value)parts.set(`${row.blockKey}:${row.partKey}:${row.index}`,value);} physicalEditorGeometry={roots,parts,capturedAt:Number(snapshot.capturedAt),revision:Number(snapshot.revision),savedAt:Number(snapshot.configSavedAt)}; if(layoutEditorActive&&!physicalEditorAnchors&&!anchorPhysicalEditorDraft())return false; if(layoutEditorActive)renderLayoutEditorBoxes();return true; } function clearPhysicalEditorGeometry(){ownerLiveEditorAnchors=null;physicalEditorGeometry=null;physicalEditorAnchors=null;physicalEditedKeys.clear();physicalEditedParts.clear();} function layoutEditorRectForKey(key){ if(usesOwnerLiveEditorScene())return physicalStoredRectForKey(key)||null; if(physicalEditorIsMapped())return normalizedRectFromPx(physicalEditorDisplayRect(key)); const pi=physicalEditorFootprint(key);if(pi)return normalizedRectFromPx(pi); return physicalStoredRectForKey(key)||null; } function physicalDraftFootprintDeltaForEditor(snapshot,state,tolerance=3){ if(!physicalEditorIsMapped()||!snapshot||!state)return {ok:false,reason:'Physical Pi-to-saved-layout mapping is missing'}; const width=Number(snapshot.width),height=Number(snapshot.height),vp=layoutViewportSize(); if(Math.abs(width-vp.width)>2||Math.abs(height-vp.height)>2)return {ok:false,reason:'Pi viewport changed'}; if(Number(snapshot.configSavedAt)!==Number(physicalEditorGeometry.savedAt))return {ok:false,reason:'Saved Pi configuration changed'}; const entities=new Map((snapshot.entities||[]).map(row=>[row.key,row.footprint])); const custom=new Map((state.customBlocks||[]).map(block=>[customBlockKey(block.id),block.rect])); const expectedKeys=new Set([...Object.keys(LAYOUT_BLOCK_DEFS),...custom.keys()]); for(const key of physicalEditorAnchors.keys()){ if(!expectedKeys.has(key)&&entities.has(key))return {ok:false,reason:`Removed block is still present on the Pi: ${key}`}; } let count=0,maxShift=0; for(const key of expectedKeys){ const row=entities.get(key),desired=state.layoutBlocks?.[key]||custom.get(key),anchor=physicalEditorAnchors.get(key); if(!row||!validStoredLayoutRect(desired))return {ok:false,reason:`Pi or draft is missing ${key}`}; const expected={x:Number(desired.x)*width+(anchor?.dx||0),y:Number(desired.y)*height+(anchor?.dy||0),w:Number(desired.w)*width+(anchor?.dw||0),h:Number(desired.h)*height+(anchor?.dh||0)}; if(![expected.x,expected.y,expected.w,expected.h].every(Number.isFinite))return {ok:false,reason:`Invalid transformed footprint: ${key}`}; const shift=Math.max(...['x','y','w','h'].map(k=>Math.abs(Number(row[k])-expected[k]))); if(!Number.isFinite(shift))return {ok:false,reason:`Invalid Pi footprint: ${key}`}; maxShift=Math.max(maxShift,shift);count++; } return {ok:count>=5&&maxShift<=tolerance,count,maxShift,reason:count<5?'Incomplete Pi measured element set':`Pi geometry differs from edited physical layout by ${maxShift.toFixed(1)}px`}; } function layoutEditorDefForKey(key){const id=customKeyId(key);if(id){const b=customBlockById(id,layoutCustomBlocksDraft);if(!b)return null;const [minW,minH]=customBlockMin(b.type,b);return {label:b.name||BLOCK_TYPE_INFO[b.type]?.name||'Block',minW,minH,custom:true,block:b,locked:b.config?._locked===true};}return LAYOUT_BLOCK_DEFS[key]||null;} function setLayoutEditorRectForKey(key,physicalRect){ const id=customKeyId(key),anchor=usesOwnerLiveEditorScene()?(ownerLiveEditorAnchors?.get(key)||null):physicalEditorAnchorForKey(key); let stored=physicalRect; if(anchor){ const pi=pxRectFromNormalized(physicalRect); stored=normalizedRectFromPx({left:pi.left-anchor.dx,top:pi.top-anchor.dy,width:pi.width-anchor.dw,height:pi.height-anchor.dh}); if(!validStoredLayoutRect(stored))return false; } if(id){const b=customBlockById(id,layoutCustomBlocksDraft);if(!b)return false;b.rect=validStoredLayoutRect(stored)?cloneLayoutRect(stored):customBlockRectSanitize(b,stored);const el=document.querySelector(`.custom-block[data-block-id="${CSS.escape(id)}"]`);applyCustomBlockRect(el,b);} else{layoutEditorDraft[key]=validStoredLayoutRect(stored)?cloneLayoutRect(stored):sanitizeLayoutRect(key,stored);applyOneLayoutRect(key,layoutEditorDraft[key]);} if(anchor){const base=physicalEditorAnchorForKey(key)?.saved||anchor.saved;const changed=['x','y','w','h'].some(k=>Math.abs(Number(stored[k])-Number(base[k]))>0.000001);if(changed)physicalEditedKeys.add(key);else physicalEditedKeys.delete(key);} return true; }
function selectedPartDefs(){const id=customKeyId(layoutSelectedKey);if(id){const b=customBlockById(id,layoutCustomBlocksDraft);if(!b)return [];try{const runtimeDefs=LibreDisplayRuntime.getModule('layout')?.integrationPartDefs?.(b)||[];if(runtimeDefs.length)return runtimeDefs.filter(x=>x.key!=='outer'&&x.movable!==false).map(x=>({key:x.key,label:x.label,selectors:x.selector,size:{em:1}}));}catch{}return customBlockLayoutPartDefs(b);}return LAYOUT_PART_DEFS[layoutSelectedKey]||[];}
function selectedPartDefinition(){return selectedPartDefs().find(x=>x.key===layoutSelectedPart)||null;}
function selectedPartStyle(){if(layoutSelectedPart==='whole')return normalizePartStyleValue({});const id=customKeyId(layoutSelectedKey);if(id){const b=customBlockById(id,layoutCustomBlocksDraft);return normalizePartStyleValue(b?.config?._partStyles?.[layoutSelectedPart]||{});}return normalizePartStyleValue(layoutPartStyleDraft?.[layoutSelectedKey]?.[layoutSelectedPart]||{});}
function setSelectedPartStyleValue(field,value,continuous=false){if(!layoutEditorActive||!layoutSelectedKey||layoutSelectedPart==='whole'||!selectedPartDefinition())return;if(continuous){if(layoutPartFineEditField!==field){pushLayoutHistory();layoutPartFineEditField=field;}}else{pushLayoutHistory();layoutPartFineEditField='';}const current=selectedPartStyle(),next=normalizePartStyleValue({...current,[field]:value}),id=customKeyId(layoutSelectedKey);if(!id&&LAYOUT_BLOCK_DEFS[layoutSelectedKey]){const st=layoutElementStyleDraft[layoutSelectedKey]||{};if(st.fitContent!==false){const el=builtInLayoutAutoFitElement(layoutSelectedKey),prop=`--ld-layout-fit-${layoutSelectedKey}`,fit=Math.min(1,Math.max(.15,parseFloat(el?.style?.getPropertyValue(prop)||getComputedStyle(el||document.documentElement).getPropertyValue(prop)||'1')||1));layoutElementStyleDraft[layoutSelectedKey]={...st,fitContent:false,frozenFit:fit};if(el)el.style.setProperty(prop,fit.toFixed(4));}}if(id){const b=customBlockById(id,layoutCustomBlocksDraft);if(!b)return;b.config=b.config||{};b.config._partStyles=b.config._partStyles&&typeof b.config._partStyles==='object'?b.config._partStyles:{};b.config._partStyles[layoutSelectedPart]=next;}else{layoutPartStyleDraft[layoutSelectedKey]=layoutPartStyleDraft[layoutSelectedKey]&&typeof layoutPartStyleDraft[layoutSelectedKey]==='object'?layoutPartStyleDraft[layoutSelectedKey]:{};layoutPartStyleDraft[layoutSelectedKey][layoutSelectedPart]=next;}applyLayoutInspectorPreview();renderCurrentWeatherPartBoxes();renderBuiltInPartBoxes();updateLayoutSelectedInfo();}
function setSelectedPartFineStyle(field,value,continuous=false){setSelectedPartStyleValue(field,value,continuous);}
function finishSelectedPartFineStyleEdit(){layoutPartFineEditField='';}
function selectedContentScale(){if(layoutSelectedPart!=='whole')return selectedPartStyle().scale;const id=customKeyId(layoutSelectedKey);if(id)return Math.min(200,Math.max(50,Number(customBlockById(id,layoutCustomBlocksDraft)?.config?._contentScale)||100));return Math.min(200,Math.max(50,Number(layoutContentScaleDraft?.[layoutSelectedKey])||100));}
function applyLayoutEditorContentScalePreview(){if(!layoutEditorActive)return;applyUiCustomization({...cfg,layoutMode:'custom',layoutBlocks:layoutEditorDraft,layoutContentScale:layoutContentScaleDraft,layoutElementStyle:layoutElementStyleDraft,layoutPartStyle:layoutPartStyleDraft,currentWeatherLayout:currentWeatherLayoutDraft,currentWeatherPartLayout:currentWeatherPartLayoutDraft,customBlocks:layoutCustomBlocksDraft});}
function setSelectedContentScale(value){if(!layoutEditorActive||!layoutSelectedKey)return;if(layoutSelectedPart!=='whole'){setSelectedPartStyleValue('scale',value,true);return;}if(!layoutScaleEditActive){pushLayoutHistory();layoutScaleEditActive=true;}const n=Math.min(200,Math.max(50,Number(value)||100)),id=customKeyId(layoutSelectedKey);if(id){const b=customBlockById(id,layoutCustomBlocksDraft);if(!b)return;b.config=b.config||{};b.config._contentScale=n;applyCustomBlockUniversalState(document.querySelector(`.custom-block[data-block-id="${CSS.escape(id)}"]`),b);}else {layoutContentScaleDraft[layoutSelectedKey]=n;applyLayoutEditorContentScalePreview();}updateLayoutSelectedInfo();}
function finishSelectedContentScaleEdit(){layoutScaleEditActive=false;layoutPartFineEditField='';}
function resetSelectedContentScale(){if(!layoutEditorActive||!layoutSelectedKey)return;if(layoutSelectedPart!=='whole'){setSelectedPartStyleValue('scale',100,false);return;}pushLayoutHistory();layoutScaleEditActive=false;const id=customKeyId(layoutSelectedKey);if(id){const b=customBlockById(id,layoutCustomBlocksDraft);if(!b)return;b.config=b.config||{};b.config._contentScale=100;applyCustomBlockUniversalState(document.querySelector(`.custom-block[data-block-id="${CSS.escape(id)}"]`),b);}else {layoutContentScaleDraft[layoutSelectedKey]=100;applyLayoutEditorContentScalePreview();}updateLayoutSelectedInfo();}
function selectedLayoutStyle(){if(layoutSelectedPart!=='whole'){const p=selectedPartStyle();return {hAlign:p.textAlign,vAlign:p.vAlign,fontFamily:p.fontFamily,textColor:p.textColor,opacity:p.opacity,fitContent:true};}const id=customKeyId(layoutSelectedKey);if(id){const c=customBlockById(id,layoutCustomBlocksDraft)?.config||{};return {hAlign:c._hAlign||'auto',vAlign:c._vAlign||'auto',fontFamily:c._fontFamily||'',textColor:c._textColor||'',opacity:Math.min(100,Math.max(20,Number(c._opacity)||100)),fitContent:true};}const s=layoutElementStyleDraft?.[layoutSelectedKey]||{};return {hAlign:s.hAlign||'auto',vAlign:s.vAlign||'auto',fontFamily:s.fontFamily||'',textColor:s.textColor||'',opacity:Math.min(100,Math.max(20,Number(s.opacity)||100)),fitContent:s.fitContent!==false};}
function layoutFrameFitContentEnabled(key){const source=layoutEditorActive?layoutElementStyleDraft:cfg.layoutElementStyle;return source?.[key]?.fitContent!==false;}
function setSelectedFrameFitContent(enabled){if(!layoutEditorActive||!layoutSelectedKey||customKeyId(layoutSelectedKey)||!LAYOUT_BLOCK_DEFS[layoutSelectedKey]||layoutSelectedPart!=='whole')return;pushLayoutHistory();layoutElementStyleDraft[layoutSelectedKey]={...(layoutElementStyleDraft[layoutSelectedKey]||{}),fitContent:!!enabled};resetBuiltInLayoutFitForKey(layoutSelectedKey);if(enabled)scheduleBuiltInLayoutAutoFit(layoutSelectedKey);updateLayoutSelectedInfo();}
function applyLayoutInspectorPreview(){if(!layoutEditorActive)return;applyUiCustomization({...cfg,layoutMode:'custom',layoutBlocks:layoutEditorDraft,layoutContentScale:layoutContentScaleDraft,layoutElementStyle:layoutElementStyleDraft,layoutPartStyle:layoutPartStyleDraft,currentWeatherLayout:currentWeatherLayoutDraft,currentWeatherPartLayout:currentWeatherPartLayoutDraft,customBlocks:layoutCustomBlocksDraft});}
function setSelectedLayoutStyle(field,value,continuous=false){if(!layoutEditorActive||!layoutSelectedKey)return;if(layoutSelectedPart!=='whole'){const map={hAlign:'textAlign',vAlign:'vAlign',fontFamily:'fontFamily',textColor:'textColor',opacity:'opacity'};const target=map[field];if(!target)return;setSelectedPartStyleValue(target,value,continuous);return;}if(continuous){if(layoutStyleEditField!==field){pushLayoutHistory();layoutStyleEditField=field;}}else{pushLayoutHistory();layoutStyleEditField='';}const id=customKeyId(layoutSelectedKey);const h=['auto','left','center','right'],v=['auto','top','middle','bottom'],fonts=LAYOUT_PART_FONT_FAMILIES;let val=value;if(field==='hAlign')val=h.includes(value)?value:'auto';if(field==='vAlign')val=v.includes(value)?value:'auto';if(field==='fontFamily')val=fonts.includes(value)?value:'';if(field==='textColor')val=/^#[0-9a-f]{6}$/i.test(value||'')?String(value).toLowerCase():'';if(field==='opacity')val=Math.min(100,Math.max(20,Number(value)||100));if(id){const b=customBlockById(id,layoutCustomBlocksDraft);if(!b)return;b.config=b.config||{};const map={hAlign:'_hAlign',vAlign:'_vAlign',fontFamily:'_fontFamily',textColor:'_textColor',opacity:'_opacity'};b.config[map[field]]=val;applyCustomBlockUniversalState(document.querySelector(`.custom-block[data-block-id="${CSS.escape(id)}"]`),b);}else{layoutElementStyleDraft[layoutSelectedKey]={...(layoutElementStyleDraft[layoutSelectedKey]||{}),[field]:val};applyLayoutInspectorPreview();}updateLayoutSelectedInfo();}
function finishSelectedLayoutStyleEdit(){layoutStyleEditField='';layoutPartFineEditField='';}
function setSelectedLayoutColorHex(value){let c=String(value||'').trim();if(c&&!c.startsWith('#'))c='#'+c;if(/^#[0-9a-f]{3}$/i.test(c))c='#'+c.slice(1).split('').map(x=>x+x).join('');setSelectedLayoutStyle('textColor',/^#[0-9a-f]{6}$/i.test(c)?c:'');}
function resetSelectedStyleScope(){if(!layoutEditorActive||!layoutSelectedKey)return;pushLayoutHistory();layoutScaleEditActive=false;layoutStyleEditField='';layoutPartFineEditField='';const id=customKeyId(layoutSelectedKey);if(layoutSelectedPart!=='whole'){if(id){const b=customBlockById(id,layoutCustomBlocksDraft);if(b?.config?._partStyles)delete b.config._partStyles[layoutSelectedPart];}else if(layoutPartStyleDraft?.[layoutSelectedKey])delete layoutPartStyleDraft[layoutSelectedKey][layoutSelectedPart];applyLayoutInspectorPreview();updateLayoutSelectedInfo();return;}if(id){const b=customBlockById(id,layoutCustomBlocksDraft);if(!b)return;b.config=b.config||{};Object.assign(b.config,{_contentScale:100,_hAlign:'auto',_vAlign:'auto',_fontFamily:'',_textColor:'',_opacity:100,_partStyles:{}});applyCustomBlockUniversalState(document.querySelector(`.custom-block[data-block-id="${CSS.escape(id)}"]`),b);}else{layoutContentScaleDraft[layoutSelectedKey]=100;layoutElementStyleDraft[layoutSelectedKey]={hAlign:'auto',vAlign:'auto',fontFamily:'',textColor:'',opacity:100,fitContent:true};}applyLayoutInspectorPreview();updateLayoutSelectedInfo();}
function layoutPartSelectionKeys(){const valid=new Set(selectedPartDefs().map(x=>x.key)),keys=layoutSelectedPartKeys.filter(key=>valid.has(key));if(layoutSelectedPart!=='whole'&&valid.has(layoutSelectedPart)&&!keys.includes(layoutSelectedPart))keys.push(layoutSelectedPart);return keys;}
function selectLayoutPart(part,multi=false,preserveGroup=false){const valid=new Set(['whole',...selectedPartDefs().map(x=>x.key)]),next=valid.has(part)?part:'whole';if(next==='whole'){layoutSelectedPart='whole';layoutSelectedPartKeys=[];}else if(multi){const selected=layoutPartSelectionKeys();if(selected.includes(next)){layoutSelectedPartKeys=selected.filter(key=>key!==next);layoutSelectedPart=layoutSelectedPartKeys.at(-1)||'whole';}else{layoutSelectedPartKeys=[...selected,next];layoutSelectedPart=next;}}else if(preserveGroup&&layoutPartSelectionKeys().includes(next)){layoutSelectedPart=next;}else{layoutSelectedPart=next;layoutSelectedPartKeys=[next];}layoutScaleEditActive=false;layoutStyleEditField='';layoutPartFineEditField='';updateLayoutSelectedInfo();renderCurrentWeatherPartBoxes();renderBuiltInPartBoxes();try{LibreDisplayRuntime.getModule('layout')?.renderIntegrationInternalPartBoxes?.();}catch{}}
function refreshLayoutPartPicker(){const picker=document.getElementById('layout-part-picker');if(!picker)return;const defs=selectedPartDefs(),valid=new Set(['whole',...defs.map(x=>x.key)]);if(!valid.has(layoutSelectedPart)){layoutSelectedPart='whole';layoutSelectedPartKeys=[];}else layoutSelectedPartKeys=layoutSelectedPartKeys.filter(key=>valid.has(key)&&key!=='whole');picker.innerHTML='<option value="whole">Whole element</option>'+defs.map(x=>`<option value="${escHtml(x.key)}">${escHtml(x.label)}</option>`).join('');picker.value=layoutSelectedPart;}
let builtInPartPointerState=null;
function builtInPartDef(blockKey,partKey){return (LAYOUT_PART_DEFS[blockKey]||[]).find(x=>x.key===partKey)||null;}
function builtInPartRoot(blockKey){const sel=BUILTIN_LAYOUT_ROOT_SELECTORS[blockKey];return sel?document.querySelector(sel):null;}
function builtInPartTargets(blockKey,partKey){const root=builtInPartRoot(blockKey),def=builtInPartDef(blockKey,partKey);if(!root||!def?.selector)return [];return [...root.querySelectorAll(def.selector)].filter(el=>{const cs=getComputedStyle(el),r=el.getBoundingClientRect();return cs.display!=='none'&&cs.visibility!=='hidden'&&r.width>=2&&r.height>=2;});}
function builtInPartParentElement(blockKey,def,target){const root=builtInPartRoot(blockKey);if(!root||!target)return null;const parentSel=String(def?.parent||'').trim();if(!parentSel||parentSel===BUILTIN_LAYOUT_ROOT_SELECTORS[blockKey])return root;return target.closest(parentSel)||root;}
function builtInPartVisualScale(blockKey,partKey){const source=layoutEditorActive?layoutPartStyleDraft:cfg.layoutPartStyle,row=normalizePartStyleValue(source?.[blockKey]?.[partKey]||{});return Math.max(.25,Math.min(3,row.scale/100));}
const physicalEditedParts=new Set(); function builtInPartFootprintRect(blockKey,partKey,target){ if(physicalEditorGeometry&&layoutEditorActive&&target&&!usesOwnerLiveEditorScene()&&!physicalEditedParts.has(`${blockKey}:${partKey}`)){ const root=builtInPartRoot(blockKey); const def=builtInPartDef(blockKey,partKey); if(root&&def){let nodes=[];try{nodes=[...root.querySelectorAll(def.selector)];}catch(_e){} const index=nodes.indexOf(target),pi=index>=0?physicalPartFootprint(blockKey,partKey,index):null; if(pi)return {...pi,right:pi.left+pi.width,bottom:pi.top+pi.height}; } } const r=target?.getBoundingClientRect?.();if(!r)return null;const scale=builtInPartVisualScale(blockKey,partKey);if(Math.abs(scale-1)<.0001)return {left:r.left,top:r.top,width:r.width,height:r.height,right:r.right,bottom:r.bottom};const styleSource=layoutEditorActive?layoutPartStyleDraft:cfg.layoutPartStyle,row=normalizePartStyleValue(styleSource?.[blockKey]?.[partKey]||{}),anchorSource=layoutEditorActive?{layoutElementStyle:layoutElementStyleDraft}:cfg,anchorX=builtInPartScaleAnchorX(blockKey,partKey,row,anchorSource),anchorY=row.vAlign==='top'?'top':row.vAlign==='bottom'?'bottom':'middle',width=r.width/scale,height=r.height/scale,left=anchorX==='center'?r.left+(r.width-width)/2:anchorX==='right'?r.right-width:r.left,top=anchorY==='top'?r.top:anchorY==='bottom'?r.bottom-height:r.top+(r.height-height)/2;return {left,top,width,height,right:left+width,bottom:top+height};}
function captureBuiltInPartGeometry(blockKey,partKey,target=null){const def=builtInPartDef(blockKey,partKey),el=target||builtInPartTargets(blockKey,partKey)[0];if(!def||!el)return null;const parent=builtInPartParentElement(blockKey,def,el),pr=parent?.getBoundingClientRect?.(),r=physicalEditorIsMapped()?el.getBoundingClientRect?.():builtInPartFootprintRect(blockKey,partKey,el);if(!parent||!pr||!r||pr.width<2||pr.height<2)return null;const x=Number(((r.left-pr.left)/pr.width*100).toFixed(3)),y=Number(((r.top-pr.top)/pr.height*100).toFixed(3));return {mode:'free',x,y,w:Number((r.width/pr.width*100).toFixed(3)),h:Number((r.height/pr.height*100).toFixed(3)),z:2,preserveFlow:true,originX:x,originY:y,freeSize:false};}
function writeBuiltInPartStyle(blockKey,partKey,patch){physicalEditedParts.add(`${blockKey}:${partKey}`);if(!LAYOUT_BLOCK_DEFS[blockKey]||!builtInPartDef(blockKey,partKey))return null;layoutPartStyleDraft[blockKey]=layoutPartStyleDraft[blockKey]&&typeof layoutPartStyleDraft[blockKey]==='object'?layoutPartStyleDraft[blockKey]:{};const current=normalizePartStyleValue(layoutPartStyleDraft[blockKey][partKey]||{}),next=normalizePartStyleValue({...current,...patch});layoutPartStyleDraft[blockKey][partKey]=next;return next;}
function ensureBuiltInPartFreeLayout(blockKey=layoutSelectedKey,partKey=layoutSelectedPart,target=null){if(customKeyId(blockKey))return null;const def=builtInPartDef(blockKey,partKey);if(!def||def.movable===false)return null;let row=normalizePartStyleValue(layoutPartStyleDraft?.[blockKey]?.[partKey]||{});if(row.mode!=='free'){const captured=captureBuiltInPartGeometry(blockKey,partKey,target);if(!captured)return null;const el=builtInLayoutAutoFitElement(blockKey),prop=`--ld-layout-fit-${blockKey}`,currentFit=Math.min(1,Math.max(.15,parseFloat(el?.style?.getPropertyValue(prop)||'1')||1));row=writeBuiltInPartStyle(blockKey,partKey,captured);layoutElementStyleDraft[blockKey]={...(layoutElementStyleDraft[blockKey]||{}),fitContent:false,frozenFit:currentFit};if(el)el.style.setProperty(prop,currentFit.toFixed(4));applyLayoutInspectorPreview();}return row;}
function setBuiltInPartMode(mode){if(!layoutEditorActive||customKeyId(layoutSelectedKey)||layoutSelectedKey==='current'||layoutSelectedPart==='whole')return;const def=builtInPartDef(layoutSelectedKey,layoutSelectedPart);if(!def||def.movable===false)return;pushLayoutHistory();if(mode==='free')ensureBuiltInPartFreeLayout();else writeBuiltInPartStyle(layoutSelectedKey,layoutSelectedPart,{mode:'flow'});applyLayoutInspectorPreview();renderBuiltInPartBoxes();updateLayoutSelectedInfo();}
function setBuiltInPartGeometry(field,value){if(!layoutEditorActive||customKeyId(layoutSelectedKey)||layoutSelectedKey==='current'||layoutSelectedPart==='whole'||!['x','y','w','h','z'].includes(field))return;const def=builtInPartDef(layoutSelectedKey,layoutSelectedPart);if(!def||def.movable===false)return;const n=Number(value);if(!Number.isFinite(n))return;pushLayoutHistory();const row=ensureBuiltInPartFreeLayout()||selectedPartStyle(),patch={};if(field==='x'||field==='y')patch[field]=Math.min(200,Math.max(-100,n));else if(field==='w'||field==='h'){patch[field]=Math.min(200,Math.max(2,n));patch.freeSize=true;}else patch.z=Math.min(99,Math.max(0,Math.round(n)));writeBuiltInPartStyle(layoutSelectedKey,layoutSelectedPart,patch);applyLayoutInspectorPreview();renderBuiltInPartBoxes();updateLayoutSelectedInfo();}
function resetBuiltInPartArrangement(){if(!layoutEditorActive||customKeyId(layoutSelectedKey)||layoutSelectedKey==='current'||layoutSelectedPart==='whole')return;pushLayoutHistory();const current=selectedPartStyle();writeBuiltInPartStyle(layoutSelectedKey,layoutSelectedPart,{...current,mode:'flow',x:0,y:0,w:20,h:10,z:2,preserveFlow:false,originX:0,originY:0,freeSize:false});applyLayoutInspectorPreview();renderBuiltInPartBoxes();updateLayoutSelectedInfo();}
function resetAllBuiltInPartArrangements(){if(!layoutEditorActive||customKeyId(layoutSelectedKey)||layoutSelectedKey==='current')return;pushLayoutHistory();layoutPartStyleDraft[layoutSelectedKey]=layoutPartStyleDraft[layoutSelectedKey]||{};for(const def of LAYOUT_PART_DEFS[layoutSelectedKey]||[]){if(!layoutPartStyleDraft[layoutSelectedKey][def.key])continue;const current=normalizePartStyleValue(layoutPartStyleDraft[layoutSelectedKey][def.key]);layoutPartStyleDraft[layoutSelectedKey][def.key]=normalizePartStyleValue({...current,mode:'flow',x:0,y:0,w:20,h:10,z:2,preserveFlow:false,originX:0,originY:0,freeSize:false});}applyLayoutInspectorPreview();renderBuiltInPartBoxes();updateLayoutSelectedInfo();}
function renderBuiltInPartBoxes(){const layer=document.getElementById('layout-editor-layer');if(!layer)return;for(const el of layer.querySelectorAll('.layout-built-in-part-box'))el.remove();if(!layoutEditorActive||!layoutSelectedKey||customKeyId(layoutSelectedKey)||layoutSelectedKey==='current')return;const selected=new Set(layoutPartSelectionKeys());for(const def of LAYOUT_PART_DEFS[layoutSelectedKey]||[]){if(def.movable===false||!def.selector)continue;const targets=builtInPartTargets(layoutSelectedKey,def.key);targets.forEach((target,index)=>{const r=builtInPartFootprintRect(layoutSelectedKey,def.key,target);if(!r)return;const box=document.createElement('div');box.className='layout-built-in-part-box'+(selected.has(def.key)?' selected':'')+(layoutSelectedPart===def.key?' primary-selected':'');box.dataset.builtInPart=def.key;box.dataset.builtInIndex=String(index);box.style.left=r.left+'px';box.style.top=r.top+'px';box.style.width=r.width+'px';box.style.height=r.height+'px';box.title='Ctrl/Cmd-click to multi-select parts';box.innerHTML=`<span class="layout-built-in-part-label">${index===0?escHtml(def.label):''}</span><span class="layout-built-in-part-resize-handle" data-built-in-resize="1" title="Scale this part without changing its footprint"></span>`;box.addEventListener('pointerdown',beginBuiltInPartPointer);layer.appendChild(box);});}}
const LAYOUT_PART_DRAG_THRESHOLD_PX=4;
function beginBuiltInPartPointer(e){if(!layoutEditorActive||customKeyId(layoutSelectedKey)||layoutSelectedKey==='current')return;const partKey=e.currentTarget?.dataset?.builtInPart,def=builtInPartDef(layoutSelectedKey,partKey);if(!def||def.movable===false)return;const targets=builtInPartTargets(layoutSelectedKey,partKey),index=Math.max(0,Number(e.currentTarget?.dataset?.builtInIndex)||0),target=targets[index]||targets[0];if(!target)return;e.stopPropagation();e.preventDefault();const resizing=!!e.target?.dataset?.builtInResize,additive=!resizing&&!!(e.shiftKey||e.ctrlKey||e.metaKey),before=layoutPartSelectionKeys();if(additive)selectLayoutPart(partKey,true);else if(before.includes(partKey)&&before.length>1)selectLayoutPart(partKey,false,true);else selectLayoutPart(partKey);if(additive&&!layoutPartSelectionKeys().includes(partKey))return;const visual=builtInPartFootprintRect(layoutSelectedKey,partKey,target)||target.getBoundingClientRect(),parent=builtInPartParentElement(layoutSelectedKey,def,target),pr=parent?.getBoundingClientRect?.();if(!resizing&&(!parent||!pr||pr.width<2||pr.height<2))return;const groupKeys=!resizing&&layoutPartSelectionKeys().includes(partKey)?layoutPartSelectionKeys().filter(key=>builtInPartDef(layoutSelectedKey,key)?.movable!==false):[partKey];builtInPartPointerState={blockKey:layoutSelectedKey,partKey,groupKeys,intent:resizing?'scale':'move',active:false,pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,target,startScale:selectedPartStyle().scale,startWidthPx:Math.max(1,visual.width),startHeightPx:Math.max(1,visual.height),starts:{}};try{e.currentTarget.setPointerCapture?.(e.pointerId);}catch{}}
function activateBuiltInPartPointer(st){if(st.active)return true;pushLayoutHistory();if(st.intent==='scale'){const style=layoutElementStyleDraft[st.blockKey]||{};if(style.fitContent!==false){const fitEl=builtInLayoutAutoFitElement(st.blockKey),prop=`--ld-layout-fit-${st.blockKey}`,fit=Math.min(1,Math.max(.15,parseFloat(fitEl?.style?.getPropertyValue(prop)||getComputedStyle(fitEl||document.documentElement).getPropertyValue(prop)||'1')||1));layoutElementStyleDraft[st.blockKey]={...style,fitContent:false,frozenFit:fit};if(fitEl)fitEl.style.setProperty(prop,fit.toFixed(4));}}else{const prepared=[],keys=st.groupKeys||[st.partKey];for(const key of keys){const target=key===st.partKey?st.target:builtInPartTargets(st.blockKey,key)[0],def=builtInPartDef(st.blockKey,key),parent=builtInPartParentElement(st.blockKey,def,target),pr=parent?.getBoundingClientRect?.();if(!target||!pr||pr.width<2||pr.height<2)continue;let row=normalizePartStyleValue(layoutPartStyleDraft?.[st.blockKey]?.[key]||{});const captured=row.mode==='free'?null:captureBuiltInPartGeometry(st.blockKey,key,target);if(row.mode!=='free'&&!captured)continue;prepared.push({key,target,parentWidth:pr.width,parentHeight:pr.height,row:captured||row,captured});}if(!prepared.some(x=>x.key===st.partKey))return false;const conversions=prepared.filter(x=>x.captured);if(conversions.length){const fitEl=builtInLayoutAutoFitElement(st.blockKey),prop=`--ld-layout-fit-${st.blockKey}`,currentFit=Math.min(1,Math.max(.15,parseFloat(fitEl?.style?.getPropertyValue(prop)||'1')||1));for(const item of conversions)item.row=writeBuiltInPartStyle(st.blockKey,item.key,item.captured);layoutElementStyleDraft[st.blockKey]={...(layoutElementStyleDraft[st.blockKey]||{}),fitContent:false,frozenFit:currentFit};if(fitEl)fitEl.style.setProperty(prop,currentFit.toFixed(4));applyLayoutInspectorPreview();}for(const item of prepared)st.starts[item.key]={row:{...item.row},parentWidth:item.parentWidth,parentHeight:item.parentHeight,target:item.target};}st.active=true;return true;}
function moveBuiltInPartPointer(e){const st=builtInPartPointerState;if(!st||e.pointerId!==st.pointerId)return false;let moveX=e.clientX-st.startX,moveY=e.clientY-st.startY;if(!st.active&&Math.hypot(moveX,moveY)<LAYOUT_PART_DRAG_THRESHOLD_PX){e.preventDefault();return true;}if(!activateBuiltInPartPointer(st)){builtInPartPointerState=null;return true;}let guides=[];if(st.intent==='scale'){const nx=moveX/st.startWidthPx,ny=moveY/st.startHeightPx,delta=Math.abs(nx)>=Math.abs(ny)?nx:ny;writeBuiltInPartStyle(st.blockKey,st.partKey,{scale:Math.min(300,Math.max(25,st.startScale*(1+delta)))});applyLayoutInspectorPreview();}else{for(const key of st.groupKeys||[st.partKey]){const entry=st.starts[key];if(!entry)continue;writeBuiltInPartStyle(st.blockKey,key,{x:Math.min(200,Math.max(-100,entry.row.x+moveX/entry.parentWidth*100)),y:Math.min(200,Math.max(-100,entry.row.y+moveY/entry.parentHeight*100))});}applyLayoutInspectorPreview();if(!e.altKey){const primary=st.starts[st.partKey],target=primary?.target,live=builtInPartFootprintRect(st.blockKey,st.partKey,target)||target?.getBoundingClientRect?.(),parent=builtInPartParentElement(st.blockKey,builtInPartDef(st.blockKey,st.partKey),target),pr=parent?.getBoundingClientRect?.();if(live&&pr?.width>1&&pr?.height>1){const candidates=builtInPartAlignmentRects(st.blockKey,st.partKey,target,live),magnetic=magneticSnapForScreenRect(live,candidates);if(magnetic.dx||magnetic.dy){for(const key of st.groupKeys||[st.partKey]){const entry=st.starts[key],row=normalizePartStyleValue(layoutPartStyleDraft?.[st.blockKey]?.[key]||{});if(!entry)continue;writeBuiltInPartStyle(st.blockKey,key,{x:Math.min(200,Math.max(-100,row.x+magnetic.dx/entry.parentWidth*100)),y:Math.min(200,Math.max(-100,row.y+magnetic.dy/entry.parentHeight*100))});}applyLayoutInspectorPreview();}guides=magnetic.guides;}}}renderBuiltInPartBoxes();renderLayoutSmartGuides(guides);updateLayoutSelectedInfo();e.preventDefault();return true;}
function endBuiltInPartPointer(e){const st=builtInPartPointerState;if(!st||e&&e.pointerId!==st.pointerId)return false;builtInPartPointerState=null;clearLayoutSmartGuides();renderBuiltInPartBoxes();return true;}
const CURRENT_WEATHER_MOVABLE_PARTS=[
  {key:'locationLabel',label:'Location / display label',selector:'.wx-location'},
  {key:'icon',label:'Weather icon',selector:'.wx-icon-big'},
  {key:'temperature',label:'Temperature',selector:'.wx-temp'},
  {key:'feelsLike',label:'Feels like',selector:'.wx-feels'},
  {key:'condition',label:'Condition',selector:'.wx-cond'},
  {key:'moonIcon',label:'Moon disc',selector:'.wx-moon-mini'},
  {key:'moonIllumination',label:'Moon illumination',selector:'.wx-moon-pct'},
  {key:'moonPhase',label:'Moon phase name',selector:'.wx-moon-phase-name'},
  {key:'moonEvent',label:'Next lunar event',selector:'.wx-moon-next'}
];
const CURRENT_WEATHER_PART_FALLBACKS={locationLabel:{x:0,y:0,w:58,h:8,z:2},icon:{x:0,y:10,w:22,h:18,z:2},temperature:{x:0,y:28,w:58,h:30,z:2},feelsLike:{x:0,y:62,w:56,h:9,z:2},condition:{x:0,y:76,w:56,h:9,z:2},moonIcon:{x:62,y:22,w:13,h:18,z:2},moonIllumination:{x:77,y:18,w:23,h:9,z:2},moonPhase:{x:77,y:34,w:23,h:9,z:2},moonEvent:{x:77,y:50,w:23,h:13,z:2}};
function currentWeatherMovablePartDef(key){return CURRENT_WEATHER_MOVABLE_PARTS.find(x=>x.key===key)||null;}
function currentWeatherPartElement(key){const def=currentWeatherMovablePartDef(key),main=document.querySelector('.wx-main');return def&&main?main.querySelector(def.selector):null;}
function captureCurrentWeatherPartLayout(){
  const main=document.querySelector('.wx-main'),mr=main?.getBoundingClientRect?.();if(!main||!mr||mr.width<2||mr.height<2)return JSON.parse(JSON.stringify(CURRENT_WEATHER_PART_FALLBACKS));
  const out={};for(const def of CURRENT_WEATHER_MOVABLE_PARTS){const el=main.querySelector(def.selector),r=physicalEditorIsMapped()?el?.getBoundingClientRect?.():builtInPartFootprintRect('current',def.key,el),fallback=CURRENT_WEATHER_PART_FALLBACKS[def.key];if(!el||!r||r.width<2||r.height<2||getComputedStyle(el).display==='none'){out[def.key]={...fallback};continue;}const x=Math.max(0,Math.min(96,(r.left-mr.left)/mr.width*100)),y=Math.max(0,Math.min(98,(r.top-mr.top)/mr.height*100)),w=Math.max(4,Math.min(100-x,r.width/mr.width*100)),h=Math.max(2,Math.min(100-y,r.height/mr.height*100));out[def.key]={x:Number(x.toFixed(3)),y:Number(y.toFixed(3)),w:Number(w.toFixed(3)),h:Number(h.toFixed(3)),z:2};}return out;
}
function captureCurrentWeatherPartScreenRects(){const out={};for(const def of CURRENT_WEATHER_MOVABLE_PARTS){const el=currentWeatherPartElement(def.key),r=builtInPartFootprintRect('current',def.key,el);if(!el||!r||r.width<2||r.height<2||getComputedStyle(el).display==='none')continue;out[def.key]={left:r.left,top:r.top,width:r.width,height:r.height,z:Number(currentWeatherPartLayoutDraft?.[def.key]?.z)||2};}return out;}
function preserveCurrentWeatherPartsAcrossFrameResize(screenRects){if(!screenRects||currentWeatherLayoutDraft!=='free')return;const main=document.querySelector('.wx-main'),mr=main?.getBoundingClientRect?.();if(!main||!mr||mr.width<2||mr.height<2)return;for(const [key,r] of Object.entries(screenRects)){const old=currentWeatherPartLayoutDraft?.[key]||CURRENT_WEATHER_PART_FALLBACKS[key];let x=(r.left-mr.left)/mr.width*100,y=(r.top-mr.top)/mr.height*100,w=r.width/mr.width*100,h=r.height/mr.height*100;w=Math.max(4,Math.min(100,w));h=Math.max(2,Math.min(100,h));x=Math.max(0,Math.min(100-w,x));y=Math.max(0,Math.min(100-h,y));currentWeatherPartLayoutDraft[key]={x:Number(x.toFixed(3)),y:Number(y.toFixed(3)),w:Number(w.toFixed(3)),h:Number(h.toFixed(3)),z:Number(old.z)||Number(r.z)||2};}applyLayoutInspectorPreview();}
function ensureCurrentWeatherFreeLayout(){if(currentWeatherLayoutDraft==='free'&&Object.keys(currentWeatherPartLayoutDraft||{}).length)return;currentWeatherPartLayoutDraft=captureCurrentWeatherPartLayout();currentWeatherLayoutDraft='free';layoutElementStyleDraft.current={...(layoutElementStyleDraft.current||{}),fitContent:false};resetBuiltInLayoutFitForKey('current');applyLayoutInspectorPreview();}
function selectedCurrentWeatherPartRow(){if(layoutSelectedKey!=='current'||!currentWeatherMovablePartDef(layoutSelectedPart))return null;return currentWeatherPartLayoutDraft?.[layoutSelectedPart]||null;}
function setCurrentWeatherPartGeometry(field,value){if(!layoutEditorActive||layoutSelectedKey!=='current'||!currentWeatherMovablePartDef(layoutSelectedPart)||!['x','y','w','h','z'].includes(field))return;pushLayoutHistory();const key=layoutSelectedPart,n=Number(value);if(!Number.isFinite(n))return;if(currentWeatherLayoutDraft==='free'){const row={...(currentWeatherPartLayoutDraft[key]||CURRENT_WEATHER_PART_FALLBACKS[key])};if(field==='x')row.x=Math.min(200,Math.max(-100,n));else if(field==='y')row.y=Math.min(200,Math.max(-100,n));else if(field==='w')row.w=Math.min(200,Math.max(2,n));else if(field==='h')row.h=Math.min(200,Math.max(2,n));else row.z=Math.min(99,Math.max(0,Math.round(n)));if(key==='moonIcon'&&(field==='w'||field==='h')){const mr=document.querySelector('.wx-main')?.getBoundingClientRect?.();if(mr?.width>1&&mr?.height>1){if(field==='w'){const px=row.w/100*mr.width;row.h=Math.min(200,Math.max(2,px/mr.height*100));}else{const px=row.h/100*mr.height;row.w=Math.min(200,Math.max(2,px/mr.width*100));}}}currentWeatherPartLayoutDraft[key]=row;}else{const row=ensureBuiltInPartFreeLayout('current',key,currentWeatherPartElement(key))||selectedPartStyle(),patch={};if(field==='x'||field==='y')patch[field]=Math.min(200,Math.max(-100,n));else if(field==='w'||field==='h'){patch[field]=Math.min(200,Math.max(2,n));patch.freeSize=true;}else patch.z=Math.min(99,Math.max(0,Math.round(n)));writeBuiltInPartStyle('current',key,patch);}applyLayoutInspectorPreview();renderCurrentWeatherPartBoxes();updateLayoutSelectedInfo();}
function resetCurrentWeatherPartArrangement(){if(!layoutEditorActive||layoutSelectedKey!=='current'||!currentWeatherMovablePartDef(layoutSelectedPart))return;pushLayoutHistory();if(currentWeatherLayoutDraft==='free')currentWeatherPartLayoutDraft[layoutSelectedPart]={...CURRENT_WEATHER_PART_FALLBACKS[layoutSelectedPart]};else{const current=selectedPartStyle();writeBuiltInPartStyle('current',layoutSelectedPart,{...current,mode:'flow',x:0,y:0,w:20,h:10,z:2,preserveFlow:false,originX:0,originY:0,freeSize:false});}applyLayoutInspectorPreview();renderCurrentWeatherPartBoxes();updateLayoutSelectedInfo();}
function resetCurrentWeatherArrangement(){if(!layoutEditorActive)return;pushLayoutHistory();currentWeatherPartLayoutDraft={};currentWeatherLayoutDraft='stacked';layoutPartStyleDraft.current=layoutPartStyleDraft.current||{};for(const def of CURRENT_WEATHER_MOVABLE_PARTS){if(!layoutPartStyleDraft.current[def.key])continue;const current=normalizePartStyleValue(layoutPartStyleDraft.current[def.key]);layoutPartStyleDraft.current[def.key]=normalizePartStyleValue({...current,mode:'flow',x:0,y:0,w:20,h:10,z:2,preserveFlow:false,originX:0,originY:0,freeSize:false});}applyLayoutInspectorPreview();renderLayoutEditorBoxes();updateLayoutSelectedInfo();}
function renderCurrentWeatherPartBoxes(){
  const layer=document.getElementById('layout-editor-layer');if(!layer)return;for(const el of layer.querySelectorAll('.layout-current-part-box'))el.remove();if(!layoutEditorActive||layoutSelectedKey!=='current')return;const main=document.querySelector('.wx-main'),mr=main?.getBoundingClientRect?.();if(!main||!mr||mr.width<2||mr.height<2)return;const selected=new Set(layoutPartSelectionKeys());
  for(const def of CURRENT_WEATHER_MOVABLE_PARTS){const target=main.querySelector(def.selector);if(!target||getComputedStyle(target).display==='none')continue;const r=builtInPartFootprintRect('current',def.key,target);if(!r||r.width<2||r.height<2)continue;const box=document.createElement('div');box.className='layout-current-part-box'+(selected.has(def.key)?' selected':'')+(layoutSelectedPart===def.key?' primary-selected':'');box.dataset.currentWeatherPart=def.key;box.style.left=r.left+'px';box.style.top=r.top+'px';box.style.width=r.width+'px';box.style.height=r.height+'px';box.title='Ctrl/Cmd-click to multi-select parts';box.innerHTML=`<span class="layout-current-part-label">${escHtml(def.label)}</span><span class="layout-current-part-resize-handle" data-current-resize="1" title="Scale this weather part without changing its footprint"></span>`;box.addEventListener('pointerdown',beginCurrentWeatherPartPointer);layer.appendChild(box);}
}
function beginCurrentWeatherPartPointer(e){if(!layoutEditorActive||layoutSelectedKey!=='current')return;const key=e.currentTarget?.dataset?.currentWeatherPart,def=currentWeatherMovablePartDef(key);if(!def)return;e.stopPropagation();e.preventDefault();const resizing=!!e.target?.dataset?.currentResize,additive=!resizing&&!!(e.shiftKey||e.ctrlKey||e.metaKey),before=layoutPartSelectionKeys();if(additive)selectLayoutPart(key,true);else if(before.includes(key)&&before.length>1)selectLayoutPart(key,false,true);else selectLayoutPart(key);if(additive&&!layoutPartSelectionKeys().includes(key))return;const targetEl=currentWeatherPartElement(key),visual=builtInPartFootprintRect('current',key,targetEl)||targetEl?.getBoundingClientRect?.(),main=document.querySelector('.wx-main')?.getBoundingClientRect?.();if(!targetEl||!visual||!main||main.width<2||main.height<2)return;const groupKeys=!resizing&&layoutPartSelectionKeys().includes(key)?layoutPartSelectionKeys().filter(k=>currentWeatherMovablePartDef(k)):[key];currentWeatherPartPointerState={key,groupKeys,intent:resizing?'scale':'move',active:false,pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,startScale:selectedPartStyle().scale,startWidthPx:Math.max(1,visual.width),startHeightPx:Math.max(1,visual.height),mainWidth:main.width,mainHeight:main.height,startScreen:{left:visual.left,top:visual.top,width:visual.width,height:visual.height},starts:{}};try{e.currentTarget.setPointerCapture?.(e.pointerId);}catch{}}
function activateCurrentWeatherPartPointer(st){if(st.active)return true;pushLayoutHistory();if(st.intent==='scale'){const style=layoutElementStyleDraft.current||{};if(style.fitContent!==false){const fitEl=builtInLayoutAutoFitElement('current'),prop='--ld-layout-fit-current',fit=Math.min(1,Math.max(.15,parseFloat(fitEl?.style?.getPropertyValue(prop)||getComputedStyle(fitEl||document.documentElement).getPropertyValue(prop)||'1')||1));layoutElementStyleDraft.current={...style,fitContent:false,frozenFit:fit};if(fitEl)fitEl.style.setProperty(prop,fit.toFixed(4));}}else if(currentWeatherLayoutDraft==='free'){for(const key of st.groupKeys||[st.key]){const row={...(currentWeatherPartLayoutDraft[key]||CURRENT_WEATHER_PART_FALLBACKS[key])},targetEl=currentWeatherPartElement(key),footprint=builtInPartFootprintRect('current',key,targetEl);if(!footprint)continue;if(!(Number(row.h)>0))row.h=Math.max(2,footprint.height/st.mainHeight*100);st.starts[key]=row;}if(!st.starts[st.key])return false;}else{const prepared=[];for(const key of st.groupKeys||[st.key]){const target=currentWeatherPartElement(key);if(!target)continue;let row=normalizePartStyleValue(layoutPartStyleDraft?.current?.[key]||{}),captured=row.mode==='free'?null:captureBuiltInPartGeometry('current',key,target);if(row.mode!=='free'&&!captured)continue;prepared.push({key,row:captured||row,captured});}if(!prepared.some(x=>x.key===st.key))return false;const conversions=prepared.filter(x=>x.captured);if(conversions.length){const fitEl=builtInLayoutAutoFitElement('current'),prop='--ld-layout-fit-current',currentFit=Math.min(1,Math.max(.15,parseFloat(fitEl?.style?.getPropertyValue(prop)||'1')||1));for(const item of conversions)item.row=writeBuiltInPartStyle('current',item.key,item.captured);layoutElementStyleDraft.current={...(layoutElementStyleDraft.current||{}),fitContent:false,frozenFit:currentFit};if(fitEl)fitEl.style.setProperty(prop,currentFit.toFixed(4));applyLayoutInspectorPreview();}for(const item of prepared)st.starts[item.key]={...item.row};}st.active=true;return true;}
function moveCurrentWeatherPartPointer(e){const st=currentWeatherPartPointerState;if(!st||e.pointerId!==st.pointerId)return false;let moveX=e.clientX-st.startX,moveY=e.clientY-st.startY;if(!st.active&&Math.hypot(moveX,moveY)<LAYOUT_PART_DRAG_THRESHOLD_PX){e.preventDefault();return true;}if(!activateCurrentWeatherPartPointer(st)){currentWeatherPartPointerState=null;return true;}let guides=[];if(st.intent==='scale'){const nx=moveX/st.startWidthPx,ny=moveY/st.startHeightPx,delta=Math.abs(nx)>=Math.abs(ny)?nx:ny;writeBuiltInPartStyle('current',st.key,{scale:Math.min(300,Math.max(25,st.startScale*(1+delta)))});applyLayoutInspectorPreview();}else{const dx=moveX/st.mainWidth*100,dy=moveY/st.mainHeight*100;for(const key of st.groupKeys||[st.key]){const start=st.starts[key];if(!start)continue;const row={...start,x:Math.max(-100,Math.min(200,start.x+dx)),y:Math.max(-100,Math.min(200,start.y+dy))};if(currentWeatherLayoutDraft==='free')currentWeatherPartLayoutDraft[key]=row;else writeBuiltInPartStyle('current',key,{x:row.x,y:row.y});}applyLayoutInspectorPreview();if(!e.altKey){const targetEl=currentWeatherPartElement(st.key),live=builtInPartFootprintRect('current',st.key,targetEl)||targetEl?.getBoundingClientRect?.(),main=document.querySelector('.wx-main')?.getBoundingClientRect?.();if(live&&main?.width>1&&main?.height>1){const magnetic=magneticSnapForScreenRect(live,builtInPartAlignmentRects('current',st.key,targetEl,live)),mx=magnetic.dx/main.width*100,my=magnetic.dy/main.height*100;if(magnetic.dx||magnetic.dy){for(const key of st.groupKeys||[st.key]){if(currentWeatherLayoutDraft==='free'){const current={...(currentWeatherPartLayoutDraft[key]||st.starts[key])};current.x=Math.max(-100,Math.min(200,current.x+mx));current.y=Math.max(-100,Math.min(200,current.y+my));currentWeatherPartLayoutDraft[key]=current;}else{const current=normalizePartStyleValue(layoutPartStyleDraft?.current?.[key]||{});writeBuiltInPartStyle('current',key,{x:Math.max(-100,Math.min(200,current.x+mx)),y:Math.max(-100,Math.min(200,current.y+my))});}}applyLayoutInspectorPreview();}guides=magnetic.guides;}}}renderCurrentWeatherPartBoxes();renderLayoutSmartGuides(guides);updateLayoutSelectedInfo();e.preventDefault();return true;}
function endCurrentWeatherPartPointer(e){const st=currentWeatherPartPointerState;if(!st||e&&e.pointerId!==st.pointerId)return false;currentWeatherPartPointerState=null;clearLayoutSmartGuides();renderCurrentWeatherPartBoxes();return true;}
function placeSelectedBuiltInPart(anchor){if(!layoutEditorActive||layoutSelectedPart==='whole'||customKeyId(layoutSelectedKey))return;const def=builtInPartDef(layoutSelectedKey,layoutSelectedPart);if(!def||def.movable===false)return;pushLayoutHistory();const parts=String(anchor||'middle-center').split('-'),v=parts[0],h=parts[1]||'center';if(layoutSelectedKey==='current'&&currentWeatherLayoutDraft==='free'){const measured=captureCurrentWeatherPartLayout()[layoutSelectedPart]||CURRENT_WEATHER_PART_FALLBACKS[layoutSelectedPart],row={...measured,...(currentWeatherPartLayoutDraft?.[layoutSelectedPart]||{})},x=h==='left'?0:h==='right'?100-row.w:(100-row.w)/2,y=v==='top'?0:v==='bottom'?100-row.h:(100-row.h)/2;currentWeatherPartLayoutDraft[layoutSelectedPart]={...row,x:Math.max(-100,Math.min(200,x)),y:Math.max(-100,Math.min(200,y))};}else{const target=layoutSelectedKey==='current'?currentWeatherPartElement(layoutSelectedPart):builtInPartTargets(layoutSelectedKey,layoutSelectedPart)[0],row=ensureBuiltInPartFreeLayout(layoutSelectedKey,layoutSelectedPart,target)||selectedPartStyle(),x=h==='left'?0:h==='right'?100-row.w:(100-row.w)/2,y=v==='top'?0:v==='bottom'?100-row.h:(100-row.h)/2;writeBuiltInPartStyle(layoutSelectedKey,layoutSelectedPart,{x:Math.max(-100,Math.min(200,x)),y:Math.max(-100,Math.min(200,y))});}applyLayoutInspectorPreview();renderCurrentWeatherPartBoxes();renderBuiltInPartBoxes();updateLayoutSelectedInfo();}
function placeSelectedLayoutBlock(anchor){
  const r=layoutEditorRectForKey(layoutSelectedKey),def=layoutEditorDefForKey(layoutSelectedKey);if(!layoutEditorActive||!r||!def||def.locked)return;
  pushLayoutHistory();const vp=layoutViewportSize(),px=physicalEditorDisplayRect(layoutSelectedKey,r),pad=Math.max(8,Number(document.getElementById('layout-toolbar-grid')?.value)||20);let left=px.left,top=px.top;
  if(anchor.includes('left'))left=pad;else if(anchor.includes('right'))left=vp.width-px.width-pad;else left=(vp.width-px.width)/2;
  if(anchor.startsWith('top'))top=pad;else if(anchor.startsWith('bottom'))top=vp.height-px.height-pad;else top=(vp.height-px.height)/2;
  left=Math.max(0,Math.min(vp.width-px.width,left));top=Math.max(0,Math.min(vp.height-px.height,top));
  setLayoutEditorRectForKey(layoutSelectedKey,normalizedRectFromPx({left,top,width:px.width,height:px.height}));renderLayoutEditorBoxes();selectLayoutBlock(layoutSelectedKey);
}
function alignSelectedLayoutBlockAxis(action){
  const r=layoutEditorRectForKey(layoutSelectedKey),def=layoutEditorDefForKey(layoutSelectedKey);if(!layoutEditorActive||!layoutSelectedKey||!r||!def||def.locked)return;
  pushLayoutHistory();const vp=layoutViewportSize(),px=physicalEditorDisplayRect(layoutSelectedKey,r);let left=px.left,top=px.top;
  if(action==='center-x')left=(vp.width-px.width)/2;
  else if(action==='center-y')top=(vp.height-px.height)/2;
  else if(action==='mirror-x')left=vp.width-(px.left+px.width);
  else if(action==='mirror-y')top=vp.height-(px.top+px.height);
  else return;
  left=Math.max(0,Math.min(vp.width-px.width,left));top=Math.max(0,Math.min(vp.height-px.height,top));
  setLayoutEditorRectForKey(layoutSelectedKey,normalizedRectFromPx({left,top,width:px.width,height:px.height}));renderLayoutEditorBoxes();selectLayoutBlock(layoutSelectedKey);
}
function selectLayoutBlock(key,preservePart=false,multi=false){
  if(key&&!layoutSelectionKeyIsValid(key))return;
  const next=key||'',previous=layoutSelectedKey;
  if(multi&&next){const selected=layoutSelectionKeys();if(selected.includes(next)){layoutSelectedKeys=selected.filter(k=>k!==next);layoutSelectedKey=layoutSelectedKeys.at(-1)||'';}else{layoutSelectedKeys=[...selected,next];layoutSelectedKey=next;}}else{layoutSelectedKey=next;layoutSelectedKeys=next?[next]:[];}
  if(layoutSelectedKey!==previous&&!preservePart){layoutSelectedPart='whole';layoutSelectedPartKeys=[];}
  const selectedNow=new Set(layoutSelectionKeys());document.querySelectorAll('.layout-edit-box').forEach(el=>{el.classList.toggle('selected',selectedNow.has(el.dataset.layoutKey));el.classList.toggle('primary-selected',el.dataset.layoutKey===layoutSelectedKey);});
  const picker=document.getElementById('layout-toolbar-block');if(picker&&picker.value!==layoutSelectedKey)picker.value=layoutSelectedKey;
  refreshToolbarCustomActions();refreshLayoutPartPicker();updateLayoutSelectedInfo();renderCurrentWeatherPartBoxes();renderBuiltInPartBoxes();
}
function applyLayoutSelectionRelationship(action){
  if(!layoutEditorActive)return;const keys=layoutSelectionKeys(),primary=layoutSelectedKey;if(keys.length<2||!primary)return;const anchorRect=layoutEditorRectForKey(primary);if(!anchorRect)return;const anchor=physicalEditorDisplayRect(primary,anchorRect),vp=layoutViewportSize();if((action==='space-h'||action==='space-v')&&keys.length<3)return;pushLayoutHistory();
  if(action==='space-h'||action==='space-v'){const axis=action==='space-h'?'x':'y',items=keys.map(key=>({key,def:layoutEditorDefForKey(key),rect:physicalEditorDisplayRect(key,layoutEditorRectForKey(key))})).filter(x=>x.rect).sort((a,b)=>axis==='x'?a.rect.left-b.rect.left:a.rect.top-b.rect.top);const first=items[0],last=items.at(-1),totalSize=items.reduce((sum,x)=>sum+(axis==='x'?x.rect.width:x.rect.height),0),span=axis==='x'?(last.rect.left+last.rect.width-first.rect.left):(last.rect.top+last.rect.height-first.rect.top),gap=(span-totalSize)/Math.max(1,items.length-1);let cursor=axis==='x'?first.rect.left:first.rect.top;for(const item of items){const r={...item.rect};if(item!==first&&item!==last&&item.def?.locked!==true){if(axis==='x')r.left=cursor;else r.top=cursor;setLayoutEditorRectForKey(item.key,normalizedRectFromPx(r));}cursor+=(axis==='x'?item.rect.width:item.rect.height)+gap;}renderLayoutEditorBoxes();refreshToolbarCustomActions();refreshLayoutPartPicker();updateLayoutSelectedInfo();return;}
  for(const key of keys){if(key===primary)continue;const def=layoutEditorDefForKey(key),raw=layoutEditorRectForKey(key);if(!def||!raw||def.locked)continue;const r=physicalEditorDisplayRect(key,raw);if(action==='align-left')r.left=anchor.left;else if(action==='align-center-x')r.left=anchor.left+(anchor.width-r.width)/2;else if(action==='align-right')r.left=anchor.left+anchor.width-r.width;else if(action==='align-top')r.top=anchor.top;else if(action==='align-middle-y')r.top=anchor.top+(anchor.height-r.height)/2;else if(action==='align-bottom')r.top=anchor.top+anchor.height-r.height;else if(action==='match-width')r.width=Math.max(def.minW,Math.min(vp.width-r.left,anchor.width));else if(action==='match-height')r.height=Math.max(def.minH,Math.min(vp.height-r.top,anchor.height));else continue;r.left=Math.max(0,Math.min(vp.width-r.width,r.left));r.top=Math.max(0,Math.min(vp.height-r.height,r.top));setLayoutEditorRectForKey(key,normalizedRectFromPx(r));}
  renderLayoutEditorBoxes();refreshToolbarCustomActions();refreshLayoutPartPicker();updateLayoutSelectedInfo();
}
function viewportRectHasVisibleArea(r,pad=8){if(!r)return false;const vp=layoutViewportSize(),left=Math.max(0,Number(r.left)||0),top=Math.max(0,Number(r.top)||0),right=Math.min(vp.width,Number(r.right??((Number(r.left)||0)+(Number(r.width)||0)))),bottom=Math.min(vp.height,Number(r.bottom??((Number(r.top)||0)+(Number(r.height)||0))));return right-left>=pad&&bottom-top>=pad;}
function selectedLayoutItemNeedsRecovery(){if(!layoutEditorActive||!layoutSelectedKey)return false;if(layoutSelectedPart==='whole'){const r=layoutEditorRectForKey(layoutSelectedKey);return !!r&&!viewportRectHasVisibleArea(pxRectFromNormalized(r));}const st=selectedPartStyle();if(st.visible===false)return true;const id=customKeyId(layoutSelectedKey);if(id)return !!LibreDisplayRuntime.getModule('layout').integrationInternalPartNeedsRecovery?.();const targets=layoutSelectedKey==='current'?[currentWeatherPartElement(layoutSelectedPart)].filter(Boolean):builtInPartTargets(layoutSelectedKey,layoutSelectedPart);if(!targets.length)return st.mode==='free';return !targets.some(target=>viewportRectHasVisibleArea(target.getBoundingClientRect?.()));}
function updateLayoutSelectedInfo(){
  const el=document.getElementById('layout-selected-info'),range=document.getElementById('layout-toolbar-scale'),scaleNumber=document.getElementById('layout-toolbar-scale-number'),value=document.getElementById('layout-toolbar-scale-value'),control=document.getElementById('layout-properties-controls'),title=document.getElementById('layout-properties-title'),subtitle=document.getElementById('layout-properties-subtitle');if(!el)return;
  const selectedRect=layoutEditorRectForKey(layoutSelectedKey),def=layoutEditorDefForKey(layoutSelectedKey),has=!!(layoutSelectedKey&&selectedRect&&def),selection=layoutSelectionKeys(),selectionCount=selection.length,partSelectionCount=layoutPartSelectionKeys().length;control?.classList.toggle('layout-prop-disabled',!has);if(range)range.disabled=!has;if(scaleNumber)scaleNumber.disabled=!has;refreshLayoutPartPicker();
  const partDef=selectedPartDefinition(),partMode=has&&layoutSelectedPart!=='whole'&&!!partDef,currentWeatherPartMode=partMode&&layoutSelectedKey==='current'&&!!currentWeatherMovablePartDef(layoutSelectedPart),builtInPartMode=partMode&&!customKeyId(layoutSelectedKey)&&layoutSelectedKey!=='current'&&partDef?.movable!==false&&!!partDef?.selector;document.getElementById('layout-part-advanced')?.toggleAttribute('hidden',!partMode);document.getElementById('layout-current-weather-arrange')?.toggleAttribute('hidden',!currentWeatherPartMode);document.getElementById('layout-built-in-part-arrange')?.toggleAttribute('hidden',!builtInPartMode);document.getElementById('layout-v-section')?.toggleAttribute('hidden',partMode&&!!customKeyId(layoutSelectedKey));document.getElementById('layout-place-section')?.toggleAttribute('hidden',partMode);document.getElementById('layout-frame-behavior-section')?.toggleAttribute('hidden',partMode||!!customKeyId(layoutSelectedKey));document.getElementById('layout-group-section')?.toggleAttribute('hidden',partMode||selectionCount<2);const countEl=document.getElementById('layout-selection-count');if(countEl)countEl.textContent=selectionCount>1?`${selectionCount} selected`:'Select 2+';document.querySelectorAll('[data-layout-relation]').forEach(btn=>{const need=Number(btn.dataset.minSelection||2);btn.disabled=selectionCount<need;});
  const scopeLabel=document.getElementById('layout-part-scope-label'),sizeLabel=document.getElementById('layout-size-label'),typoScope=document.getElementById('layout-typography-scope'),hLabel=document.getElementById('layout-h-label'),hScope=document.getElementById('layout-h-scope'),vLabel=document.getElementById('layout-v-label'),vScope=document.getElementById('layout-v-scope'),opacityLabel=document.getElementById('layout-opacity-label');if(scopeLabel)scopeLabel.textContent=partMode?partDef.label:'Whole element';if(sizeLabel)sizeLabel.textContent=partMode?'Section text size':'Content size';if(typoScope)typoScope.textContent=partMode?'Selected section':'Per element';if(hLabel)hLabel.textContent=partMode?'Horizontal anchor':'Horizontal content';if(hScope)hScope.textContent=partMode?'Selected section':'Inside block';if(vLabel)vLabel.textContent=partMode?'Vertical anchor':'Vertical content';if(vScope)vScope.textContent=partMode?'Selected section':'Inside block';if(opacityLabel)opacityLabel.textContent=partMode?'Section opacity':'Element opacity';
  if(!has){if(range)range.value='100';if(scaleNumber)scaleNumber.value='100';if(value)value.textContent='100%';el.textContent='Select an element · drag to move · corner to resize';if(title)title.textContent='Element inspector';if(subtitle)subtitle.textContent='Select an element to customize its contents.';return;}
  const px=pxRectFromNormalized(selectedRect),scale=selectedContentScale(),st=selectedLayoutStyle();if(range)range.value=String(scale);if(scaleNumber)scaleNumber.value=String(scale);if(value)value.textContent=scale+'%';if(title)title.textContent=partMode&&partSelectionCount>1?`${partSelectionCount} parts · ${partDef.label} primary`:(selectionCount>1?`${selectionCount} elements · ${def.label} primary`:def.label);if(subtitle)subtitle.textContent=partMode?(partSelectionCount>1?`Drag any selected part to move the group · style controls affect ${partDef.label}`:`${partDef.label} · ${Math.round(px.width)} × ${Math.round(px.height)} px element`):(selectionCount>1?`Primary element · ${Math.round(px.width)} × ${Math.round(px.height)} px · style controls affect ${def.label}`:`${Math.round(px.width)} × ${Math.round(px.height)} px · content ${scale}%`);
  const font=document.getElementById('layout-style-font');if(font)font.value=st.fontFamily||'';const color=document.getElementById('layout-style-color'),hex=document.getElementById('layout-style-color-hex');if(color)color.value=st.textColor||normalizeHexColor(cfg.primaryTextColor,'#ffffff');if(hex)hex.value=st.textColor?st.textColor.toUpperCase():'Theme';const opacity=document.getElementById('layout-style-opacity'),ov=document.getElementById('layout-style-opacity-value');if(opacity)opacity.value=String(st.opacity);if(ov)ov.textContent=st.opacity+'%';
  for(const h of ['auto','left','center','right'])document.getElementById('layout-h-'+h)?.classList.toggle('active',st.hAlign===h);for(const v of ['auto','top','middle','bottom'])document.getElementById('layout-v-'+v)?.classList.toggle('active',st.vAlign===v);
  if(partMode){const ps=selectedPartStyle(),weight=document.getElementById('layout-part-weight'),fontStyle=document.getElementById('layout-part-font-style'),decoration=document.getElementById('layout-part-decoration'),line=document.getElementById('layout-part-line-height'),lineVal=document.getElementById('layout-part-line-height-value'),letter=document.getElementById('layout-part-letter-spacing'),letterVal=document.getElementById('layout-part-letter-spacing-value'),visible=document.getElementById('layout-part-visible'),bgColor=document.getElementById('layout-part-bg-color'),bgOpacity=document.getElementById('layout-part-bg-opacity'),bgOpacityVal=document.getElementById('layout-part-bg-opacity-value'),padX=document.getElementById('layout-part-padding-x'),padY=document.getElementById('layout-part-padding-y'),radius=document.getElementById('layout-part-bg-radius');if(weight)weight.value=ps.fontWeight||'';if(fontStyle)fontStyle.value=ps.fontStyle||'';if(decoration)decoration.value=ps.textDecoration||'';if(line)line.value=String(ps.lineHeight);if(lineVal)lineVal.textContent=ps.lineHeight+'%';if(letter)letter.value=String(ps.letterSpacing);if(letterVal)letterVal.textContent=(Math.round(ps.letterSpacing*100)/100)+'px';if(visible)visible.checked=ps.visible!==false;if(bgColor)bgColor.value=ps.backgroundColor||'#000000';if(bgOpacity)bgOpacity.value=String(ps.backgroundOpacity);if(bgOpacityVal)bgOpacityVal.textContent=ps.backgroundOpacity+'%';if(padX)padX.value=String(ps.paddingX);if(padY)padY.value=String(ps.paddingY);if(radius)radius.value=String(ps.backgroundRadius);if(builtInPartMode){const mode=document.getElementById('layout-built-in-part-mode'),geometry=document.getElementById('layout-built-in-part-geometry');if(mode)mode.value=ps.mode||'flow';geometry?.toggleAttribute('hidden',ps.mode!=='free');for(const [id,key] of [['layout-built-in-part-x','x'],['layout-built-in-part-y','y'],['layout-built-in-part-w','w'],['layout-built-in-part-h','h'],['layout-built-in-part-z','z']]){const input=document.getElementById(id);if(input){input.value=String(Math.round((Number(ps[key])||0)*10)/10);input.disabled=ps.mode!=='free';}}}}
  const fitToggle=document.getElementById('layout-frame-fit-content');if(fitToggle)fitToggle.checked=st.fitContent!==false;if(currentWeatherPartMode){const measured=captureCurrentWeatherPartLayout()[layoutSelectedPart]||CURRENT_WEATHER_PART_FALLBACKS[layoutSelectedPart],ps=selectedPartStyle(),captured=currentWeatherLayoutDraft==='free'?{...measured,...(currentWeatherPartLayoutDraft?.[layoutSelectedPart]||{})}:ps.mode==='free'?{...measured,...ps}:measured;if(!(Number(captured.h)>0))captured.h=measured.h;for(const [id,key] of [['layout-current-part-x','x'],['layout-current-part-y','y'],['layout-current-part-w','w'],['layout-current-part-h','h'],['layout-current-part-z','z']]){const input=document.getElementById(id);if(input)input.value=String(Math.round((Number(captured?.[key])||0)*10)/10);}}
  const recoveryNeeded=selectedLayoutItemNeedsRecovery();el.classList.toggle('layout-needs-recovery',recoveryNeeded);const baseInfo=partMode?(partSelectionCount>1?`${partSelectionCount} parts selected · primary ${partDef.label}`:`${def.label} · ${partDef.label} · ${scale}%`):(selectionCount>1?`${selectionCount} selected · primary ${def.label}`:`${def.label} · ${Math.round(px.width)}×${Math.round(px.height)} · ${scale}%`);el.textContent=recoveryNeeded?`${baseInfo} · OFF-SCREEN · Home or Recover selected`:baseInfo;
}
function beginLayoutPointer(e){
  if(!layoutEditorActive)return;
  const box=e.currentTarget,key=box.dataset.layoutKey,r=layoutEditorRectForKey(key);if(!r)return;const additive=!!(e.shiftKey||e.ctrlKey||e.metaKey),before=layoutSelectionKeys();
  if(additive)selectLayoutBlock(key,false,true);else if(before.includes(key)&&before.length>1){layoutSelectedKey=key;layoutSelectedKeys=before;layoutSelectedPart='whole';layoutSelectedPartKeys=[];const chosen=new Set(before);document.querySelectorAll('.layout-edit-box').forEach(el=>{el.classList.toggle('selected',chosen.has(el.dataset.layoutKey));el.classList.toggle('primary-selected',el.dataset.layoutKey===key);});const picker=document.getElementById('layout-toolbar-block');if(picker)picker.value=key;refreshToolbarCustomActions();refreshLayoutPartPicker();updateLayoutSelectedInfo();}else selectLayoutBlock(key);
  if(additive&&!layoutSelectionKeys().includes(key)){e.preventDefault();return;}const def=layoutEditorDefForKey(key);if(def?.locked){e.preventDefault();return;}pushLayoutHistory();box.setPointerCapture?.(e.pointerId);
  const px=physicalEditorDisplayRect(key,r),mode=e.target?.dataset?.resize?('resize-'+e.target.dataset.resize):'move',groupKeys=mode==='move'&&layoutSelectionKeys().includes(key)?layoutSelectionMovableKeys():[key],startRects={};for(const k of groupKeys){const rr=layoutEditorRectForKey(k);if(rr)startRects[k]=physicalEditorDisplayRect(k,rr);}const groupBoxes=Object.values(startRects),groupBounds=groupBoxes.length?{left:Math.min(...groupBoxes.map(x=>x.left)),top:Math.min(...groupBoxes.map(x=>x.top)),right:Math.max(...groupBoxes.map(x=>x.left+x.width)),bottom:Math.max(...groupBoxes.map(x=>x.top+x.height))}:layoutSelectionBounds(groupKeys);if(groupBounds){groupBounds.width=groupBounds.right-groupBounds.left;groupBounds.height=groupBounds.bottom-groupBounds.top;}const manualResize=mode.startsWith('resize-');if(manualResize&&!customKeyId(key)&&LAYOUT_BLOCK_DEFS[key]){layoutElementStyleDraft[key]={...(layoutElementStyleDraft[key]||{}),fitContent:false};resetBuiltInLayoutFitForKey(key);}const currentWeatherScreenRects=manualResize&&key==='current'&&currentWeatherLayoutDraft==='free'?captureCurrentWeatherPartScreenRects():null,integrationFrameState=manualResize&&customKeyId(key)?LibreDisplayRuntime.getModule('layout').captureIntegrationFreePartScreenRects?.(key):null;
  layoutPointerState={key,mode,pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,start:px,groupKeys,startRects,groupBounds,currentWeatherScreenRects,integrationFrameState};
  e.preventDefault();
}
function moveLayoutPointer(e){
  if(moveCurrentWeatherPartPointer(e))return;
  if(moveBuiltInPartPointer(e))return;
  const st=layoutPointerState;if(!st||!layoutEditorActive)return;
  const def=layoutEditorDefForKey(st.key),dx=e.clientX-st.startX,dy=e.clientY-st.startY,vp=layoutViewportSize();if(!def)return;
  let left=st.start.left,top=st.start.top,width=st.start.width,height=st.start.height,guides=[];
  if(st.mode==='move'){
    const groupKeys=st.groupKeys?.length?st.groupKeys:[st.key],bounds=st.groupBounds||{left:st.start.left,top:st.start.top,width:st.start.width,height:st.start.height,right:st.start.left+st.start.width,bottom:st.start.top+st.start.height};let moveX=editorSnapPx(st.start.left+dx)-st.start.left,moveY=editorSnapPx(st.start.top+dy)-st.start.top;
    moveX=Math.max(-bounds.left,Math.min(vp.width-bounds.right,moveX));moveY=Math.max(-bounds.top,Math.min(vp.height-bounds.bottom,moveY));let moved={left:bounds.left+moveX,top:bounds.top+moveY,width:bounds.width,height:bounds.height};if(!e.altKey){const magnetic=magneticSnapForBounds(moved,layoutSelectionKeys());moveX+=magnetic.dx;moveY+=magnetic.dy;moveX=Math.max(-bounds.left,Math.min(vp.width-bounds.right,moveX));moveY=Math.max(-bounds.top,Math.min(vp.height-bounds.bottom,moveY));guides=magnetic.guides;}
    for(const key of groupKeys){const r=st.startRects?.[key];if(!r)continue;setLayoutEditorRectForKey(key,normalizedRectFromPx({left:r.left+moveX,top:r.top+moveY,width:r.width,height:r.height}));}
  }else{
    const dir=String(st.mode||'').slice(7),right=st.start.left+st.start.width,bottom=st.start.top+st.start.height;
    if(dir.includes('w')){left=editorSnapPx(st.start.left+dx);left=Math.max(0,Math.min(right-def.minW,left));width=right-left;}
    if(dir.includes('e')){width=editorSnapPx(st.start.width+dx);width=Math.max(def.minW,Math.min(vp.width-st.start.left,width));left=st.start.left;}
    if(dir.includes('n')){top=editorSnapPx(st.start.top+dy);top=Math.max(0,Math.min(bottom-def.minH,top));height=bottom-top;}
    if(dir.includes('s')){height=editorSnapPx(st.start.height+dy);height=Math.max(def.minH,Math.min(vp.height-st.start.top,height));top=st.start.top;}
    setLayoutEditorRectForKey(st.key,normalizedRectFromPx({left,top,width,height}));if(st.key==='current'&&st.currentWeatherScreenRects)preserveCurrentWeatherPartsAcrossFrameResize(st.currentWeatherScreenRects);if(st.integrationFrameState)LibreDisplayRuntime.getModule('layout').preserveIntegrationFreePartScreenRects?.(st.integrationFrameState);
  }
  renderLayoutEditorBoxes();if(guides.length)renderLayoutSmartGuides(guides);e.preventDefault();
}
function endLayoutPointer(e){if(endCurrentWeatherPartPointer(e))return;if(endBuiltInPartPointer(e))return;if(layoutPointerState&&(!e||e.pointerId===layoutPointerState.pointerId)){layoutPointerState=null;clearLayoutSmartGuides();renderLayoutEditorBoxes();}}
function setLayoutEditorGrid(v){
  const n=[8,12,16,20,24,32].includes(Number(v))?Number(v):20;
  document.getElementById('layout-editor-layer')?.style.setProperty('--layout-grid-size',n+'px');
  const settings=document.getElementById('s-layout-grid');if(settings)settings.value=String(n);
}
function setLayoutEditorSnap(on){
  const layer=document.getElementById('layout-editor-layer');layer?.classList.toggle('grid-on',!!on);
  const settings=document.getElementById('s-layout-snap');if(settings)settings.checked=!!on;
}
function startLayoutEditor(){
  if(layoutEditorActive)return;
  refreshLayoutSessionViewport();
  layoutEditorOriginal={layoutMode:cfg.layoutMode,layoutBlocks:JSON.parse(JSON.stringify(cfg.layoutBlocks||{})),layoutContentScale:JSON.parse(JSON.stringify(cfg.layoutContentScale||{})),layoutElementStyle:JSON.parse(JSON.stringify(cfg.layoutElementStyle||{})),layoutPartStyle:JSON.parse(JSON.stringify(cfg.layoutPartStyle||{})),currentWeatherLayout:cfg.currentWeatherLayout||'stacked',currentWeatherPartLayout:JSON.parse(JSON.stringify(cfg.currentWeatherPartLayout||{})),layoutGridPx:cfg.layoutGridPx,layoutSnap:cfg.layoutSnap};
  layoutCustomBlocksOriginal=JSON.parse(JSON.stringify(cfg.customBlocks||[]));layoutCustomBlocksDraft=normalizeCustomBlockDraftRects(JSON.parse(JSON.stringify(cfg.customBlocks||[])));
  layoutEditorDraft=ensureLayoutDraft();layoutContentScaleDraft=JSON.parse(JSON.stringify(cfg.layoutContentScale||{}));layoutElementStyleDraft=JSON.parse(JSON.stringify(cfg.layoutElementStyle||{}));layoutPartStyleDraft=JSON.parse(JSON.stringify(cfg.layoutPartStyle||{}));currentWeatherLayoutDraft=cfg.currentWeatherLayout||'stacked';currentWeatherPartLayoutDraft=JSON.parse(JSON.stringify(cfg.currentWeatherPartLayout||{}));layoutSelectedKey='';layoutSelectedKeys=[];layoutSelectedPart='whole';layoutSelectedPartKeys=[];layoutEditorActive=true;layoutScaleEditActive=false;layoutStyleEditField='';layoutPartFineEditField='';layoutUndoStack=[];layoutRedoStack=[];updateLayoutHistoryButtons();
  if(physicalEditorGeometry&&!anchorPhysicalEditorDraft()){layoutEditorActive=false;throw new Error('Physical Pi coordinates could not be mapped to every saved layout rectangle');}
  const liveSavedLayout=layoutEditorOriginal.layoutMode==='custom'&&Object.keys(LAYOUT_BLOCK_DEFS).every(key=>validStoredLayoutRect(layoutEditorOriginal.layoutBlocks[key]));
  ownerLiveEditorAnchors=captureOwnerLiveEditorAnchors();
  cfg.layoutMode='custom';cfg.layoutBlocks=JSON.parse(JSON.stringify(layoutEditorDraft));
  document.body.classList.add('custom-layout','layout-editing');
  if(!liveSavedLayout)for(const [key,r] of Object.entries(layoutEditorDraft))applyOneLayoutRect(key,r);
  if(liveSavedLayout&&document.querySelectorAll('#custom-block-layer > .custom-block').length===layoutCustomBlocksDraft.length)updateCustomBlockUniversalStates(layoutCustomBlocksDraft);
  else renderCustomBlocks(layoutCustomBlocksDraft);
  customBlockRenderSignature=LibreDisplayRuntime.getModule('blocks').customBlockSignature(layoutCustomBlocksDraft);
  const layer=document.getElementById('layout-editor-layer'),toolbar=document.getElementById('layout-toolbar'),props=document.getElementById('layout-properties');
  layer?.classList.add('show');toolbar?.classList.add('show');props?.classList.add('show');
  layer?.setAttribute('aria-hidden','false');toolbar?.setAttribute('aria-hidden','false');props?.setAttribute('aria-hidden','false');initLayoutInspectorDrag();restoreLayoutInspectorPosition();
  const grid=Number(document.getElementById('s-layout-grid')?.value)||cfg.layoutGridPx||20,snap=document.getElementById('s-layout-snap')?.checked!==false;
  const gridSel=document.getElementById('layout-toolbar-grid');if(gridSel)gridSel.value=String(grid);
  const blockSel=document.getElementById('layout-toolbar-block');if(blockSel)blockSel.value='';
  const snapEl=document.getElementById('layout-toolbar-snap');if(snapEl)snapEl.checked=snap;const smart=document.getElementById('layout-toolbar-smart-guides');if(smart)smart.checked=true;
  setLayoutEditorGrid(grid);setLayoutEditorSnap(snap);setLayoutSmartGuides(true);if(!liveSavedLayout)applyLayoutEditorContentScalePreview();renderLayoutEditorBoxes();
  document.addEventListener('pointermove',moveLayoutPointer,{passive:false});document.addEventListener('pointerup',endLayoutPointer);
}
function layoutEditorPreviewState(){
  if(!layoutEditorActive)return null;
  return {layoutMode:'custom',layoutBlocks:JSON.parse(JSON.stringify(layoutEditorDraft||{})),layoutContentScale:JSON.parse(JSON.stringify(layoutContentScaleDraft||{})),layoutElementStyle:JSON.parse(JSON.stringify(layoutElementStyleDraft||{})),layoutPartStyle:JSON.parse(JSON.stringify(layoutPartStyleDraft||{})),currentWeatherLayout:currentWeatherLayoutDraft||'stacked',currentWeatherPartLayout:JSON.parse(JSON.stringify(currentWeatherPartLayoutDraft||{})),customBlocks:JSON.parse(JSON.stringify(layoutCustomBlocksDraft||[])),layoutGridPx:Number(document.getElementById('layout-toolbar-grid')?.value)||cfg.layoutGridPx||20,layoutSnap:document.getElementById('layout-toolbar-snap')?.checked!==false};
}
let layoutSaveInFlight=false;
async function saveLayoutEditor(){
  if(!layoutEditorActive||layoutSaveInFlight)return;
  layoutSaveInFlight=true;
  const saveButton=document.getElementById('layout-save');
  if(saveButton){saveButton.disabled=true;saveButton.textContent='Saving…';}
  try{
    cfg.layoutMode='custom';cfg.layoutBlocks=JSON.parse(JSON.stringify(layoutEditorDraft));cfg.layoutContentScale=JSON.parse(JSON.stringify(layoutContentScaleDraft));cfg.layoutElementStyle=JSON.parse(JSON.stringify(layoutElementStyleDraft));cfg.layoutPartStyle=JSON.parse(JSON.stringify(layoutPartStyleDraft));cfg.currentWeatherLayout=currentWeatherLayoutDraft;cfg.currentWeatherPartLayout=JSON.parse(JSON.stringify(currentWeatherPartLayoutDraft||{}));cfg.customBlocks=JSON.parse(JSON.stringify(layoutCustomBlocksDraft));customBlockRenderSignature='';
    cfg.layoutGridPx=Number(document.getElementById('layout-toolbar-grid')?.value)||20;
    cfg.layoutSnap=document.getElementById('layout-toolbar-snap')?.checked!==false;
    const persisted=await saveCfg();
    if(!persisted?.ok||persisted?.verified!==true){
      alert('Could not verify this Arrange layout on the display. The editor will stay open so you can retry; no unverified layout will be treated as saved. '+(persisted?.error||'Server persistence verification failed.'));
      return;
    }
    stopLayoutEditorUi();layoutEditorOriginal=null;layoutCustomBlocksOriginal=[];applyUiCustomization(cfg);updateLayoutModeStatus(cfg);
    requestAnimationFrame(()=>{applyUiCustomization(cfg);updateLayoutModeStatus(cfg);LibreDisplayRuntime.getModule('layout').scheduleBuiltInLayoutAutoFitDeferred?.();});
    const displayApply=await LibreDisplayRuntime.getModule('layout').requestSavedLayoutDisplayApply();
    if((LAYOUT_PREVIEW_MODE||LibreDisplayRuntime.getModule('bootstrap').PAGE_PARAMS.get('nativeLive')==='1')&&window.parent!==window){
      if(LAYOUT_PREVIEW_MODE&&!displayApply.ok)console.warn('Arrange layout saved, but the target display reload request could not be delivered immediately.',displayApply.error||'');
      notifyLayoutPreviewParent('saved');
    }
  }finally{
    layoutSaveInFlight=false;
    if(saveButton){saveButton.disabled=false;saveButton.textContent='Save & Lock';}
  }
}
// Preserve the compatibility bridge for legacy bare-identifier callers.
LibreDisplayRuntime.exposeModule("layout", {customLayoutPartDefs,normalizePartStyleValue,normalizePartStyleMap,normalizeBuiltInPartStyleTree,partStyleHasOverride,partStyleExtras,customPartFontSize,buildCustomLayoutPartCss,applyBuiltInPartFlowOffsets,scheduleBuiltInPartFlowOffsets,withNeutralizedBuiltInPartScale,layoutInspectorPositionKey,layoutInspectorClamp,setLayoutInspectorPosition,restoreLayoutInspectorPosition,resetLayoutInspectorPosition,keepLayoutInspectorOnScreen,toggleLayoutInspectorCollapse,initLayoutInspectorDrag,layoutHistorySnapshot,updateLayoutHistoryButtons,pushLayoutHistory,restoreLayoutHistorySnapshot,undoLayoutEditor,redoLayoutEditor,clamp01,readLayoutViewport,layoutViewportSize,refreshLayoutSessionViewport,normalizedRectFromPx,pxRectFromNormalized,validLayoutRect,validStoredLayoutRect,cloneLayoutRect,sanitizeLayoutRect,layoutRectForDisplay,clearCustomLayoutStyles,applyOneLayoutRect,applyCustomLayout,applyBuiltInElementStyles,clearBuiltInLayoutAutoFit,clampLayoutFit,calendarFitScale,forecastFitScale,currentWeatherFitScale,clockFitScale,syncWeatherDetailsArrangeGrid,weatherDetailsFitScale,weatherDetailsRequiredWidth,ensureWeatherDetailsContentBoundary,resetBuiltInLayoutFitForKey,measureBuiltInLayoutFitForKey,updateBuiltInLayoutAutoFit,scheduleBuiltInLayoutAutoFit,scheduleBuiltInLayoutAutoFitDeferred,bindBuiltInLayoutAutoFitObserver,builtInLayoutAutoFitSnapshot,setBuiltInLayoutAutoFitSuspended,updateLayoutModeStatus,layoutVisualRect,gridTrackPixels,defaultFineBlockFallback,measureDefaultLayoutRects,ensureLayoutDraft,layoutSnapPx,editorSnapPx,renderLayoutEditorBoxes,appendLayoutEditBox,setPhysicalEditorGeometry,clearPhysicalEditorGeometry,physicalEditorSnapshotState,physicalDraftFootprintDeltaForEditor,physicalEditorDisplayRect,physicalEditorFootprint,physicalPartFootprint,physicalEditorIsMapped,usesOwnerLiveEditorScene,markPhysicalPartEdited,physicalPartWasEdited,refreshLayoutToolbarBlockOptions,layoutEditorRectForKey,layoutEditorDefForKey,setLayoutEditorRectForKey,selectedPartDefs,selectedPartDefinition,selectedPartStyle,setSelectedPartStyleValue,setSelectedPartFineStyle,finishSelectedPartFineStyleEdit,selectedContentScale,applyLayoutEditorContentScalePreview,setSelectedContentScale,finishSelectedContentScaleEdit,resetSelectedContentScale,selectedLayoutStyle,layoutFrameFitContentEnabled,setSelectedFrameFitContent,applyLayoutInspectorPreview,setSelectedLayoutStyle,finishSelectedLayoutStyleEdit,setSelectedLayoutColorHex,resetSelectedStyleScope,selectLayoutPart,layoutPartSelectionKeys,refreshLayoutPartPicker,placeSelectedLayoutBlock,alignSelectedLayoutBlockAxis,layoutSelectionKeyIsValid,layoutSelectionKeys,layoutSelectionMovableKeys,layoutSelectionBounds,clearLayoutSmartGuides,renderLayoutSmartGuides,layoutSmartGuidesOn,setLayoutSmartGuides,layoutSnapCandidate,bestMagneticAxisSnap,magneticSnapForScreenRect,layoutBlockAlignmentRects,customPartAlignmentRects,builtInPartAlignmentRects,genericPartAlignmentRects,magneticSnapForBounds,applyLayoutSelectionRelationship,selectLayoutBlock,viewportRectHasVisibleArea,selectedLayoutItemNeedsRecovery,updateLayoutSelectedInfo,beginLayoutPointer,moveLayoutPointer,endLayoutPointer,currentWeatherMovablePartDef,currentWeatherPartElement,writeBuiltInPartStyle,captureCurrentWeatherPartLayout,captureCurrentWeatherPartScreenRects,preserveCurrentWeatherPartsAcrossFrameResize,ensureCurrentWeatherFreeLayout,setCurrentWeatherPartGeometry,resetCurrentWeatherPartArrangement,resetCurrentWeatherArrangement,renderCurrentWeatherPartBoxes,beginCurrentWeatherPartPointer,moveCurrentWeatherPartPointer,endCurrentWeatherPartPointer,placeSelectedBuiltInPart,builtInPartDef,builtInPartTargets,captureBuiltInPartGeometry,ensureBuiltInPartFreeLayout,setBuiltInPartMode,setBuiltInPartGeometry,resetBuiltInPartArrangement,resetAllBuiltInPartArrangements,renderBuiltInPartBoxes,beginBuiltInPartPointer,moveBuiltInPartPointer,endBuiltInPartPointer,buildBuiltInPartLayoutCss,builtInPartScaleAnchorX,setLayoutEditorGrid,setLayoutEditorSnap,startLayoutEditor,layoutEditorPreviewState,saveLayoutEditor}, {
  "LAYOUT_BLOCK_DEFS": {configurable:true,get:()=>LAYOUT_BLOCK_DEFS},
  "LAYOUT_PART_DEFS": {configurable:true,get:()=>LAYOUT_PART_DEFS},
  "CUSTOM_LAYOUT_PART_DEFS": {configurable:true,get:()=>CUSTOM_LAYOUT_PART_DEFS},
  "GENERIC_CUSTOM_PART_DEFS": {configurable:true,get:()=>GENERIC_CUSTOM_PART_DEFS},
  "LAYOUT_PART_FONT_FAMILIES": {configurable:true,get:()=>LAYOUT_PART_FONT_FAMILIES},
  "LAYOUT_INSPECTOR_POS_KEY": {configurable:true,get:()=>LAYOUT_INSPECTOR_POS_KEY},
  "REMOTE_LAYOUT_INSPECTOR_POS_KEY": {configurable:true,get:()=>REMOTE_LAYOUT_INSPECTOR_POS_KEY},
  "layoutInspectorDragState": {configurable:true,get:()=>layoutInspectorDragState,set:(value)=>{layoutInspectorDragState=value;}},
  "layoutEditorActive": {configurable:true,get:()=>layoutEditorActive,set:(value)=>{layoutEditorActive=value;}},
  "layoutSessionViewport": {configurable:true,get:()=>layoutSessionViewport,set:(value)=>{layoutSessionViewport=value;}},
  "layoutEditorDraft": {configurable:true,get:()=>layoutEditorDraft,set:(value)=>{layoutEditorDraft=value;}},
  "layoutEditorOriginal": {configurable:true,get:()=>layoutEditorOriginal,set:(value)=>{layoutEditorOriginal=value;}},
  "layoutSelectedKey": {configurable:true,get:()=>layoutSelectedKey,set:(value)=>{layoutSelectedKey=value;}},
  "layoutSelectedKeys": {configurable:true,get:()=>layoutSelectedKeys,set:(value)=>{layoutSelectedKeys=Array.isArray(value)?value:[];}},
  "layoutSelectedPartKeys": {configurable:true,get:()=>layoutSelectedPartKeys,set:(value)=>{layoutSelectedPartKeys=Array.isArray(value)?value:[];}},
  "layoutPointerState": {configurable:true,get:()=>layoutPointerState,set:(value)=>{layoutPointerState=value;}},
  "layoutContentScaleDraft": {configurable:true,get:()=>layoutContentScaleDraft,set:(value)=>{layoutContentScaleDraft=value;}},
  "layoutElementStyleDraft": {configurable:true,get:()=>layoutElementStyleDraft,set:(value)=>{layoutElementStyleDraft=value;}},
  "layoutPartStyleDraft": {configurable:true,get:()=>layoutPartStyleDraft,set:(value)=>{layoutPartStyleDraft=value;}},
  "layoutSelectedPart": {configurable:true,get:()=>layoutSelectedPart,set:(value)=>{layoutSelectedPart=value;}},
  "layoutScaleEditActive": {configurable:true,get:()=>layoutScaleEditActive,set:(value)=>{layoutScaleEditActive=value;}},
  "layoutStyleEditField": {configurable:true,get:()=>layoutStyleEditField,set:(value)=>{layoutStyleEditField=value;}},
  "layoutPartFineEditField": {configurable:true,get:()=>layoutPartFineEditField,set:(value)=>{layoutPartFineEditField=value;}},
  "currentWeatherLayoutDraft": {configurable:true,get:()=>currentWeatherLayoutDraft,set:(value)=>{currentWeatherLayoutDraft=value;}},
  "CURRENT_WEATHER_PART_FALLBACKS": {configurable:true,get:()=>CURRENT_WEATHER_PART_FALLBACKS},
  "currentWeatherPartLayoutDraft": {configurable:true,get:()=>currentWeatherPartLayoutDraft,set:(value)=>{currentWeatherPartLayoutDraft=value&&typeof value==='object'?value:{};}},
  "currentWeatherPartPointerState": {configurable:true,get:()=>currentWeatherPartPointerState,set:(value)=>{currentWeatherPartPointerState=value;}},
  "layoutUndoStack": {configurable:true,get:()=>layoutUndoStack,set:(value)=>{layoutUndoStack=value;}},
  "layoutRedoStack": {configurable:true,get:()=>layoutRedoStack,set:(value)=>{layoutRedoStack=value;}},
  "builtInLayoutAutoFitRaf": {configurable:true,get:()=>builtInLayoutAutoFitRaf,set:(value)=>{builtInLayoutAutoFitRaf=value;}},
  "builtInLayoutAutoFitObserver": {configurable:true,get:()=>builtInLayoutAutoFitObserver,set:(value)=>{builtInLayoutAutoFitObserver=value;}},
  "builtInLayoutAutoFitResizeObserver": {configurable:true,get:()=>builtInLayoutAutoFitResizeObserver,set:(value)=>{builtInLayoutAutoFitResizeObserver=value;}},
  "layoutSaveInFlight": {configurable:true,get:()=>layoutSaveInFlight,set:(value)=>{layoutSaveInFlight=value;}}
}, {globalFunctions:['customLayoutPartDefs','normalizePartStyleValue','normalizePartStyleMap','normalizeBuiltInPartStyleTree','partStyleExtras','buildCustomLayoutPartCss','restoreLayoutInspectorPosition','resetLayoutInspectorPosition','keepLayoutInspectorOnScreen','toggleLayoutInspectorCollapse','initLayoutInspectorDrag','updateLayoutHistoryButtons','pushLayoutHistory','undoLayoutEditor','redoLayoutEditor','layoutViewportSize','refreshLayoutSessionViewport','normalizedRectFromPx','pxRectFromNormalized','validLayoutRect','validStoredLayoutRect','cloneLayoutRect','applyOneLayoutRect','applyCustomLayout','applyBuiltInElementStyles','scheduleBuiltInLayoutAutoFit','updateLayoutModeStatus','measureDefaultLayoutRects','renderLayoutEditorBoxes','layoutEditorRectForKey','layoutEditorDefForKey','setLayoutEditorRectForKey','setSelectedPartFineStyle','finishSelectedPartFineStyleEdit','setSelectedContentScale','finishSelectedContentScaleEdit','resetSelectedContentScale','setSelectedLayoutStyle','finishSelectedLayoutStyleEdit','setSelectedLayoutColorHex','resetSelectedStyleScope','selectLayoutPart','placeSelectedLayoutBlock','selectLayoutBlock','moveLayoutPointer','endLayoutPointer','setLayoutEditorGrid','setLayoutEditorSnap','startLayoutEditor','saveLayoutEditor'],globalStates:['layoutEditorActive','layoutSelectedKey']});
}
// End source section: /js/layout/index.js
// LibreDisplay source section: /js/layout/integration-layout.js
{
// Internal Arrange support for integration blocks.
// Plugins can expose stable section/subsection selectors through manifest.layoutParts.
const integrationsApi=LibreDisplayRuntime.getModule('integrations');
const blocksApi=LibreDisplayRuntime.getModule('blocks');
const layoutApi=LibreDisplayRuntime.getModule('layout');
const {escHtml}=LibreDisplayRuntime.getModule('shared');
const APPLIED_ATTR='data-ld-internal-layout-applied';
const AUTO_ARRANGE_ATTR='data-ld-arrange-key';
const AUTO_ARRANGE_PREFIX='auto-';
const TRACKED_STYLE_PROPS=['position','left','right','top','bottom','width','height','zIndex','order','display','flex','flexDirection','flexWrap','gridTemplateColumns','gap','alignItems','justifyContent','minWidth','minHeight','maxWidth','maxHeight','fontSize','fontFamily','color','opacity','fontWeight','lineHeight','letterSpacing','textAlign','translate'];
const originalAppliedState=new WeakMap();
const originalContentState=new WeakMap();
const trackedContentByBlock=new WeakMap();
const watchedBlocks=new WeakMap();
const watchedBlockRecords=new Set();
let integrationObserverTelemetry={created:0,active:0,callbacks:0,coalesced:0,applies:0,totalApplyMs:0,maxApplyMs:0,lastApplyMs:0};
let selectedBlockId='';
let selectedPartKey='';
let internalPartScope='major';
let pointerState=null;
let refreshRaf=0;
function internalClamp(value,min,max,fallback=min){const n=Number(value);return Number.isFinite(n)?Math.max(min,Math.min(max,n)):fallback;}
function cleanKey(value){return String(value||'').replace(/[^A-Za-z0-9_-]/g,'').slice(0,64);}
function selectedIntegrationBlock(){const id=blocksApi.customKeyId(layoutApi.layoutSelectedKey);if(!id)return null;const block=blocksApi.customBlockById(id,blocksApi.layoutCustomBlocksDraft);return blocksApi.blockSupportsInternalLayout?.(block)?block:null;}
function blockElement(block){return block?document.querySelector(`.custom-block[data-block-id="${CSS.escape(block.id)}"]`):null;}
function manifestForBlock(block){return integrationsApi.integrationManifest(block?.config?.plugin)||null;}
function normalizePartDef(raw,index=0){if(!raw||typeof raw!=='object')return null;const key=cleanKey(raw.key);const selector=String(raw.selector||raw.selectors||'').trim();if(!key||!selector)return null;return {key,label:String(raw.label||key).slice(0,80),selector,parent:cleanKey(raw.parent),order:internalClamp(raw.order,-200,200,index*10),container:raw.container===true,movable:raw.movable!==false,root:raw.root===true,visibilitySetting:cleanKey(raw.visibilitySetting)};}
const directTextNodes=el=>el?[...el.childNodes].filter(node=>node.nodeType===3):[];
const directTextValue=el=>directTextNodes(el).map(node=>node.nodeValue||'').join('');
const autoArrangeHash=value=>{let h=2166136261;for(const ch of String(value||'')){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0).toString(36);};
const autoArrangePath=(el,blockEl)=>{const bits=[];let current=el,guard=0;while(current&&current!==blockEl&&guard++<18){const parent=current.parentElement;if(!parent)break;const siblings=[...parent.children].filter(x=>x.tagName===current.tagName),index=Math.max(0,siblings.indexOf(current));const stable=[...current.attributes].filter(a=>a.name.startsWith('data-')&&!['data-ld-arrange-key','data-ld-internal-layout-applied','data-ld-layout-clone','data-ld-arrange-label'].includes(a.name)).sort((a,b)=>a.name.localeCompare(b.name)).slice(0,2).map(a=>`${a.name}=${a.value}`).join('|');bits.unshift(`${current.tagName.toLowerCase()}:${index}${stable?`:${stable}`:''}`);current=parent;}return bits.join('>');};
const autoArrangeCandidate=el=>{if(!el||!el.tagName)return false;const tag=el.tagName.toUpperCase();if(['SCRIPT','STYLE','TEMPLATE','NOSCRIPT','META','LINK','OPTION'].includes(tag))return false;if(el.closest?.('[data-ld-layout-clone="1"]'))return false;if(el.namespaceURI==='http://www.w3.org/2000/svg'&&tag!=='SVG')return false;const direct=directTextValue(el).trim(),explicitLabel=el.hasAttribute('data-ld-arrange-label')||el.hasAttribute('aria-label')||el.hasAttribute('title')||el.hasAttribute('alt'),punctuationOnly=direct&&/^[\s·•|—–:;,./\-]+$/.test(direct);if(punctuationOnly&&!explicitLabel)return false;return !!(explicitLabel||direct||el.children.length===0||['A','BUTTON','IMG','IFRAME','VIDEO','AUDIO','CANVAS','SVG','INPUT','TEXTAREA','SELECT','PROGRESS','METER','HR'].includes(tag)||el.hasAttribute('role'));};
const autoArrangeLabel=(el,index)=>{const direct=directTextValue(el).replace(/\s+/g,' ').trim(),hint=String(el.getAttribute?.('data-ld-arrange-label')||el.getAttribute?.('aria-label')||el.getAttribute?.('alt')||el.getAttribute?.('title')||direct||'').trim();if(hint)return hint.slice(0,56);const classes=(typeof el.className==='string'?el.className:'').split(/\s+/).filter(x=>x&&!x.startsWith('ld-')).slice(0,2).join(' ');return `${classes||el.tagName.toLowerCase()} ${index+1}`.slice(0,56);};
const autoDiscoveredPartDefs=(block,baseDefs)=>{const blockEl=blockElement(block);if(!blockEl)return [];const root=blockEl.querySelector('.custom-block-card')||blockEl,explicitByElement=new Map();for(const def of baseDefs){let matches=[];try{matches=[...root.querySelectorAll(def.selector)].filter(el=>!el.closest?.('[data-ld-layout-clone="1"]'));}catch{}for(const el of matches){const rows=explicitByElement.get(el)||[];rows.push({def,count:matches.length});explicitByElement.set(el,rows);}}const candidates=[...root.querySelectorAll('*')].filter(autoArrangeCandidate),keyByElement=new Map();for(const el of candidates){const exact=explicitByElement.get(el)||[];if(exact.some(row=>row.count===1))continue;const key=`${AUTO_ARRANGE_PREFIX}${autoArrangeHash(autoArrangePath(el,blockEl))}`;el.setAttribute(AUTO_ARRANGE_ATTR,key);keyByElement.set(el,key);}const out=[];let index=0;for(const [el,key] of keyByElement){let parentKey='',parent=el.parentElement;while(parent&&parent!==blockEl){if(keyByElement.has(parent)){parentKey=keyByElement.get(parent);break;}const exact=explicitByElement.get(parent)||[];if(exact.length){parentKey=exact[0].def.key;break;}parent=parent.parentElement;}if(!parentKey)parentKey=integrationRootKey(baseDefs);out.push({key,label:autoArrangeLabel(el,index),selector:`[${AUTO_ARRANGE_ATTR}="${key}"]`,parent:parentKey,order:internalClamp([...el.parentElement.children].indexOf(el)*10,-200,200,index*10),container:el.children.length>0,movable:true,root:false,visibilitySetting:'',auto:true});index++;}return out;};
const shouldDiscoverAutoParts=block=>{const store=layoutStore(block,false),styles=block?.config?._partStyles&&typeof block.config._partStyles==='object'?block.config._partStyles:{};return !!layoutApi.layoutEditorActive||Object.keys(store).some(key=>key.startsWith(AUTO_ARRANGE_PREFIX))||Object.keys(styles).some(key=>key.startsWith(AUTO_ARRANGE_PREFIX));};
function integrationPartDefs(block,manifest=manifestForBlock(block)){
  const ordinary=block?.type!=='integration';
  const outer={key:'outer',label:ordinary?'Element canvas':'Integration canvas',selector:'.custom-block-card',parent:'',order:-100,container:true,movable:false,root:true};
  const title={key:'blockTitle',label:'Element title / header',selector:'.custom-block-title',parent:'outer',order:0,container:false,movable:true,root:false};
  const raw=ordinary?(blocksApi.blockLayoutParts?.(block)||[]):(integrationsApi.integrationLayoutParts?.(manifest)||[]);
  const defs=[outer,title];let index=0;
  for(const item of raw){const def=normalizePartDef(item,index++);if(!def||defs.some(x=>x.key===def.key))continue;if(!def.parent)def.parent='outer';defs.push(def);}
  if(shouldDiscoverAutoParts(block))for(const def of autoDiscoveredPartDefs(block,defs))if(!defs.some(x=>x.key===def.key))defs.push(def);
  return defs;
}
function integrationRootKey(defs){const root=defs.find(x=>x.root&&x.key!=='outer');return root?.key||'outer';}
function majorIntegrationParts(defs){const root=integrationRootKey(defs);return defs.filter(x=>x.movable!==false&&x.parent===root);}
function pickerIntegrationParts(defs){if(internalPartScope==='details')return defs.filter(x=>x.key!=='outer'&&x.movable!==false);const major=majorIntegrationParts(defs);return major.length?major:defs.filter(x=>x.key!=='outer'&&x.movable!==false);}
function topMajorAncestor(def,defs){const major=new Set(majorIntegrationParts(defs).map(x=>x.key));let current=def,guard=0;while(current&&guard++<12){if(major.has(current.key))return current;current=defs.find(x=>x.key===current.parent);}return majorIntegrationParts(defs)[0]||def;}
function partDepth(def,defs){let depth=0,current=def,guard=0;while(current?.parent&&guard++<18){depth++;current=defs.find(x=>x.key===current.parent);}return depth;}
function leafIntegrationParts(defs){const parentKeys=new Set(defs.filter(x=>x.movable!==false&&x.parent).map(x=>x.parent));return defs.filter(x=>x.key!=='outer'&&x.movable!==false&&!parentKeys.has(x.key));}
function descendantLeafParts(def,defs){if(!def)return [];const children=new Map();for(const row of defs){if(!row.parent)continue;const list=children.get(row.parent)||[];list.push(row);children.set(row.parent,list);}const out=[],walk=(row,guard=0)=>{if(!row||guard>18)return;const kids=(children.get(row.key)||[]).filter(x=>x.movable!==false);if(!kids.length){if(row.key!=='outer'&&row.movable!==false)out.push(row);return;}for(const kid of kids)walk(kid,guard+1);};walk(def);return out;}
function pickerLabel(def,defs){if(internalPartScope!=='details')return def.label;const chain=[];let current=def,guard=0;while(current&&current.key!=='outer'&&guard++<8){if(current.movable!==false)chain.unshift(current.label);current=defs.find(x=>x.key===current.parent);}return chain.join(' › ')||def.label;}
function outlinedIntegrationParts(defs){if(internalPartScope!=='details'){const major=majorIntegrationParts(defs);return major.length?major:pickerIntegrationParts(defs);}const selected=defs.find(x=>x.key===selectedPartKey),leaves=leafIntegrationParts(defs),keys=new Set(leaves.map(x=>x.key));if(selected){keys.add(selected.key);for(const child of descendantLeafParts(selected,defs))keys.add(child.key);}return defs.filter(x=>keys.has(x.key)).sort((a,b)=>partDepth(a,defs)-partDepth(b,defs));}
function setIntegrationInternalScope(value){internalPartScope=value==='details'?'details':'major';const block=selectedIntegrationBlock();if(block){const defs=integrationPartDefs(block),allowed=pickerIntegrationParts(defs),current=defs.find(x=>x.key===selectedPartKey);if(internalPartScope==='details'&&current){const leaves=descendantLeafParts(current,defs);if(leaves.length)selectedPartKey=leaves[0].key;}if(!allowed.some(x=>x.key===selectedPartKey)){const next=internalPartScope==='major'&&current?topMajorAncestor(current,defs):allowed[0];selectedPartKey=next?.key||'';}try{layoutApi.selectLayoutPart?.(selectedPartKey);}catch{}}refreshIntegrationInternalLayoutInspector();}
function layoutStore(block,create=false){if(!block)return {};block.config=block.config||{};let store=block.config._internalLayout;if(!store||typeof store!=='object'||Array.isArray(store)){if(!create)return {};store={};block.config._internalLayout=store;}return store;}
function rowFor(block,key,create=false){const store=layoutStore(block,create);let row=store[key];if(!row||typeof row!=='object'||Array.isArray(row)){if(!create)return {};row={};store[key]=row;}return row;}
function normalizedRow(raw,def){const row=raw&&typeof raw==='object'?raw:{},content=value=>value===undefined||value===null?null:String(value);return {mode:row.mode==='free'&&def?.movable!==false?'free':'flow',order:internalClamp(row.order,-200,200,def?.order||0),x:internalClamp(row.x,0,100,0),y:internalClamp(row.y,0,100,0),w:internalClamp(row.w,5,100,100),h:internalClamp(row.h,0,100,0),z:Math.round(internalClamp(row.z,0,99,0)),preserveFlow:row.preserveFlow===true,originX:internalClamp(row.originX,0,100,internalClamp(row.x,0,100,0)),originY:internalClamp(row.originY,0,100,internalClamp(row.y,0,100,0)),freeSize:row.freeSize===true,hidden:row.hidden===true,direction:['row','column'].includes(row.direction)?row.direction:'auto',columns:Math.round(internalClamp(row.columns,0,3,0)),gap:internalClamp(row.gap,0,60,8),align:['start','center','end','stretch'].includes(row.align)?row.align:'auto',justify:['start','center','end','space-between','space-around'].includes(row.justify)?row.justify:'auto',contentText:content(row.contentText),contentHref:content(row.contentHref),contentSrc:content(row.contentSrc),contentAlt:content(row.contentAlt)};}
function rowHasOverride(raw,def){if(!raw||typeof raw!=='object'||!Object.keys(raw).length)return false;const r=normalizedRow(raw,def);return r.mode==='free'||r.hidden||r.order!==(def?.order||0)||r.direction!=='auto'||r.columns!==0||r.gap!==8||r.align!=='auto'||r.justify!=='auto'||r.z!==0||r.contentText!==null||r.contentHref!==null||r.contentSrc!==null||r.contentAlt!==null;}
function firstMatch(blockEl,def){return allMatches(blockEl,def)[0]||null;}
function allMatches(blockEl,def){if(!blockEl||!def)return [];try{return [...blockEl.querySelectorAll(def.selector)].filter(el=>!el.closest?.('[data-ld-layout-clone="1"]'));}catch{return [];}}
const contentOverrideFields=['contentText','contentHref','contentSrc','contentAlt'];
const hasContentOverride=row=>contentOverrideFields.some(field=>row?.[field]!==null&&row?.[field]!==undefined);
const safeContentUrl=(value,field)=>{const raw=String(value??'').trim();if(!raw)return '';if(raw.startsWith('/')||raw.startsWith('./')||raw.startsWith('../')||raw.startsWith('#'))return raw;try{const u=new URL(raw,location.href),allowed=field==='contentHref'?['http:','https:','mailto:','tel:']:['http:','https:'];return allowed.includes(u.protocol)?raw:null;}catch{return null;}};
const contentTrackSet=blockEl=>{let set=trackedContentByBlock.get(blockEl);if(!set){set=new Set();trackedContentByBlock.set(blockEl,set);}return set;};
const captureContentState=(blockEl,el,key)=>{let state=originalContentState.get(el);if(!state){const nodes=directTextNodes(el);state={key,textNodes:[...nodes],textValues:nodes.map(node=>node.nodeValue||''),createdTextNode:null,href:el.getAttribute?.('href'),src:el.getAttribute?.('src'),alt:el.getAttribute?.('alt'),lastText:null,lastHref:null,lastSrc:null,lastAlt:null};originalContentState.set(el,state);contentTrackSet(blockEl).add(el);}state.key=key;return state;};
const restoreAttr=(el,name,value)=>{if(value===null||value===undefined)el.removeAttribute?.(name);else el.setAttribute?.(name,value);};
const restoreTextState=(el,state)=>{if(state.createdTextNode?.parentNode===el)state.createdTextNode.remove();state.createdTextNode=null;for(let i=0;i<state.textNodes.length;i++)if(state.textNodes[i]?.parentNode===el&&state.textNodes[i].nodeValue!==state.textValues[i])state.textNodes[i].nodeValue=state.textValues[i];};
const restoreContentState=(el,state)=>{if(state.lastText!==null)restoreTextState(el,state);if(state.lastHref!==null)restoreAttr(el,'href',state.href);if(state.lastSrc!==null)restoreAttr(el,'src',state.src);if(state.lastAlt!==null)restoreAttr(el,'alt',state.alt);state.lastText=state.lastHref=state.lastSrc=state.lastAlt=null;};
const updateTextOriginIfProviderChanged=(el,state)=>{if(state.lastText===null)return;const nodes=directTextNodes(el),current=nodes.map(node=>node.nodeValue||'').join(''),sameNodes=nodes.length===state.textNodes.length&&nodes.every((node,i)=>node===state.textNodes[i]);if(!sameNodes||current!==state.lastText){state.textNodes=[...nodes];state.textValues=nodes.map(node=>node.nodeValue||'');state.createdTextNode=null;}};
const applyTextOverride=(el,state,value)=>{updateTextOriginIfProviderChanged(el,state);let nodes=directTextNodes(el);if(!nodes.length&&el.children.length===0){const node=document.createTextNode('');el.appendChild(node);state.createdTextNode=node;nodes=[node];}if(!nodes.length)return;const desired=String(value??'');if(nodes[0].nodeValue!==desired)nodes[0].nodeValue=desired;for(let i=1;i<nodes.length;i++)if(nodes[i].nodeValue!=='')nodes[i].nodeValue='';state.lastText=desired;};
const syncAttrOverride=(el,state,field,attr,value)=>{const lastKey=`last${field}`,originKey=field.toLowerCase();if(value===null||value===undefined){if(state[lastKey]!==null){restoreAttr(el,attr,state[originKey]);state[lastKey]=null;}return;}const safe=attr==='href'||attr==='src'?safeContentUrl(value,attr==='href'?'contentHref':'contentSrc'):String(value);if(safe===null){if(state[lastKey]!==null){restoreAttr(el,attr,state[originKey]);state[lastKey]=null;}return;}const current=el.getAttribute?.(attr);if(state[lastKey]!==null&&current!==state[lastKey])state[originKey]=current;if(safe===''){if(current!==null)el.removeAttribute?.(attr);}else if(current!==safe)el.setAttribute?.(attr,safe);state[lastKey]=safe;};
const syncElementContent=(blockEl,el,key,row)=>{const state=captureContentState(blockEl,el,key);if(row.contentText===null){if(state.lastText!==null){restoreTextState(el,state);state.lastText=null;}}else applyTextOverride(el,state,row.contentText);syncAttrOverride(el,state,'Href','href',row.contentHref);syncAttrOverride(el,state,'Src','src',row.contentSrc);syncAttrOverride(el,state,'Alt','alt',row.contentAlt);if([state.lastText,state.lastHref,state.lastSrc,state.lastAlt].every(value=>value===null)){originalContentState.delete(el);contentTrackSet(blockEl).delete(el);}};
const syncContentOverrides=(blockEl,defs,store)=>{const active=new Map();for(const def of defs){const row=normalizedRow(store[def.key],def);if(!hasContentOverride(row))continue;for(const el of allMatches(blockEl,def))active.set(el,{key:def.key,row});}const tracked=contentTrackSet(blockEl);for(const el of [...tracked])if(!active.has(el)){const state=originalContentState.get(el);if(state)restoreContentState(el,state);originalContentState.delete(el);tracked.delete(el);}for(const [el,item] of active)syncElementContent(blockEl,el,item.key,item.row);};
const contentCapabilities=(block,def)=>{const blockEl=blockElement(block),matches=allMatches(blockEl,def);if(matches.length!==1)return {el:null,text:false,href:false,src:false,alt:false};const el=matches[0],tag=el.tagName?.toUpperCase()||'',direct=directTextNodes(el);return {el,text:direct.length>0||(el.children.length===0&&!['IMG','IFRAME','VIDEO','AUDIO','CANVAS','SVG','INPUT','SELECT'].includes(tag)),href:tag==='A',src:['IMG','IFRAME','VIDEO','AUDIO','SOURCE'].includes(tag),alt:tag==='IMG'};};
const applyAutoPartStyle=(el,def,block)=>{if(!def?.auto)return;const raw=block?.config?._partStyles?.[def.key];if(!raw||!layoutApi.partStyleHasOverride?.(raw))return;const st=layoutApi.normalizePartStyleValue?.(raw)||raw;markApplied(el);if(st.scale!==100)el.style.fontSize=`${Math.max(.5,Math.min(2,st.scale/100)).toFixed(3)}em`;if(st.fontFamily)el.style.fontFamily=st.fontFamily==='system'?'system-ui, sans-serif':st.fontFamily;if(st.textColor)el.style.color=st.textColor;if(st.opacity!==100)el.style.opacity=String(st.opacity/100);if(st.fontWeight)el.style.fontWeight=st.fontWeight;if(st.lineHeight!==100)el.style.lineHeight=String(st.lineHeight/100);if(Math.abs(st.letterSpacing)>.001)el.style.letterSpacing=`${st.letterSpacing}px`;if(st.textAlign!=='auto'){el.style.textAlign=st.textAlign;el.style.justifyContent=st.textAlign==='left'?'flex-start':st.textAlign==='right'?'flex-end':'center';}if(st.visible===false)el.style.display='none';};
const markApplied=(el)=>{if(!el)return;if(!originalAppliedState.has(el))originalAppliedState.set(el,{styles:Object.fromEntries(TRACKED_STYLE_PROPS.map(prop=>[prop,el.style[prop]])),attr:el.getAttribute(APPLIED_ATTR),free:el.classList.contains('ld-internal-free-part'),flex:el.classList.contains('ld-internal-flex-container')});el.setAttribute(APPLIED_ATTR,'1');};
function clearAppliedStyles(blockEl){if(!blockEl)return;for(const el of blockEl.querySelectorAll(`[${APPLIED_ATTR}]`)){const state=originalAppliedState.get(el);if(state){for(const prop of TRACKED_STYLE_PROPS)el.style[prop]=state.styles[prop]||'';if(state.attr===null)el.removeAttribute(APPLIED_ATTR);else el.setAttribute(APPLIED_ATTR,state.attr);el.classList.toggle('ld-internal-free-part',state.free);el.classList.toggle('ld-internal-flex-container',state.flex);originalAppliedState.delete(el);}else{for(const prop of TRACKED_STYLE_PROPS)el.style[prop]='';el.removeAttribute(APPLIED_ATTR);el.classList.remove('ld-internal-free-part','ld-internal-flex-container');}}}
function cssAlign(value){return value==='start'?'flex-start':value==='end'?'flex-end':value;}
function applyContainerStyle(el,row,directionFallback='column'){if(!el)return;markApplied(el);const r=row||{},columns=Math.round(internalClamp(r.columns,0,3,0));if(columns>0){el.style.display='grid';el.style.gridTemplateColumns=`repeat(${columns},minmax(0,1fr))`;el.style.flexDirection='';el.style.flexWrap='';}else{el.style.display='flex';el.style.gridTemplateColumns='';el.style.flexDirection=r.direction==='row'?'row':r.direction==='column'?'column':directionFallback;el.style.flexWrap=el.style.flexDirection==='row'?'wrap':'nowrap';}el.style.gap=`${internalClamp(r.gap,0,60,8)}px`;if(r.align!=='auto')el.style.alignItems=cssAlign(r.align);if(r.justify!=='auto')el.style.justifyContent=cssAlign(r.justify);el.classList.add('ld-internal-flex-container');}
function applyIntegrationInternalLayout(blockEl,block,manifest=manifestForBlock(block)){
  if(!blockEl||!block||!blocksApi.blockSupportsInternalLayout?.(block))return;
  clearAppliedStyles(blockEl);
  const defs=integrationPartDefs(block,manifest),defMap=new Map(defs.map(d=>[d.key,d])),store=layoutStore(block,false);
  syncContentOverrides(blockEl,defs,store);
  const hasAutoStyles=defs.some(def=>def.auto&&block?.config?._partStyles?.[def.key]&&layoutApi.partStyleHasOverride?.(block.config._partStyles[def.key]));
  if(!Object.keys(store).length&&!hasAutoStyles){blocksApi.fitAirQualityBlockBoundary?.(blockEl,block);return;}
  const parentNeedsFlex=new Set(),parentNeedsPosition=new Set();
  for(const def of defs){const raw=store[def.key];if(!raw)continue;const row=normalizedRow(raw,def);if(def.container&&(row.direction!=='auto'||row.columns!==0||row.gap!==8||row.align!=='auto'||row.justify!=='auto'))parentNeedsFlex.add(def.key);if(def.parent&&(row.order!==def.order||row.hidden))parentNeedsFlex.add(def.parent);if(def.parent&&row.mode==='free'&&!row.preserveFlow)parentNeedsPosition.add(def.parent);}
  for(const key of new Set([...parentNeedsFlex,...parentNeedsPosition])){const def=defMap.get(key);if(!def)continue;const el=firstMatch(blockEl,def);if(!el)continue;markApplied(el);el.style.position=el.style.position||'relative';if(parentNeedsFlex.has(key)){const row=normalizedRow(store[key],def);applyContainerStyle(el,row,'column');for(const childDef of defs.filter(x=>x.parent===key)){const childRow=normalizedRow(store[childDef.key],childDef);if(childRow.mode==='free'&&!childRow.preserveFlow)continue;for(const child of allMatches(blockEl,childDef)){markApplied(child);child.style.position='relative';child.style.left='auto';child.style.right='auto';child.style.top='auto';child.style.bottom='auto';child.style.order=String(childRow.order);child.style.minWidth='0';}}}}
  for(const def of defs){const raw=store[def.key],row=normalizedRow(raw,def);for(const el of allMatches(blockEl,def)){applyAutoPartStyle(el,def,block);if(!raw)continue;if(row.hidden){markApplied(el);el.style.display='none';continue;}if(def.container&&(row.direction!=='auto'||row.columns!==0||row.gap!==8||row.align!=='auto'||row.justify!=='auto'))applyContainerStyle(el,row,'column');if(row.mode==='free'&&def.movable!==false){markApplied(el);if(row.preserveFlow){const parentDef=parentForDef(def,defs),parent=visiblePartElement(blockEl,parentDef),pr=parent?.getBoundingClientRect?.(),dx=pr?.width?((row.x-row.originX)/100*pr.width):0,dy=pr?.height?((row.y-row.originY)/100*pr.height):0;el.style.position='relative';el.style.left=`${dx.toFixed(3)}px`;el.style.top=`${dy.toFixed(3)}px`;el.style.translate='none';if(row.freeSize){el.style.width=`${row.w}%`;el.style.height=row.h>0?`${row.h}%`:'auto';}el.style.zIndex=String(row.z||3);if(def.parent&&parentNeedsFlex.has(def.parent))el.style.order=String(row.order);}else{el.style.position='absolute';el.style.left=`${row.x}%`;el.style.top=`${row.y}%`;el.style.translate='none';el.style.width=`${row.w}%`;el.style.height=row.h>0?`${row.h}%`:'auto';el.style.zIndex=String(row.z||3);el.style.order='';}el.classList.add('ld-internal-free-part');}else if(def.parent&&parentNeedsFlex.has(def.parent)){markApplied(el);el.style.order=String(row.order);}}}
  blocksApi.fitAirQualityBlockBoundary?.(blockEl,block);
}
function scheduleInspectorRefresh(){if(refreshRaf)return;refreshRaf=requestAnimationFrame(()=>{refreshRaf=0;refreshIntegrationInternalLayoutInspector();});}
function blockNeedsInternalMutationWatch(block){if(layoutApi.layoutEditorActive)return true;const store=layoutStore(block,false),styles=block?.config?._partStyles&&typeof block.config._partStyles==='object'?block.config._partStyles:{};return Object.keys(store).length>0||Object.keys(styles).some(key=>layoutApi.partStyleHasOverride?.(styles[key])||key.startsWith(AUTO_ARRANGE_PREFIX));}
function integrationObserverSnapshot(){const row=integrationObserverTelemetry;return {created:row.created,active:row.active,callbacks:row.callbacks,coalesced:row.coalesced,applies:row.applies,totalApplyMs:Number(row.totalApplyMs.toFixed(1)),maxApplyMs:Number(row.maxApplyMs.toFixed(1)),lastApplyMs:Number(row.lastApplyMs.toFixed(1))};}
function scheduleWatchedIntegrationApply(blockEl,record){integrationObserverTelemetry.callbacks++;if(record.scheduled){integrationObserverTelemetry.coalesced++;return;}record.scheduled=true;record.raf=requestAnimationFrame(()=>{record.raf=0;record.scheduled=false;if(!blockEl.isConnected)return;const started=performance.now();applyIntegrationInternalLayout(blockEl,record.block,record.manifest);const elapsed=performance.now()-started;integrationObserverTelemetry.applies++;integrationObserverTelemetry.totalApplyMs+=elapsed;integrationObserverTelemetry.maxApplyMs=Math.max(integrationObserverTelemetry.maxApplyMs,elapsed);integrationObserverTelemetry.lastApplyMs=elapsed;if(layoutApi.layoutEditorActive&&blocksApi.customKeyId(layoutApi.layoutSelectedKey)===record.block.id)scheduleInspectorRefresh();});}
function syncIntegrationMutationWatch(blockEl,record){const needed=blockNeedsInternalMutationWatch(record.block);if(needed&&!record.mutationObserver){record.mutationObserver=new MutationObserver(()=>scheduleWatchedIntegrationApply(blockEl,record));record.mutationObserver.observe(blockEl,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['href','src','alt']});integrationObserverTelemetry.created++;integrationObserverTelemetry.active++;}else if(!needed&&record.mutationObserver){record.mutationObserver.disconnect();record.mutationObserver=null;if(record.raf)cancelAnimationFrame(record.raf);record.raf=0;record.scheduled=false;integrationObserverTelemetry.active=Math.max(0,integrationObserverTelemetry.active-1);}}
function refreshIntegrationMutationWatches(){for(const record of [...watchedBlockRecords]){const blockEl=record.element;if(!blockEl?.isConnected){if(record.mutationObserver){record.mutationObserver.disconnect();integrationObserverTelemetry.active=Math.max(0,integrationObserverTelemetry.active-1);}if(record.raf)cancelAnimationFrame(record.raf);watchedBlockRecords.delete(record);continue;}syncIntegrationMutationWatch(blockEl,record);}}
function attachIntegrationLayout(blockEl,block,manifest=manifestForBlock(block)){if(!blockEl||!block)return;let record=watchedBlocks.get(blockEl);if(!record){record={element:blockEl,block,manifest,scheduled:false,mutationObserver:null,raf:0};watchedBlocks.set(blockEl,record);watchedBlockRecords.add(record);}record.block=block;record.manifest=manifest;syncIntegrationMutationWatch(blockEl,record);applyIntegrationInternalLayout(blockEl,block,manifest);if(layoutApi.layoutEditorActive&&blocksApi.customKeyId(layoutApi.layoutSelectedKey)===block.id)scheduleInspectorRefresh();}
function effectivePart(block,def){return normalizedRow(rowFor(block,def.key,false),def);}
function parentForDef(def,defs){return defs.find(x=>x.key===def.parent)||defs.find(x=>x.key==='outer')||null;}
function visiblePartElement(blockEl,def){for(const el of allMatches(blockEl,def)){const r=el.getBoundingClientRect();if(r.width>2&&r.height>2)return el;}return firstMatch(blockEl,def);}
function initialFreeGeometry(block,def,defs){const blockEl=blockElement(block),el=visiblePartElement(blockEl,def),parentDef=parentForDef(def,defs),parent=visiblePartElement(blockEl,parentDef);if(!el||!parent)return {x:0,y:0,w:100,h:0,preserveFlow:true,originX:0,originY:0,freeSize:false};const r=el.getBoundingClientRect(),p=parent.getBoundingClientRect();if(p.width<2||p.height<2)return {x:0,y:0,w:100,h:0,preserveFlow:true,originX:0,originY:0,freeSize:false};const x=internalClamp((r.left-p.left)/p.width*100,0,100,0),y=internalClamp((r.top-p.top)/p.height*100,0,100,0);return {x,y,w:internalClamp(r.width/p.width*100,5,100,100),h:internalClamp(r.height/p.height*100,5,100,20),preserveFlow:true,originX:x,originY:y,freeSize:false};}
function writeRow(block,key,patch){layoutApi.markPhysicalPartEdited?.('custom:'+block.id,key);const defs=integrationPartDefs(block),def=defs.find(x=>x.key===key);if(!def)return null;const current=normalizedRow(rowFor(block,key,false),def),row=rowFor(block,key,true);Object.assign(row,current,patch);return normalizedRow(row,def);}
function integrationDefDepth(def,defs){let depth=0,current=def,guard=0;while(current?.parent&&guard++<16){depth++;current=defs.find(x=>x.key===current.parent);}return depth;}
function captureIntegrationFreePartScreenRects(layoutKey=layoutApi.layoutSelectedKey){const id=blocksApi.customKeyId(layoutKey);if(!id)return null;const block=blocksApi.customBlockById(id,blocksApi.layoutCustomBlocksDraft);if(!blocksApi.blockSupportsInternalLayout?.(block))return null;const blockEl=blockElement(block),defs=integrationPartDefs(block),store=layoutStore(block,false);if(!blockEl||!Object.keys(store).length)return null;const entries=[];for(const def of defs){if(def.movable===false)continue;const row=normalizedRow(store[def.key],def);if(row.mode!=='free')continue;const el=visiblePartElement(blockEl,def);if(!el)continue;const r=el.getBoundingClientRect();if(r.width<2||r.height<2)continue;entries.push({key:def.key,left:r.left,top:r.top,width:r.width,height:r.height,z:row.z,depth:integrationDefDepth(def,defs)});}return entries.length?{blockId:block.id,entries}:null;}
function preserveIntegrationFreePartScreenRects(state){if(!state?.blockId||!Array.isArray(state.entries)||!state.entries.length)return;const block=blocksApi.customBlockById(state.blockId,blocksApi.layoutCustomBlocksDraft);if(!block)return;const blockEl=blockElement(block),defs=integrationPartDefs(block);if(!blockEl)return;for(const item of [...state.entries].sort((a,b)=>a.depth-b.depth)){const def=defs.find(x=>x.key===item.key),parentDef=def?parentForDef(def,defs):null,parent=parentDef?visiblePartElement(blockEl,parentDef):null;if(!def||!parent)continue;const pr=parent.getBoundingClientRect();if(pr.width<2||pr.height<2)continue;let w=item.width/pr.width*100,h=item.height/pr.height*100,x=(item.left-pr.left)/pr.width*100,y=(item.top-pr.top)/pr.height*100;w=internalClamp(w,5,100,100);h=internalClamp(h,5,100,20);x=internalClamp(x,0,100-w,0);y=internalClamp(y,0,100-h,0);const existing=effectivePart(block,def);writeRow(block,def.key,{mode:'free',x,y,w,h,z:item.z,preserveFlow:existing.preserveFlow,originX:existing.preserveFlow?existing.originX:x,originY:existing.preserveFlow?existing.originY:y,freeSize:existing.preserveFlow?existing.freeSize:true});applyIntegrationInternalLayout(blockEl,block,manifestForBlock(block));}}
function commitAndRefresh(block){const el=blockElement(block);if(el)attachIntegrationLayout(el,block,manifestForBlock(block));refreshIntegrationInternalLayoutInspector();}
function beginInternalChange(){if(layoutApi.layoutEditorActive)layoutApi.pushLayoutHistory();}
function setIntegrationInternalPart(key){const block=selectedIntegrationBlock(),defs=block?integrationPartDefs(block):[];selectedPartKey=defs.some(x=>x.key===key)?key:(pickerIntegrationParts(defs)[0]?.key||'outer');try{layoutApi.selectLayoutPart?.(selectedPartKey);}catch{}refreshIntegrationInternalLayoutInspector();}
function setIntegrationInternalMode(value){const block=selectedIntegrationBlock();if(!block)return;const defs=integrationPartDefs(block),def=defs.find(x=>x.key===selectedPartKey);if(!def||def.movable===false)return;beginInternalChange();if(value==='free'){const g=initialFreeGeometry(block,def,defs);writeRow(block,def.key,{mode:'free',...g});}else writeRow(block,def.key,{mode:'flow'});commitAndRefresh(block);}
function setIntegrationInternalGeometry(field,value){const block=selectedIntegrationBlock();if(!block||!['x','y','w','h','z'].includes(field))return;const def=integrationPartDefs(block).find(x=>x.key===selectedPartKey);if(!def||def.movable===false)return;beginInternalChange();let n=Number(value);if(field==='w')n=internalClamp(n,5,100,100);else if(field==='h')n=internalClamp(n,0,100,0);else if(field==='z')n=Math.round(internalClamp(n,0,99,0));else n=internalClamp(n,0,100,0);let row=effectivePart(block,def);if(row.mode!=='free'){const g=initialFreeGeometry(block,def,integrationPartDefs(block));row=writeRow(block,def.key,{mode:'free',...g});}const patch={mode:'free',[field]:n};if(field==='w'||field==='h')patch.freeSize=true;writeRow(block,def.key,patch);commitAndRefresh(block);}
function setIntegrationInternalDirection(value){const block=selectedIntegrationBlock();if(!block)return;const def=integrationPartDefs(block).find(x=>x.key===selectedPartKey);if(!def||!def.container)return;beginInternalChange();writeRow(block,def.key,{direction:['row','column'].includes(value)?value:'auto',columns:0});commitAndRefresh(block);}
function setIntegrationInternalContainerLayout(value){const block=selectedIntegrationBlock();if(!block)return;const def=integrationPartDefs(block).find(x=>x.key===selectedPartKey);if(!def||!def.container)return;beginInternalChange();const patch=value==='vertical'?{direction:'column',columns:0}:value==='horizontal'?{direction:'row',columns:0}:value==='two'?{direction:'auto',columns:2}:value==='three'?{direction:'auto',columns:3}:{direction:'auto',columns:0};writeRow(block,def.key,patch);commitAndRefresh(block);}
function setIntegrationMajorLayout(value){const block=selectedIntegrationBlock();if(!block)return;const defs=integrationPartDefs(block),key=integrationRootKey(defs),def=defs.find(x=>x.key===key);if(!def?.container)return;beginInternalChange();const patch=value==='vertical'?{direction:'column',columns:0}:value==='horizontal'?{direction:'row',columns:0}:value==='two'?{direction:'auto',columns:2}:value==='three'?{direction:'auto',columns:3}:{direction:'auto',columns:0};writeRow(block,key,patch);commitAndRefresh(block);}
function setIntegrationInternalHidden(hidden){const block=selectedIntegrationBlock();if(!block)return;const def=integrationPartDefs(block).find(x=>x.key===selectedPartKey);if(!def||def.key==='outer'||def.movable===false)return;beginInternalChange();writeRow(block,def.key,{hidden:!!hidden});commitAndRefresh(block);}
function setIntegrationInternalGap(value){const block=selectedIntegrationBlock();if(!block)return;const def=integrationPartDefs(block).find(x=>x.key===selectedPartKey);if(!def||!def.container)return;beginInternalChange();writeRow(block,def.key,{gap:internalClamp(value,0,60,8)});commitAndRefresh(block);}
function setIntegrationInternalAlign(value){const block=selectedIntegrationBlock();if(!block)return;const def=integrationPartDefs(block).find(x=>x.key===selectedPartKey);if(!def||!def.container)return;beginInternalChange();writeRow(block,def.key,{align:['start','center','end','stretch'].includes(value)?value:'auto'});commitAndRefresh(block);}
function setIntegrationInternalJustify(value){const block=selectedIntegrationBlock();if(!block)return;const def=integrationPartDefs(block).find(x=>x.key===selectedPartKey);if(!def||!def.container)return;beginInternalChange();writeRow(block,def.key,{justify:['start','center','end','space-between','space-around'].includes(value)?value:'auto'});commitAndRefresh(block);}
function moveIntegrationInternalOrder(delta){const block=selectedIntegrationBlock();if(!block)return;const defs=integrationPartDefs(block),def=defs.find(x=>x.key===selectedPartKey);if(!def?.parent)return;const siblings=defs.filter(x=>x.parent===def.parent&&x.movable!==false).sort((a,b)=>effectivePart(block,a).order-effectivePart(block,b).order||a.order-b.order),index=siblings.findIndex(x=>x.key===def.key),target=siblings[index+(delta<0?-1:1)];if(index<0||!target)return;beginInternalChange();const a=effectivePart(block,def).order,b=effectivePart(block,target).order;writeRow(block,def.key,{order:b});writeRow(block,target.key,{order:a});commitAndRefresh(block);}
function placeIntegrationInternalPart(anchor){const block=selectedIntegrationBlock();if(!block)return;const defs=integrationPartDefs(block),def=defs.find(x=>x.key===selectedPartKey);if(!def||def.movable===false)return;beginInternalChange();let row=effectivePart(block,def);if(row.mode!=='free'){const g=initialFreeGeometry(block,def,defs);row=writeRow(block,def.key,{mode:'free',...g});}const xMap={left:0,center:(100-row.w)/2,right:100-row.w},yMap={top:0,middle:(100-(row.h||20))/2,bottom:100-(row.h||20)},[v,h]=String(anchor||'top-left').split('-');writeRow(block,def.key,{mode:'free',x:internalClamp(xMap[h]??xMap.center,0,100-row.w,0),y:internalClamp(yMap[v]??yMap.middle,0,100-(row.h||20),0)});commitAndRefresh(block);}
function nudgeIntegrationSelectedParts(key,resize=false){
  const block=selectedIntegrationBlock();if(!block||!selectedPartKey||selectedPartKey==='outer')return false;
  const defs=integrationPartDefs(block),primary=defs.find(x=>x.key===selectedPartKey);if(!primary||primary.movable===false)return false;
  beginInternalChange();
  if(resize){let row=effectivePart(block,primary);if(row.mode!=='free'){const g=initialFreeGeometry(block,primary,defs);row=writeRow(block,primary.key,{mode:'free',...g});}const patch={mode:'free',freeSize:true};if(key==='ArrowRight')patch.w=internalClamp(row.w+1,5,100-row.x,row.w);if(key==='ArrowLeft')patch.w=internalClamp(row.w-1,5,100-row.x,row.w);if(key==='ArrowDown')patch.h=internalClamp((row.h||5)+1,5,100-row.y,row.h||5);if(key==='ArrowUp')patch.h=internalClamp((row.h||5)-1,5,100-row.y,row.h||5);if(!('w' in patch)&&!('h' in patch))return false;writeRow(block,primary.key,patch);commitAndRefresh(block);return true;}
  const selected=(layoutApi.layoutPartSelectionKeys?.()||[]).filter(partKey=>defs.find(x=>x.key===partKey)?.movable!==false),keys=selected.includes(primary.key)?selected:[primary.key],dx=key==='ArrowRight'?1:key==='ArrowLeft'?-1:0,dy=key==='ArrowDown'?1:key==='ArrowUp'?-1:0;if(!dx&&!dy)return false;
  for(const partKey of keys){const def=defs.find(x=>x.key===partKey);if(!def)continue;let row=effectivePart(block,def);if(row.mode!=='free'){const g=initialFreeGeometry(block,def,defs);row=writeRow(block,partKey,{mode:'free',...g});}writeRow(block,partKey,{mode:'free',x:internalClamp(row.x+dx,0,100-row.w,row.x),y:internalClamp(row.y+dy,0,100-(row.h||5),row.y)});}
  commitAndRefresh(block);return true;
}
function integrationInternalPartNeedsRecovery(){const info=currentInternalSelection();if(!info)return false;const {block,def,row}=info;if(row.hidden)return true;if(row.mode!=='free')return false;const el=visiblePartElement(blockElement(block),def),r=el?.getBoundingClientRect?.(),vp={width:Math.max(1,innerWidth||document.documentElement.clientWidth||1),height:Math.max(1,innerHeight||document.documentElement.clientHeight||1)};if(!r)return true;return r.right<8||r.bottom<8||r.left>vp.width-8||r.top>vp.height-8;}
function recoverIntegrationInternalPart(){const info=currentInternalSelection();if(!info)return false;const {block,def,row}=info;if(def.movable===false)return false;beginInternalChange();const raw=rowFor(block,def.key,true);raw.hidden=false;if(row.mode==='free'){if(row.preserveFlow){raw.x=Number.isFinite(Number(row.originX))?Number(row.originX):0;raw.y=Number.isFinite(Number(row.originY))?Number(row.originY):0;}else{const w=internalClamp(row.w,5,100,100),h=internalClamp(row.h||20,5,100,20);raw.x=(100-w)/2;raw.y=(100-h)/2;}}commitAndRefresh(block);return true;}
function resetIntegrationInternalPart(){const block=selectedIntegrationBlock();if(!block)return;beginInternalChange();const store=layoutStore(block,false);delete store[selectedPartKey];if(!Object.keys(store).length)delete block.config._internalLayout;commitAndRefresh(block);}
function resetIntegrationInternalLayout(){const block=selectedIntegrationBlock();if(!block||!block.config?._internalLayout)return;beginInternalChange();delete block.config._internalLayout;commitAndRefresh(block);}
let internalContentEditField='';
const cleanContentOverrideValue=(field,value)=>{if(field==='contentText')return String(value??'').slice(0,12000);if(field==='contentAlt')return String(value??'').slice(0,1000);if(['contentHref','contentSrc'].includes(field)){const raw=String(value??'').trim().slice(0,4000);return safeContentUrl(raw,field)===null?null:raw;}return null;};
const setIntegrationInternalContent=(field,enabled,value,continuous=false)=>{const block=selectedIntegrationBlock();if(!block||!contentOverrideFields.includes(field))return false;const defs=integrationPartDefs(block),def=defs.find(x=>x.key===selectedPartKey);if(!def)return false;const caps=contentCapabilities(block,def),capKey=field==='contentText'?'text':field==='contentHref'?'href':field==='contentSrc'?'src':'alt';if(enabled&&!caps[capKey])return false;const cleaned=enabled?cleanContentOverrideValue(field,value):null;if(enabled&&cleaned===null)return false;if(continuous){if(internalContentEditField!==field){beginInternalChange();internalContentEditField=field;}}else{beginInternalChange();internalContentEditField='';}const store=layoutStore(block,true),row=rowFor(block,def.key,true);if(enabled)row[field]=cleaned;else delete row[field];if(!rowHasOverride(row,def)){delete store[def.key];if(!Object.keys(store).length)delete block.config._internalLayout;}const el=blockElement(block);if(el)applyIntegrationInternalLayout(el,block,manifestForBlock(block));renderIntegrationInternalPartBoxes();if(!continuous)refreshIntegrationInternalLayoutInspector();return true;};
const finishIntegrationInternalContentEdit=()=>{internalContentEditField='';scheduleInspectorRefresh();};
const resetIntegrationInternalContent=()=>{const block=selectedIntegrationBlock();if(!block)return;const def=integrationPartDefs(block).find(x=>x.key===selectedPartKey);if(!def)return;const store=layoutStore(block,false),row=store[def.key];if(!row||!contentOverrideFields.some(field=>Object.prototype.hasOwnProperty.call(row,field)))return;beginInternalChange();for(const field of contentOverrideFields)delete row[field];if(!rowHasOverride(row,def))delete store[def.key];if(!Object.keys(store).length)delete block.config._internalLayout;commitAndRefresh(block);};
function currentInternalSelection(){const block=selectedIntegrationBlock();if(!block)return null;const defs=integrationPartDefs(block),def=defs.find(x=>x.key===selectedPartKey)||defs.find(x=>x.key!=='outer'&&x.movable!==false)||defs[0];if(!def)return null;selectedPartKey=def.key;return {block,defs,def,row:effectivePart(block,def)};}
function internalContainerLayoutValue(row){if((row?.columns||0)===2)return 'two';if((row?.columns||0)===3)return 'three';if(row?.direction==='column')return 'vertical';if(row?.direction==='row')return 'horizontal';return 'provider';}
function refreshIntegrationInternalLayoutInspector(){
  const section=document.getElementById('layout-integration-internal-section'),selection=selectedIntegrationBlock();
  const ordinary=selection&&selection.type!=='integration';const heading=document.getElementById('layout-internal-heading');if(heading)heading.firstChild.textContent=ordinary?'Arrange inside element ':'Arrange inside integration ';const parentRoot=document.getElementById('layout-integration-parent-label');if(parentRoot&&!selection)parentRoot.textContent='Element root';
  if(!section)return;
  if(!layoutApi.layoutEditorActive||!selection){section.hidden=true;selectedBlockId='';selectedPartKey='';renderIntegrationInternalPartBoxes();return;}
  section.hidden=false;
  const defs=integrationPartDefs(selection),blockChanged=selectedBlockId!==selection.id;selectedBlockId=selection.id;
  const allowed=pickerIntegrationParts(defs);
  if(blockChanged||!allowed.some(x=>x.key===selectedPartKey)){const current=defs.find(x=>x.key===selectedPartKey),fallback=internalPartScope==='major'&&current?topMajorAncestor(current,defs):allowed[0];selectedPartKey=fallback?.key||allowed[0]?.key||'outer';}
  const info=currentInternalSelection();if(!info)return;const {def,row}=info;
  const picker=document.getElementById('layout-integration-part-picker');if(picker){picker.innerHTML=allowed.map(x=>`<option value="${escHtml(x.key)}">${escHtml(pickerLabel(x,defs))}</option>`).join('');picker.value=def.key;}
  document.getElementById('layout-integration-scope-major')?.classList.toggle('active',internalPartScope==='major');
  document.getElementById('layout-integration-scope-details')?.classList.toggle('active',internalPartScope==='details');
  const hint=document.getElementById('layout-integration-focus-hint');if(hint)hint.textContent=internalPartScope==='major'?'Pick the overall layout first. Selecting a section does not make it float; drag only when you intentionally want free placement.':'Individual parts exposes the visible leaf-level content directly. Click a title, subtitle, label, body, attribution, link, or repeated item to style that exact piece without changing its parent.';
  const parent=defs.find(x=>x.key===def.parent),parentLabel=document.getElementById('layout-integration-parent-label');if(parentLabel)parentLabel.textContent=parent?`Inside ${parent.label}`:(ordinary?'Element root':'Integration root');
  const rootDef=defs.find(x=>x.key===integrationRootKey(defs)),rootRow=rootDef?effectivePart(selection,rootDef):null,majorLayout=document.getElementById('layout-integration-major-layout');if(majorLayout)majorLayout.value=internalContainerLayoutValue(rootRow);
  const shown=document.getElementById('layout-integration-shown');if(shown){shown.checked=!row.hidden;shown.disabled=def.movable===false;}
  const mode=document.getElementById('layout-integration-mode');if(mode){mode.value=row.mode;mode.disabled=def.movable===false||row.hidden;}
  for(const field of ['x','y','w','h','z']){const input=document.getElementById('layout-integration-'+field);if(input){input.value=String(Math.round(row[field]*10)/10);input.disabled=def.movable===false||row.mode!=='free'||row.hidden;}}
  const containerLayout=document.getElementById('layout-integration-container-layout');if(containerLayout){containerLayout.value=internalContainerLayoutValue(row);containerLayout.disabled=!def.container||row.hidden;}
  const gap=document.getElementById('layout-integration-gap');if(gap){gap.value=String(row.gap);gap.disabled=!def.container||row.hidden;}
  const align=document.getElementById('layout-integration-align');if(align){align.value=row.align;align.disabled=!def.container||row.hidden;}
  const justify=document.getElementById('layout-integration-justify');if(justify){justify.value=row.justify;justify.disabled=!def.container||row.hidden;}
  const freeDetails=document.getElementById('layout-integration-free-details');if(freeDetails)freeDetails.hidden=row.mode!=='free'||def.movable===false||row.hidden;
  const containerDetails=document.getElementById('layout-integration-container-details');if(containerDetails)containerDetails.hidden=!def.container||row.hidden;
  const containerQuick=document.getElementById('layout-integration-container-quick');if(containerQuick)containerQuick.hidden=!def.container||row.hidden;
  document.getElementById('layout-integration-free-controls')?.toggleAttribute('hidden',row.mode!=='free'||def.movable===false||row.hidden);
  document.getElementById('layout-integration-container-controls')?.toggleAttribute('hidden',!def.container||row.hidden);
  const caps=contentCapabilities(selection,def),contentDetails=document.getElementById('layout-integration-content-details'),contentAvailable=!!(caps.text||caps.href||caps.src||caps.alt);if(contentDetails)contentDetails.hidden=!contentAvailable;
  const rawContent=rowFor(selection,def.key,false),contentRows={text:['contentText','layout-integration-content-text-enabled','layout-integration-content-text-row','layout-integration-content-text'],href:['contentHref','layout-integration-content-url-enabled','layout-integration-content-url-row','layout-integration-content-url'],src:['contentSrc','layout-integration-content-url-enabled','layout-integration-content-url-row','layout-integration-content-url'],alt:['contentAlt','layout-integration-content-alt-enabled','layout-integration-content-alt-row','layout-integration-content-alt']};
  const textRow=document.getElementById(contentRows.text[2]),textToggle=document.getElementById(contentRows.text[1]),textInput=document.getElementById(contentRows.text[3]);if(textRow)textRow.hidden=!caps.text;if(textToggle){textToggle.checked=rawContent.contentText!==undefined&&rawContent.contentText!==null;textToggle.disabled=!caps.text;}if(textInput&&!textInput.matches(':focus'))textInput.value=rawContent.contentText!==undefined&&rawContent.contentText!==null?String(rawContent.contentText):(caps.el?directTextValue(caps.el):'');if(textInput)textInput.disabled=!caps.text||!textToggle?.checked;
  const urlField=caps.href?'contentHref':caps.src?'contentSrc':'',urlRow=document.getElementById('layout-integration-content-url-row'),urlToggle=document.getElementById('layout-integration-content-url-enabled'),urlInput=document.getElementById('layout-integration-content-url'),urlLabel=document.getElementById('layout-integration-content-url-label');if(urlRow)urlRow.hidden=!urlField;if(urlLabel)urlLabel.textContent=caps.href?'Link destination':'Media source';if(urlToggle){urlToggle.dataset.field=urlField;urlToggle.checked=!!urlField&&rawContent[urlField]!==undefined&&rawContent[urlField]!==null;urlToggle.disabled=!urlField;}if(urlInput){urlInput.dataset.field=urlField;if(!urlInput.matches(':focus'))urlInput.value=urlField&&(rawContent[urlField]!==undefined&&rawContent[urlField]!==null)?String(rawContent[urlField]):(urlField&&caps.el?String(caps.el.getAttribute(urlField==='contentHref'?'href':'src')||''):'');urlInput.disabled=!urlField||!urlToggle?.checked;}
  const altRow=document.getElementById(contentRows.alt[2]),altToggle=document.getElementById(contentRows.alt[1]),altInput=document.getElementById(contentRows.alt[3]);if(altRow)altRow.hidden=!caps.alt;if(altToggle){altToggle.checked=rawContent.contentAlt!==undefined&&rawContent.contentAlt!==null;altToggle.disabled=!caps.alt;}if(altInput&&!altInput.matches(':focus'))altInput.value=rawContent.contentAlt!==undefined&&rawContent.contentAlt!==null?String(rawContent.contentAlt):(caps.el?.getAttribute?.('alt')||'');if(altInput)altInput.disabled=!caps.alt||!altToggle?.checked;
  renderIntegrationInternalPartBoxes();
}
function renderIntegrationInternalPartBoxes(){const layer=document.getElementById('layout-editor-layer');if(!layer)return;for(const el of layer.querySelectorAll('.layout-internal-edit-box'))el.remove();if(!layoutApi.layoutEditorActive)return;const block=selectedIntegrationBlock();if(!block)return;const blockEl=blockElement(block);if(!blockEl)return;const defs=integrationPartDefs(block),visibleDefs=outlinedIntegrationParts(defs),selected=new Set(layoutApi.layoutPartSelectionKeys?.()||[]);for(const def of visibleDefs){if(def.key==='outer'||def.movable===false)continue;const part=visiblePartElement(blockEl,def);if(!part)continue;
  const key='custom:'+block.id,physical=layoutApi.physicalPartFootprint?.(key,def.key,0);
  if(!layoutApi.usesOwnerLiveEditorScene?.()&&layoutApi.physicalEditorIsMapped?.()&&!physical&&!layoutApi.physicalPartWasEdited?.(key,def.key))continue;
  const rect=physical?{left:physical.left,top:physical.top,width:physical.width,height:physical.height}:part.getBoundingClientRect();
  if(rect.width<4||rect.height<4)continue;const box=document.createElement('div');box.className='layout-internal-edit-box'+(selected.has(def.key)?' selected':'')+(def.key===selectedPartKey?' primary-selected':'');box.dataset.integrationPart=def.key;Object.assign(box.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'});box.title='Ctrl/Cmd-click to multi-select parts';box.innerHTML=`<div class="layout-internal-edit-label">${escHtml(def.label)}</div><div class="layout-internal-resize-handle" data-internal-resize="1" title="Resize this integration section"></div>`;box.addEventListener('pointerdown',beginIntegrationPartPointer);layer.appendChild(box);}}
function beginIntegrationPartPointer(event){const block=selectedIntegrationBlock();if(!block)return;const defs=integrationPartDefs(block),key=event.currentTarget.dataset.integrationPart,def=defs.find(x=>x.key===key);if(!def||def.movable===false)return;const resizing=!!event.target?.dataset?.internalResize,additive=!resizing&&!!(event.shiftKey||event.ctrlKey||event.metaKey),before=layoutApi.layoutPartSelectionKeys?.()||[];if(additive)layoutApi.selectLayoutPart?.(key,true);else if(before.includes(key)&&before.length>1)layoutApi.selectLayoutPart?.(key,false,true);else layoutApi.selectLayoutPart?.(key);selectedPartKey=layoutApi.layoutSelectedPart||key;if(additive&&!(layoutApi.layoutPartSelectionKeys?.()||[]).includes(key)){event.preventDefault();event.stopPropagation();return;}const row=effectivePart(block,def),parentDef=parentForDef(def,defs),parent=visiblePartElement(blockElement(block),parentDef),parentRect=(layoutApi.usesOwnerLiveEditorScene?.()?parent?.getBoundingClientRect():(layoutApi.physicalPartFootprint?.('custom:'+block.id,parentDef?.key,0)||layoutApi.physicalEditorFootprint?.('custom:'+block.id)||parent?.getBoundingClientRect())),screenRect=event.currentTarget.getBoundingClientRect();if(!parentRect||parentRect.width<2||parentRect.height<2)return;const groupKeys=!resizing?(layoutApi.layoutPartSelectionKeys?.()||[key]).filter(k=>defs.find(d=>d.key===k)?.movable!==false):[key];pointerState={block,key,groupKeys,def,defs,mode:resizing?'resize':'move',pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,parentRect,screenRect:{left:screenRect.left,top:screenRect.top,width:screenRect.width,height:screenRect.height},start:{...row},starts:{},activated:false};event.currentTarget.setPointerCapture?.(event.pointerId);event.preventDefault();event.stopPropagation();}
function moveIntegrationPartPointer(event){const st=pointerState;if(!st||event.pointerId!==st.pointerId)return;let pixelDx=event.clientX-st.startX,pixelDy=event.clientY-st.startY;if(!st.activated&&st.mode!=='resize'&&Math.hypot(pixelDx,pixelDy)<5)return;if(!st.activated){st.activated=true;beginInternalChange();if(st.mode==='resize'){if(st.start.mode!=='free'){const g=initialFreeGeometry(st.block,st.def,st.defs);st.start={...writeRow(st.block,st.key,{mode:'free',...g})};}}else{const blockEl=blockElement(st.block);for(const key of st.groupKeys||[st.key]){const def=st.defs.find(x=>x.key===key);if(!def)continue;let row=effectivePart(st.block,def);if(row.mode!=='free'){const g=initialFreeGeometry(st.block,def,st.defs);row={...writeRow(st.block,key,{mode:'free',...g})};}const parentDef=parentForDef(def,st.defs),parent=visiblePartElement(blockEl,parentDef),parentRect=parent?.getBoundingClientRect?.();if(parentRect?.width>1&&parentRect?.height>1)st.starts[key]={row:{...row},def,parentRect};}if(!st.starts[st.key])return;}}let guides=[];if(st.mode==='resize'){const dx=pixelDx/st.parentRect.width*100,dy=pixelDy/st.parentRect.height*100,w=internalClamp(st.start.w+dx,5,100-st.start.x,st.start.w),h=internalClamp((st.start.h||5)+dy,5,100-st.start.y,st.start.h||5);writeRow(st.block,st.key,{mode:'free',w,h,freeSize:true});}else{for(const key of st.groupKeys||[st.key]){const entry=st.starts[key];if(!entry)continue;const dx=pixelDx/entry.parentRect.width*100,dy=pixelDy/entry.parentRect.height*100;writeRow(st.block,key,{mode:'free',x:internalClamp(entry.row.x+dx,0,100-entry.row.w,entry.row.x),y:internalClamp(entry.row.y+dy,0,100-(entry.row.h||5),entry.row.y)});}}let el=blockElement(st.block);if(el)applyIntegrationInternalLayout(el,st.block,manifestForBlock(st.block));if(st.mode!=='resize'&&!event.altKey&&el){const primary=st.starts[st.key],livePart=visiblePartElement(el,st.def),live=livePart?.getBoundingClientRect?.(),parentDef=parentForDef(st.def,st.defs),parent=visiblePartElement(el,parentDef),parentRect=parent?.getBoundingClientRect?.();if(primary&&live&&parentRect?.width>1&&parentRect?.height>1){const siblings=[];for(const d of st.defs){if((st.groupKeys||[]).includes(d.key)||d.key==='outer'||d.movable===false)continue;const node=visiblePartElement(el,d),r=node?.getBoundingClientRect?.();if(r?.width>2&&r?.height>2)siblings.push({rect:r,meta:{priority:-7,label:d.label||'Nearby part',id:`integration:${d.key}`,scope:'sibling',centerThreshold:10,edgeThreshold:6}});}const magnetic=layoutApi.magneticSnapForScreenRect?.(live,layoutApi.genericPartAlignmentRects?.(live,siblings,`custom:${st.block.id}`)||[])||{dx:0,dy:0,guides:[]};if(magnetic.dx||magnetic.dy){for(const key of st.groupKeys||[st.key]){const entry=st.starts[key],def=entry?.def;if(!entry||!def)continue;const row=effectivePart(st.block,def);writeRow(st.block,key,{mode:'free',x:internalClamp(row.x+magnetic.dx/entry.parentRect.width*100,0,100-row.w,row.x),y:internalClamp(row.y+magnetic.dy/entry.parentRect.height*100,0,100-(row.h||5),row.y)});}applyIntegrationInternalLayout(el,st.block,manifestForBlock(st.block));}guides=magnetic.guides||[];}}renderIntegrationInternalPartBoxes();layoutApi.renderLayoutSmartGuides?.(guides);refreshIntegrationInternalLayoutInspectorValuesOnly();event.preventDefault();}
function endIntegrationPartPointer(event){if(pointerState&&(!event||event.pointerId===pointerState.pointerId)){pointerState=null;layoutApi.clearLayoutSmartGuides?.();scheduleInspectorRefresh();}}
function refreshIntegrationInternalLayoutInspectorValuesOnly(){const info=currentInternalSelection();if(!info)return;const {def,row}=info;for(const field of ['x','y','w','h','z']){const input=document.getElementById('layout-integration-'+field);if(input&&!input.matches(':focus'))input.value=String(Math.round(row[field]*10)/10);}const mode=document.getElementById('layout-integration-mode');if(mode)mode.value=row.mode;const shown=document.getElementById('layout-integration-shown');if(shown)shown.checked=!row.hidden;const containerLayout=document.getElementById('layout-integration-container-layout');if(containerLayout)containerLayout.value=internalContainerLayoutValue(row);document.getElementById('layout-integration-free-controls')?.toggleAttribute('hidden',row.mode!=='free'||def.movable===false||row.hidden);const freeDetails=document.getElementById('layout-integration-free-details');if(freeDetails)freeDetails.hidden=row.mode!=='free'||def.movable===false||row.hidden;}
const bindInternalContentEditor=()=>{const textToggle=document.getElementById('layout-integration-content-text-enabled'),textInput=document.getElementById('layout-integration-content-text'),urlToggle=document.getElementById('layout-integration-content-url-enabled'),urlInput=document.getElementById('layout-integration-content-url'),altToggle=document.getElementById('layout-integration-content-alt-enabled'),altInput=document.getElementById('layout-integration-content-alt'),reset=document.getElementById('layout-integration-content-reset');textToggle?.addEventListener('change',()=>setIntegrationInternalContent('contentText',textToggle.checked,textInput?.value||'',false));textInput?.addEventListener('input',()=>{if(textToggle?.checked)setIntegrationInternalContent('contentText',true,textInput.value,true);});textInput?.addEventListener('blur',finishIntegrationInternalContentEdit);urlToggle?.addEventListener('change',()=>{const field=urlToggle.dataset.field||urlInput?.dataset.field;if(field)setIntegrationInternalContent(field,urlToggle.checked,urlInput?.value||'',false);});urlInput?.addEventListener('input',()=>{const field=urlInput.dataset.field||urlToggle?.dataset.field;if(field&&urlToggle?.checked)setIntegrationInternalContent(field,true,urlInput.value,true);});urlInput?.addEventListener('blur',finishIntegrationInternalContentEdit);altToggle?.addEventListener('change',()=>setIntegrationInternalContent('contentAlt',altToggle.checked,altInput?.value||'',false));altInput?.addEventListener('input',()=>{if(altToggle?.checked)setIntegrationInternalContent('contentAlt',true,altInput.value,true);});altInput?.addEventListener('blur',finishIntegrationInternalContentEdit);reset?.addEventListener('click',resetIntegrationInternalContent);};
bindInternalContentEditor();
function scheduleSelectionAwareRefresh(){if(layoutApi.layoutEditorActive)scheduleInspectorRefresh();}
document.addEventListener('click',event=>{if(event.target?.closest?.('.layout-edit-box,#layout-toolbar,#layout-properties'))scheduleSelectionAwareRefresh();});
document.addEventListener('change',event=>{if(event.target?.closest?.('#layout-toolbar,#layout-properties'))scheduleSelectionAwareRefresh();});
document.addEventListener('keyup',scheduleSelectionAwareRefresh);
window.addEventListener('resize',scheduleSelectionAwareRefresh);
new MutationObserver(scheduleSelectionAwareRefresh).observe(document.body,{attributes:true,attributeFilter:['class']});
document.addEventListener('pointermove',moveIntegrationPartPointer,{passive:false});
document.addEventListener('pointerup',event=>{endIntegrationPartPointer(event);scheduleSelectionAwareRefresh();});
LibreDisplayRuntime.exposeModule('layout',{integrationPartDefs,applyIntegrationInternalLayout,attachIntegrationLayout,integrationObserverSnapshot,refreshIntegrationMutationWatches,captureIntegrationFreePartScreenRects,preserveIntegrationFreePartScreenRects,setIntegrationInternalScope,setIntegrationInternalPart,setIntegrationInternalMode,setIntegrationInternalGeometry,setIntegrationInternalDirection,setIntegrationInternalContainerLayout,setIntegrationMajorLayout,setIntegrationInternalHidden,setIntegrationInternalGap,setIntegrationInternalAlign,setIntegrationInternalJustify,moveIntegrationInternalOrder,placeIntegrationInternalPart,nudgeIntegrationSelectedParts,integrationInternalPartNeedsRecovery,recoverIntegrationInternalPart,resetIntegrationInternalPart,resetIntegrationInternalLayout,setIntegrationInternalContent,resetIntegrationInternalContent,refreshIntegrationInternalLayoutInspector,renderIntegrationInternalPartBoxes}, {}, {globals:false});
}
// End source section: /js/layout/integration-layout.js
// LibreDisplay source section: /js/layout/remote.js
{
const layoutApi=()=>LibreDisplayRuntime.getModule("layout");
// Remote-display Arrange proxy and preview workspace.
const bootstrapApi=LibreDisplayRuntime.getModule('bootstrap');
const {serverPath}=bootstrapApi;
const {escHtml,resilientFetch}=LibreDisplayRuntime.getModule('shared');
let remoteLayoutProxyActive=false;
let remoteLayoutProxySyncTimer=null;
let remoteLayoutLiveSaveInFlight=false;
let remoteLayoutLiveCancelInFlight=false;
// Arrange edits the *existing* continuously rendered Owner native-live frame.
// Never move, reparent, reload, clone or replace that iframe: any such operation
// can destroy the browser scene and independently reroll media/integrations.
let remoteLayoutLiveEditing=false;
function remoteLayoutFrame(){
  return remoteLayoutLiveEditing?document.getElementById('ld-native-live-frame'):document.getElementById('remote-layout-preview-frame');
}
function remoteLayoutLiveCandidate(target=null){
  const frame=document.getElementById('ld-native-live-frame');
  if(!frame||!frame.isConnected||!(frame.getAttribute('src')||frame.hasAttribute('srcdoc')))return null;
  // A live Pi-sized frame was already established by the normal Owner view.
  // Its loaded document is the visual authority; a delayed device heartbeat or
  // missing savedAt timestamp must not make the Arrange button unresponsive.
  if(target&&(Math.abs(Number(frame.width)-Number(target.width))>2||Math.abs(Number(frame.height)-Number(target.height))>2))return null;
  try{
    const child=frame.contentWindow,doc=frame.contentDocument;
    if(!child||!doc||doc.readyState==='loading'||!doc.getElementById('app'))return null;
    const params=new URLSearchParams(child.location.search);
    if(child.location.origin!==location.origin||params.get('nativeLive')!=='1'||params.get('endpoint')!==bootstrapApi.ACTIVE_ENDPOINT)return null;
    const runtime=child.LibreDisplayRuntime,layout=runtime?.getModule?.('layout');
    if(typeof layout?.startLayoutEditor!=='function'||typeof layout?.layoutEditorPreviewState!=='function')return null;
    const saved=Number(runtime.getModule('config')?.cfg?._savedAt)||0;
    const ownerSaved=Number(LibreDisplayRuntime.getModule('config')?.cfg?._savedAt)||0;
    // Reject clearly mismatched saved revisions, not an absent timestamp.
    if(saved&&ownerSaved&&saved!==ownerSaved)return null;
    return frame;
  }catch(_e){return null;}
}
function remoteLayoutTargetFromLiveFrame(){
  const frame=remoteLayoutLiveCandidate();if(!frame)return null;
  const width=Math.round(Number(frame.width)||0),height=Math.round(Number(frame.height)||0);
  if(width<480||height<270||width>7680||height>4320)return null;
  const child=frame.contentWindow,parity=child?.__ldPhysicalParityStatus;
  if(Array.isArray(parity?.piSize)&&parity.piSize.length===2&&
     (Math.abs(Number(parity.piSize[0])-width)>2||Math.abs(Number(parity.piSize[1])-height)>2))return null;
  return {width,height,physical:true,online:true,deviceId:String(parity?.deviceId||''),
    dpr:Number(child.devicePixelRatio)||1,persisted:false,fromLiveFrame:true};
}
function remoteLayoutLiveEditorActive(){
  try{return remoteLayoutLiveEditing&&remoteLayoutFrame()?.contentWindow?.LibreDisplayRuntime?.getModule?.('layout')?.layoutEditorActive===true;}
  catch(_e){return false;}
}
function remoteLayoutInnerDocument(){try{return remoteLayoutFrame()?.contentDocument||null;}catch(e){return null;}}
function remoteLayoutProxyRoot(el){return el?.closest?.('#layout-toolbar,#layout-properties,#block-catalog,#block-config-modal')||null;}
function remoteLayoutProxyCounterpart(el){
  const doc=remoteLayoutInnerDocument(),root=remoteLayoutProxyRoot(el);if(!doc||!root)return null;
  if(el.id){const byId=doc.getElementById(el.id);if(byId)return byId;}
  const innerRoot=doc.getElementById(root.id);if(!innerRoot)return null;
  const selector='button,input,select,textarea',outerList=Array.from(root.querySelectorAll(selector)),innerList=Array.from(innerRoot.querySelectorAll(selector)),idx=outerList.indexOf(el);
  return idx>=0?innerList[idx]||null:null;
}
function remoteLayoutProxyMirrorElement(dst,src){
  if(!dst||!src)return;
  dst.toggleAttribute('hidden',src.hasAttribute('hidden'));
  if(src.getAttribute('aria-hidden')!==null)dst.setAttribute('aria-hidden',src.getAttribute('aria-hidden'));else dst.removeAttribute('aria-hidden');
  if(src.tagName==='SELECT'){if(dst.innerHTML!==src.innerHTML)dst.innerHTML=src.innerHTML;dst.value=src.value;dst.disabled=src.disabled;return;}
  if(src.tagName==='INPUT'||src.tagName==='TEXTAREA'){if(src.type==='checkbox'||src.type==='radio')dst.checked=src.checked;else dst.value=src.value;dst.disabled=src.disabled;return;}
  if(src.tagName==='BUTTON'){dst.disabled=src.disabled;const keepHelp=dst.classList.contains('help-tip');if(!keepHelp)dst.className=src.className;if(!src.querySelector('*'))dst.textContent=src.textContent;return;}
  dst.className=src.className;
  if(!src.querySelector('button,input,select,textarea'))dst.textContent=src.textContent;
}
// A live-scene reference is *read only*: never cancel a timer, mutate a DOM node,
// or change layout/font/fit state in the already-working Owner live iframe.
// The Arrange iframe is a separate JS realm and would otherwise draw unrelated
// stock photos and independently shuffled integration quotes.  A visual mirror
// must stay in the editor document, behind the editable dashboard elements.
let remoteLiveSceneLastSync=0;
let remoteLiveSceneImageUrl='';
let remoteLiveSceneImageGeneration=0;
let remoteLiveSceneLinked=false;
function remoteLiveSceneSource(){
  const liveFrame=document.getElementById('ld-native-live-frame');
  if(!liveFrame||!remoteLayoutPreviewTarget)return null;
  const width=Math.round(Number(remoteLayoutPreviewTarget.width)||0),height=Math.round(Number(remoteLayoutPreviewTarget.height)||0);
  if(Math.abs(Number(liveFrame.width)-width)>2||Math.abs(Number(liveFrame.height)-height)>2)return null;
  try{
    const win=liveFrame.contentWindow,doc=liveFrame.contentDocument;
    if(!win||!doc||doc.readyState!=='complete'||!doc.getElementById('app'))return null;
    if(win.location.origin!==location.origin||new URLSearchParams(win.location.search).get('endpoint')!==bootstrapApi.ACTIVE_ENDPOINT)return null;
    const ownerParity=win.__ldPhysicalParityStatus;
    if(ownerParity?.deviceId&&remoteLayoutPreviewTarget.deviceId&&ownerParity.deviceId!==remoteLayoutPreviewTarget.deviceId)return null;
    const sourceSaved=Number(win.LibreDisplayRuntime?.getModule?.('config')?.cfg?._savedAt)||0;
    const editorSaved=Number(remoteLayoutFrame()?.contentWindow?.LibreDisplayRuntime?.getModule?.('config')?.cfg?._savedAt)||0;
    if(!sourceSaved||!editorSaved||sourceSaved!==editorSaved)return null;
    return {doc,win};
  }catch(_e){return null;}
}
function remoteLiveSceneStatus(message,linked=false){
  remoteLiveSceneLinked=linked;
  const head=document.getElementById('remote-layout-preview-title');if(!head)return;
  let status=document.getElementById('remote-layout-scene-status');
  if(!status){status=document.createElement('em');status.id='remote-layout-scene-status';head.appendChild(status);}
  status.textContent=message;status.dataset.state=linked?'good':'pending';
}
function remoteLiveSceneVisibleMedia(source){
  const doc=source.doc,cfgApi=source.win.LibreDisplayRuntime?.getModule?.('config');
  const active=doc.getElementById(String(cfgApi?.bgActiveLayerId||''));
  const layers=[active,...doc.querySelectorAll('.bg-layer.show')].filter((layer,index,arr)=>layer&&arr.indexOf(layer)===index);
  for(const layer of layers){
    const video=layer.querySelector(':scope > video');
    if(video&&!video.hidden&&video.readyState>=2&&video.currentSrc)return {type:'video',url:video.currentSrc,media:video};
    const photo=layer.querySelector(':scope > img');
    if(photo&&photo.complete&&photo.naturalWidth>0&&(photo.currentSrc||photo.src))return {type:'image',url:photo.currentSrc||photo.src,media:photo};
  }
  return null;
}
function remoteLiveScenePhoto(editorDoc,source){
  const media=remoteLiveSceneVisibleMedia(source);if(!media||media.type!=='image')return false;
  const app=editorDoc.getElementById('app');if(!app)return false;
  let layer=editorDoc.getElementById('ld-arrange-live-scene-photo');
  if(!layer){
    layer=editorDoc.createElement('div');layer.id='ld-arrange-live-scene-photo';layer.className='bg-layer';
    layer.style.zIndex='1';layer.style.pointerEvents='none';
    const img=editorDoc.createElement('img');img.alt='';img.decoding='async';layer.appendChild(img);
    app.parentNode.insertBefore(layer,app);
  }
  const photo=layer.querySelector('img');
  const style=source.win.getComputedStyle(media.media);
  photo.style.objectFit=style.objectFit;photo.style.objectPosition=style.objectPosition;
  const url=media.url;
  if(url!==remoteLiveSceneImageUrl||photo.src!==url){
    remoteLiveSceneImageUrl=url;
    const generation=++remoteLiveSceneImageGeneration;
    // Keep the previous scene visible until the replacement has decoded.
    const candidate=new editorDoc.defaultView.Image();candidate.decoding='async';
    candidate.onload=()=>{
      if(generation!==remoteLiveSceneImageGeneration||!layer.isConnected)return;
      photo.src=url;layer.classList.add('show');
    };
    candidate.onerror=()=>{if(generation===remoteLiveSceneImageGeneration)remoteLiveSceneImageUrl='';};
    candidate.src=url;
    if(candidate.complete&&candidate.naturalWidth>0)candidate.onload();
  }
  return layer.classList.contains('show');
}
function remoteLiveSceneQuote(editorDoc,source){
  const liveBlocks=source.doc.querySelectorAll('.custom-block[data-block-id][data-block-type="integration"]');
  let mirrored=0;
  const sourceCfg=source.win.LibreDisplayRuntime?.getModule?.('config')?.cfg;
  const draft=remoteLayoutDraftState();
  for(const srcBlock of liveBlocks){
    const id=srcBlock.dataset.blockId;
    const savedBlock=(sourceCfg?.customBlocks||[]).find(block=>block?.id===id);
    const draftBlock=(draft?.customBlocks||[]).find(block=>block?.id===id);
    if(!savedBlock||!draftBlock||savedBlock.config?.plugin!=='grateful-dead'||draftBlock.config?.plugin!=='grateful-dead')continue;
    // Keep editing a changed integration independent. Only content from the
    // *same saved provider configuration* is suitable to mirror.
    const saved=JSON.stringify(savedBlock.config?.settings||{}),edited=JSON.stringify(draftBlock.config?.settings||{});
    if(saved!==edited)continue;
    const dstBlock=[...editorDoc.querySelectorAll('.custom-block[data-block-id][data-block-type="integration"]')].find(el=>el.dataset.blockId===id);
    if(!dstBlock)continue;
    const from=srcBlock.querySelector('.deadhead-quote'),to=dstBlock.querySelector('.deadhead-quote');
    if(!from||!to)continue;
    // Do not replace the element: Arrange may attach positioning, selection,
    // and per-part style to its existing node. Change only its content.
    if(to.innerHTML!==from.innerHTML)to.innerHTML=from.innerHTML;
    mirrored++;
  }
  return mirrored;
}
const REMOTE_LIVE_FIT_TARGETS={calendar:'#top-strip',current:'.wx-main',clock:'#clock-block',details:'.wx-details',daily:'#wx-forecast',hourly:'#wx-hourly-block'};
const remoteLiveSeededFits=new Map();
function remoteLiveSceneStable(value){
  if(Array.isArray(value))return value.map(remoteLiveSceneStable);
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,remoteLiveSceneStable(value[key])]));
  return value;
}
function clearRemoteLiveSceneFits(doc=remoteLayoutInnerDocument()){
  for(const [key,fit] of remoteLiveSeededFits){
    const element=doc?.querySelector(REMOTE_LIVE_FIT_TARGETS[key]);
    if(element?.style.getPropertyValue('--ld-physical-fit-'+key)===fit)element.style.removeProperty('--ld-physical-fit-'+key);
  }
  remoteLiveSeededFits.clear();
}
function remoteLiveSceneFit(editorDoc,source){
  const liveStatus=source.win.__ldPhysicalParityStatus;
  const editorStatus=editorDoc.defaultView.__ldPhysicalParityStatus;
  // Never override the Pi's acknowledged draft-specific fit; the live factor
  // below is only a first-frame visual reference for an *unchanged* draft.
  if(editorStatus?.previewId===remotePhysicalPreviewId&&Number(editorStatus?.previewRevision)===remotePhysicalPreviewRevision){
    remoteLiveSeededFits.clear();return false;
  }
  const size=liveStatus?.piSize||[],target=remoteLayoutPreviewTarget;
  const physical=!!liveStatus&&!liveStatus.previewId&&liveStatus.deviceId===target?.deviceId&&
    Math.abs(Number(size[0])-Number(target.width))<=2&&Math.abs(Number(size[1])-Number(target.height))<=2&&
    Number.isFinite(Number(liveStatus.at))&&Date.now()-Number(liveStatus.at)<46000;
  const saved=source.win.LibreDisplayRuntime?.getModule?.('config')?.cfg;
  const draft=remoteLayoutDraftState();
  const fields=['layoutMode','layoutBlocks','layoutContentScale','layoutElementStyle','layoutPartStyle','currentWeatherLayout','currentWeatherPartLayout','customBlocks'];
  const unchanged=!!saved&&!!draft&&fields.every(key=>JSON.stringify(remoteLiveSceneStable(saved[key]))===JSON.stringify(remoteLiveSceneStable(draft[key])));
  if(!physical||!unchanged){clearRemoteLiveSceneFits(editorDoc);return false;}
  let matched=0;
  for(const [key,selector] of Object.entries(REMOTE_LIVE_FIT_TARGETS)){
    const live=source.doc.querySelector(selector),editor=editorDoc.querySelector(selector);
    if(!live||!editor)continue;
    const value=live.style.getPropertyValue('--ld-physical-fit-'+key);
    if(!value||!Number.isFinite(Number.parseFloat(value)))continue;
    // Copy only a fit that was already applied by the working live child.
    if(editor.style.getPropertyValue('--ld-physical-fit-'+key)!==value)editor.style.setProperty('--ld-physical-fit-'+key,value);
    remoteLiveSeededFits.set(key,value);matched++;
  }
  return matched>0;
}
function syncRemoteLiveScene(force=false){
  if(!remoteLayoutProxyActive)return false;
  const now=Date.now();if(!force&&now-remoteLiveSceneLastSync<400)return remoteLiveSceneLinked;
  remoteLiveSceneLastSync=now;
  const source=remoteLiveSceneSource(),editorDoc=remoteLayoutInnerDocument();
  if(!source||!editorDoc?.getElementById('app')){
    clearRemoteLiveSceneFits(editorDoc);
    editorDoc?.getElementById('ld-arrange-live-scene-photo')?.remove();
    remoteLiveSceneImageUrl='';remoteLiveSceneImageGeneration++;
    remoteLiveSceneStatus('Waiting for matching live scene',false);
    return false;
  }
  const photo=remoteLiveScenePhoto(editorDoc,source),quotes=remoteLiveSceneQuote(editorDoc,source),fit=remoteLiveSceneFit(editorDoc,source);
  remoteLiveSceneStatus(photo?`Live scene linked${quotes?' · integrations linked':''}${fit?' · provisional fit':''}`:'Waiting for live photo',photo);
  return photo;
}
function clearRemoteLiveScene(){
  clearRemoteLiveSceneFits();
  remoteLiveSceneLastSync=0;remoteLiveSceneImageUrl='';remoteLiveSceneImageGeneration++;remoteLiveSceneLinked=false;
  try{remoteLayoutInnerDocument()?.getElementById('ld-arrange-live-scene-photo')?.remove();}catch(_e){}
  document.getElementById('remote-layout-scene-status')?.remove();
}
function syncRemoteLayoutProxyUi(){
  if(!remoteLayoutProxyActive)return;
  if(remoteLayoutLiveEditing&&!remoteLayoutLiveEditorActive()){
    // An asynchronous successful save closes the live child editor. It is never
    // permitted to switch into a distinct, independently randomized iframe.
    if(remoteLayoutLiveCancelInFlight)void handleEmbeddedLayoutEditorAction('cancelled');
    else if(!remoteLayoutLiveSaveInFlight)void handleEmbeddedLayoutEditorAction('saved');
    return;
  }
  const doc=remoteLayoutInnerDocument();if(!doc)return;
  const toolbar=document.getElementById('layout-toolbar'),props=document.getElementById('layout-properties');
  toolbar?.classList.add('show');props?.classList.add('show');toolbar?.setAttribute('aria-hidden','false');props?.setAttribute('aria-hidden','false');
  for(const rootId of ['layout-toolbar','layout-properties']){
    const outer=document.getElementById(rootId),inner=doc.getElementById(rootId);if(!outer||!inner)continue;
    for(const dst of outer.querySelectorAll('[id]')){const src=doc.getElementById(dst.id);if(src)remoteLayoutProxyMirrorElement(dst,src);}
  }
  const outerPicker=document.getElementById('remote-layout-element-picker'),innerPicker=doc.getElementById('layout-toolbar-block');
  if(outerPicker&&innerPicker){const current=innerPicker.value||'';if(outerPicker.innerHTML!==innerPicker.innerHTML)outerPicker.innerHTML=innerPicker.innerHTML;if(Array.from(outerPicker.options).some(o=>o.value===current))outerPicker.value=current;}
  const innerCatalog=doc.getElementById('block-catalog'),outerCatalog=document.getElementById('block-catalog');
  if(innerCatalog&&outerCatalog){const show=innerCatalog.classList.contains('show');outerCatalog.classList.toggle('show',show);outerCatalog.setAttribute('aria-hidden',show?'false':'true');if(show){const ig=doc.getElementById('block-catalog-grid'),og=document.getElementById('block-catalog-grid');if(ig&&og&&og.innerHTML!==ig.innerHTML)og.innerHTML=ig.innerHTML;const is=doc.getElementById('block-catalog-search'),os=document.getElementById('block-catalog-search');if(is&&os&&os.value!==is.value)os.value=is.value;}}
  const innerConfig=doc.getElementById('block-config-modal'),outerConfig=document.getElementById('block-config-modal');
  if(innerConfig&&outerConfig){const show=innerConfig.classList.contains('show');outerConfig.classList.toggle('show',show);outerConfig.setAttribute('aria-hidden',show?'false':'true');if(show){for(const id of ['block-config-title','block-config-sub']){const a=doc.getElementById(id),b=document.getElementById(id);if(a&&b)b.textContent=a.textContent;}const inf=doc.getElementById('block-config-fields'),outf=document.getElementById('block-config-fields');if(inf&&outf&&outf.innerHTML!==inf.innerHTML)outf.innerHTML=inf.innerHTML;for(const dst of outf?.querySelectorAll?.('[id]')||[]){const src=doc.getElementById(dst.id);if(src)remoteLayoutProxyMirrorElement(dst,src);}}}
  maybeQueueRemotePhysicalLayoutPreview();
  if(!remoteLayoutLiveEditing)syncRemoteLiveScene();
}
function scheduleRemoteLayoutProxySync(delay=0){if(!remoteLayoutProxyActive)return;if(delay){setTimeout(()=>remoteLayoutProxyActive&&syncRemoteLayoutProxyUi(),delay);return;}requestAnimationFrame(()=>remoteLayoutProxyActive&&syncRemoteLayoutProxyUi());}
function activateRemoteLayoutProxy(){
  if(remoteLayoutProxyActive)return;remoteLayoutProxyActive=true;document.body.classList.add('remote-layout-proxy');
  const toolbar=document.getElementById('layout-toolbar'),props=document.getElementById('layout-properties');toolbar?.classList.add('show');props?.classList.add('show');toolbar?.setAttribute('aria-hidden','false');props?.setAttribute('aria-hidden','false');
  initLayoutInspectorDrag();restoreLayoutInspectorPosition();syncRemoteLayoutProxyUi();
  clearInterval(remoteLayoutProxySyncTimer);remoteLayoutProxySyncTimer=setInterval(syncRemoteLayoutProxyUi,140);
}
function deactivateRemoteLayoutProxy(){
  clearRemoteLiveScene();
  remoteLayoutProxyActive=false;clearInterval(remoteLayoutProxySyncTimer);remoteLayoutProxySyncTimer=null;document.body.classList.remove('remote-layout-proxy');
  const toolbar=document.getElementById('layout-toolbar'),props=document.getElementById('layout-properties');toolbar?.classList.remove('show');props?.classList.remove('show');toolbar?.setAttribute('aria-hidden','true');props?.setAttribute('aria-hidden','true');
  document.getElementById('block-catalog')?.classList.remove('show');document.getElementById('block-config-modal')?.classList.remove('show');layoutApi().layoutInspectorDragState=null;
}
async function handleRemoteLayoutProxyEvent(e){
  if(!remoteLayoutProxyActive)return;const t=e.target?.closest?.('button,input,select,textarea');if(!t)return;const root=remoteLayoutProxyRoot(t);if(!root)return;
  if(t.classList.contains('help-tip'))return;
  if(t.id==='layout-properties-collapse'||t.id==='layout-properties-reset-position')return;
  const src=remoteLayoutProxyCounterpart(t);if(!src)return;
  if(e.type==='click'){
    if(t.tagName!=='BUTTON')return;e.preventDefault();e.stopImmediatePropagation();
    if(remoteLayoutLiveEditing&&t.id==='layout-save'){
      // A fresh compositor image alone is not evidence that editing handles
      // align with the Pi. Re-measure the Pi and reject mismatched revisions.
      if(!await verifyArrangeSaveAgainstPi())return;
      remoteLayoutLiveSaveInFlight=true;
    }
    if(remoteLayoutLiveEditing&&t.id==='layout-cancel')remoteLayoutLiveCancelInFlight=true;
    src.click();
    // A failed save keeps the live editor open. It must never silently close
    // or assert that the layout was saved.
    if(remoteLayoutLiveEditing&&t.id==='layout-save')setTimeout(()=>{
      if(remoteLayoutLiveEditing&&remoteLayoutLiveEditorActive())remoteLayoutLiveSaveInFlight=false;
      else if(remoteLayoutLiveEditing)void handleEmbeddedLayoutEditorAction('saved');
    },900);
    scheduleRemoteLayoutProxySync();scheduleRemoteLayoutProxySync(40);return;
  }
  if(!['INPUT','SELECT','TEXTAREA'].includes(t.tagName))return;e.stopImmediatePropagation();
  if(t.type==='checkbox'||t.type==='radio')src.checked=t.checked;else src.value=t.value;
  src.dispatchEvent(new Event(e.type,{bubbles:true}));scheduleRemoteLayoutProxySync();scheduleRemoteLayoutProxySync(35);
}
document.addEventListener('click',handleRemoteLayoutProxyEvent,true);
document.addEventListener('input',handleRemoteLayoutProxyEvent,true);
document.addEventListener('change',handleRemoteLayoutProxyEvent,true);
let remoteLayoutPreviewTarget=null;
let remoteLayoutPreviewSession=0;
let remotePhysicalPreviewId='';
let remotePhysicalPreviewRevision=0;
let remotePhysicalPreviewSignature='';
let remotePhysicalPreviewSeenSignature='';
let remotePhysicalPreviewSendTimer=null;
let remotePhysicalPreviewLeaseTimer=null;
let verifiedPhysicalRevision=-1,verifiedPhysicalSignature='',baselinePhysicalSignature=''; let physicalPairedRefreshTimer=null,physicalPairedRefreshBusy=false; function stopPhysicalPairedRefresh(){clearInterval(physicalPairedRefreshTimer);physicalPairedRefreshTimer=null;physicalPairedRefreshBusy=false;} function startPhysicalPairedRefresh(session){ stopPhysicalPairedRefresh(); physicalPairedRefreshTimer=setInterval(async()=>{ if(physicalPairedRefreshBusy||session!==remoteLayoutPreviewSession||!remoteLayoutLiveEditing||!remoteLayoutPreviewTarget)return; const state=remoteLayoutDraftState(),signature=JSON.stringify(state||{}),revision=remotePhysicalPreviewRevision; if(!state||(revision===0&&signature!==baselinePhysicalSignature)|| (revision>0&&(revision!==verifiedPhysicalRevision||signature!==verifiedPhysicalSignature)))return; const layout=remoteLayoutFrame()?.contentWindow?.LibreDisplayRuntime?.getModule?.('layout'); if(!layout||layout.layoutPointerState||layout.currentWeatherPartPointerState)return; physicalPairedRefreshBusy=true; try{ const snap=await requestFreshPiLayoutSnapshot(remoteLayoutPreviewTarget,revision?remotePhysicalPreviewId:'physical-live',revision); if(session!==remoteLayoutPreviewSession||!remoteLayoutLiveEditing||JSON.stringify(remoteLayoutDraftState())!==signature)return; const ref=await captureMatchedPiReference(remoteLayoutPreviewTarget,snap); if(session!==remoteLayoutPreviewSession||!remoteLayoutLiveEditing||JSON.stringify(remoteLayoutDraftState())!==signature){URL.revokeObjectURL(ref.url);return;} if(!LibreDisplayRuntime.getModule('remote')?.replaceArrangePhysicalReference?.(ref)){ URL.revokeObjectURL(ref.url);throw new Error('Pi image disconnected'); } if(!layout.setPhysicalEditorGeometry(snap))throw new Error('Physical element map rejected'); setRemotePhysicalParityStatus('Pi verification refreshed · live scene unchanged','good'); }catch(error){setRemotePhysicalParityStatus('Physical geometry refresh unavailable · '+String(error?.message||error).slice(0,105),'warn');} finally{physicalPairedRefreshBusy=false;} },6500); } function physicalDraftFootprintDelta(snapshot,state){ const editor=remoteLayoutFrame()?.contentWindow?.LibreDisplayRuntime?.getModule?.('layout'); if(!editor?.physicalDraftFootprintDeltaForEditor)return {ok:false,reason:'Pi-to-draft geometry bridge unavailable'}; return editor.physicalDraftFootprintDeltaForEditor(snapshot,state,3); } function checkedPiLayoutSnapshot(row,target,expectedId,expectedRevision){ const snap=row?.layoutRenderSnapshot; if(!row||!snap||String(row.mode)!=='local'||row.online!==true||String(row.deviceId)!==String(target?.deviceId)|| String(row.endpoint||'main')!==String(bootstrapApi.ACTIVE_ENDPOINT)|| Number(snap.width)!==Number(target.width)||Number(snap.height)!==Number(target.height)|| String(snap.previewId)!==String(expectedId)||Number(snap.revision)!==Number(expectedRevision)|| Number(snap.configSavedAt)!==Number(row.configSavedAt)|| !Number.isSafeInteger(Number(snap.capturedAt))||Number(snap.capturedAt)<=0|| !Array.isArray(snap.entities)||!Array.isArray(snap.parts)||snap.entities.length<5) return null; const keys=new Set(snap.entities.map(x=>x.key));if(!['calendar','clock','current','daily','hourly'].every(key=>keys.has(key)))return null; const child=remoteLayoutLiveCandidate(target),saved=Number(child?.contentWindow?.LibreDisplayRuntime?.getModule?.('config')?.cfg?._savedAt||0); if(saved&&Number(snap.configSavedAt)!==saved)return null; return snap; } async function requestFreshPiLayoutSnapshot(target,expectedId='physical-live',expectedRevision=0){ let before=0; try{const rows=await readDisplayDevices(),row=bestLayoutTargetDevice(rows);if(String(row?.deviceId)===String(target?.deviceId))before=Number(row?.layoutRenderSnapshot?.capturedAt)||0;}catch(_e){} const response=await resilientFetch(serverPath('/api/devices'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'heartbeat',endpoint:bootstrapApi.ACTIVE_ENDPOINT}),cache:'no-store'},{timeoutMs:5000,retry:false}); if(!response.ok)throw new Error('Could not request fresh Pi element measurements'); for(let attempt=0;attempt<30;attempt++){ const rows=await readDisplayDevices(),row=bestLayoutTargetDevice(rows),snap=checkedPiLayoutSnapshot(row,target,expectedId,expectedRevision); if(snap&&Number(snap.capturedAt)>before)return snap; await new Promise(resolve=>setTimeout(resolve,200)); } throw new Error('Pi did not report fresh measured rectangles for this display and revision'); } async function captureMatchedPiReference(target,snapshot){ return LibreDisplayRuntime.getModule('remote').captureArrangePhysicalReference(target,snapshot); } async function verifyArrangeSaveAgainstPi(){ if(!remoteLayoutLiveEditing||!remoteLayoutPreviewTarget||!remoteLayoutLiveEditorActive())return false; const state=remoteLayoutDraftState();if(!state)return false; const signature=JSON.stringify(state),revision=remotePhysicalPreviewRevision; if(revision>0&&(signature!==remotePhysicalPreviewSignature||revision!==verifiedPhysicalRevision||signature!==verifiedPhysicalSignature)){ setRemotePhysicalParityStatus('Pi has not verified your most recent edit · Save blocked','warn');return false; } if(revision===0&&signature!==baselinePhysicalSignature){setRemotePhysicalParityStatus('Pending layout edit has not reached the Pi · Save blocked','warn');return false;} if(revision===0){setRemotePhysicalParityStatus('No Pi-verified layout changes · use Cancel to leave Arrange','warn');return false;} const id=revision>0?remotePhysicalPreviewId:'physical-live'; try{ const snap=await requestFreshPiLayoutSnapshot(remoteLayoutPreviewTarget,id,revision); const check=physicalDraftFootprintDelta(snap,state); if(!check.ok)throw new Error(check.reason); const ref=await captureMatchedPiReference(remoteLayoutPreviewTarget,snap); if(!LibreDisplayRuntime.getModule('remote')?.replaceArrangePhysicalReference?.(ref)){ URL.revokeObjectURL(ref.url);throw new Error('Physical Pi image could not be synchronized'); } const layout=remoteLayoutFrame()?.contentWindow?.LibreDisplayRuntime?.getModule?.('layout'); if(!layout?.setPhysicalEditorGeometry?.(snap))throw new Error('Pi measurements do not fit the editor viewport'); if(JSON.stringify(remoteLayoutDraftState())!==signature)throw new Error('Arrange changed during Pi verification'); verifiedPhysicalRevision=revision;verifiedPhysicalSignature=signature; setRemotePhysicalParityStatus(`Pi verified · ${check.count} physical rectangles match within ${check.maxShift.toFixed(1)}px`,'good'); return true; }catch(error){setRemotePhysicalParityStatus('Save blocked · '+String(error?.message||error).slice(0,155),'warn');return false;} }
function newRemotePhysicalPreviewId(){const rand=globalThis.crypto?.getRandomValues?Array.from(globalThis.crypto.getRandomValues(new Uint32Array(2))).map(n=>n.toString(36)).join(''):Math.random().toString(36).slice(2);return `arrange-${Date.now().toString(36)}-${rand}`.slice(0,90);}
function setRemotePhysicalParityStatus(text,state='pending'){const el=document.getElementById('remote-layout-parity-status');if(el){el.textContent=String(text||'');el.dataset.state=state;}}
function remoteLayoutDraftState(){try{return remoteLayoutFrame()?.contentWindow?.LibreDisplayRuntime?.getModule?.('layout')?.layoutEditorPreviewState?.()||null;}catch(e){return null;}}
function stopRemotePhysicalPreviewTimers(){clearTimeout(remotePhysicalPreviewSendTimer);remotePhysicalPreviewSendTimer=null;clearInterval(remotePhysicalPreviewLeaseTimer);remotePhysicalPreviewLeaseTimer=null;}
function clearRemotePhysicalParityOverlay(){
  // Remove leftovers from either document, regardless of which frame the
  // editor currently considers active. This function never creates visuals.
  for(const id of ['ld-native-live-frame','remote-layout-preview-frame']){
    try{document.getElementById(id)?.contentDocument?.getElementById('ld-physical-parity-overlay')?.remove();}catch(_e){}
  }
}
function compareLayoutRenderSnapshots(pi,preview){
  const a=new Map((pi?.entities||[]).map(x=>[String(x.key||''),x])),b=new Map((preview?.entities||[]).map(x=>[String(x.key||''),x]));let maxDelta=0;const mismatchKeys=[];for(const [key,row] of a){const other=b.get(key);if(!other)continue;let delta=0;for(const scope of ['footprint','visual'])for(const field of ['x','y','w','h'])delta=Math.max(delta,Math.abs((Number(row?.[scope]?.[field])||0)-(Number(other?.[scope]?.[field])||0)));maxDelta=Math.max(maxDelta,delta);if(delta>2.5)mismatchKeys.push(key);}const sig=s=>new Set((s?.overlaps||[]).map(x=>[String(x.a||''),String(x.b||'')].sort().join('|'))),pa=sig(pi),pb=sig(preview);let collisionDiff=0;for(const key of pa)if(!pb.has(key))collisionDiff++;for(const key of pb)if(!pa.has(key))collisionDiff++;return {maxDelta,mismatchKeys,collisionDiff,piOverlaps:pa.size,piOffscreen:(pi?.offscreen||[]).length};
}
let remotePhysicalParityPollKey='';
async function pollRemotePhysicalParity(previewId=remotePhysicalPreviewId,revision=remotePhysicalPreviewRevision){
  if(!previewId||!remoteLayoutPreviewTarget)return;
  const key=previewId+':'+revision;
  if(remotePhysicalParityPollKey===key)return;
  remotePhysicalParityPollKey=key;
  const until=Date.now()+30000;
  try{
    while(Date.now()<until){
      if(previewId!==remotePhysicalPreviewId||revision!==remotePhysicalPreviewRevision)return;
      try{
        const rows=await readDisplayDevices(),row=bestLayoutTargetDevice(rows),snap=row?.layoutRenderSnapshot;
        if(row&&String(row.deviceId||'')===String(remoteLayoutPreviewTarget.deviceId||'')&&
           String(row.layoutPreviewId||'')===previewId&&Number(snap?.revision||0)===revision){
          const synced=remoteLayoutLiveEditing?true:LibreDisplayRuntime.getModule('remote')?.postPhysicalParityToArrangeRevision?.(row,previewId,revision)===true;
          if(synced){
            if(remoteLayoutLiveEditing){
if(JSON.stringify(remoteLayoutDraftState())!==remotePhysicalPreviewSignature)return; const valid=checkedPiLayoutSnapshot(row,remoteLayoutPreviewTarget,previewId,revision); if(!valid)continue; const match=physicalDraftFootprintDelta(valid,remoteLayoutDraftState()); if(!match.ok){setRemotePhysicalParityStatus('Pi draft geometry differs · '+match.reason,'warn');return;} try{ const ref=await captureMatchedPiReference(remoteLayoutPreviewTarget,valid); if(!LibreDisplayRuntime.getModule('remote')?.replaceArrangePhysicalReference?.(ref)){ URL.revokeObjectURL(ref.url);throw new Error('Pi pixel reference disconnected'); } const child=remoteLayoutFrame()?.contentWindow?.LibreDisplayRuntime?.getModule?.('layout'); if(!child?.setPhysicalEditorGeometry?.(valid))throw new Error('Pi handle mapping invalid'); verifiedPhysicalRevision=revision;verifiedPhysicalSignature=remotePhysicalPreviewSignature; setRemotePhysicalParityStatus(`Pi revision ${revision} verified · ${match.count} element rectangles`,'good'); }catch(error){setRemotePhysicalParityStatus('Pi image/rectangles not synchronized · '+String(error?.message||error).slice(0,100),'warn');} return; }
            // Wait until the SAME-ORIGIN preview actually applied this draft's
            // measurements. postMessage sent does not mean style applied; the
            // iframe may still be loading its saved config and editor DOM.
            const fit=row.layoutFitMetrics,frame=remoteLayoutFrame();
            for(let tick=0;tick<20;tick++){
              if(previewId!==remotePhysicalPreviewId||revision!==remotePhysicalPreviewRevision)return;
              const applied=frame?.contentWindow?.__ldPhysicalParityStatus;
              if(applied?.previewId===previewId&&Number(applied?.previewRevision)===revision&&
                 Number(applied?.capturedAt)===Number(fit?.capturedAt)){
                await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
                let local={};try{local=frame?.contentWindow?.LibreDisplayRuntime?.getModule?.('remote')?.captureLayoutRenderSnapshot?.(previewId,revision)||{};}catch(e){}
                const cmp=compareLayoutRenderSnapshots(snap,local);
                  const delta=Math.round(cmp.maxDelta*10)/10;
                if(cmp.piOverlaps||cmp.piOffscreen)setRemotePhysicalParityStatus(`Pi reports ${cmp.piOverlaps} overlap${cmp.piOverlaps===1?'':'s'}${cmp.piOffscreen?` · ${cmp.piOffscreen} off-screen`:''}`,'warn');
                else if(cmp.maxDelta>2.5||cmp.collisionDiff)setRemotePhysicalParityStatus(`Pi differs · max render shift ${delta}px`,'warn');
                else setRemotePhysicalParityStatus(`Pi verified · rendered geometry matches${delta?` within ${delta}px`:''}`,'good');
                return;
              }
              await new Promise(resolve=>setTimeout(resolve,150));
            }
          }
        }
      }catch(e){/* Do not assert parity without both device and iframe acknowledgement. */}
      await new Promise(resolve=>setTimeout(resolve,350));
    }
    if(previewId===remotePhysicalPreviewId&&revision===remotePhysicalPreviewRevision)
      setRemotePhysicalParityStatus('Pi fit verification unavailable — editing remains unverified','warn');
  }finally{if(remotePhysicalParityPollKey===key)remotePhysicalParityPollKey='';}
}
async function sendRemotePhysicalLayoutPreview({renew=false}={}){
  if(!remoteLayoutPreviewTarget?.physical||!remotePhysicalPreviewId||(renew&&!remotePhysicalPreviewRevision))return false;const state=remoteLayoutDraftState();if(!state)return false;const signature=JSON.stringify(state);if(!renew&&signature===remotePhysicalPreviewSignature)return false;if(signature!==remotePhysicalPreviewSignature){remotePhysicalPreviewSignature=signature;remotePhysicalPreviewRevision++;verifiedPhysicalRevision=-1;verifiedPhysicalSignature='';LibreDisplayRuntime.getModule('remote')?.clearPhysicalParityArrangeFrame?.();}setRemotePhysicalParityStatus('Applying draft on Pi…','pending');try{const res=await resilientFetch(serverPath('/api/devices'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'preview-layout',endpoint:bootstrapApi.ACTIVE_ENDPOINT,previewId:remotePhysicalPreviewId,previewRevision:remotePhysicalPreviewRevision,layoutPreview:state}),cache:'no-store'});if(!res.ok)throw new Error('HTTP '+res.status);pollRemotePhysicalParity(remotePhysicalPreviewId,remotePhysicalPreviewRevision);return true;}catch(e){setRemotePhysicalParityStatus('Pi live verification unavailable — using measured wall viewport','warn');return false;}
}
function maybeQueueRemotePhysicalLayoutPreview(){if(!remoteLayoutProxyActive||!remotePhysicalPreviewId)return;const state=remoteLayoutDraftState();if(!state)return;let signature='';try{signature=JSON.stringify(state);}catch(e){return;}if(signature===remotePhysicalPreviewSeenSignature)return;remotePhysicalPreviewSeenSignature=signature;verifiedPhysicalRevision=-1;verifiedPhysicalSignature='';clearTimeout(remotePhysicalPreviewSendTimer);remotePhysicalPreviewSendTimer=setTimeout(()=>{remotePhysicalPreviewSendTimer=null;sendRemotePhysicalLayoutPreview();},220);}
function startRemotePhysicalPreviewLease(){clearInterval(remotePhysicalPreviewLeaseTimer);remotePhysicalPreviewLeaseTimer=setInterval(()=>sendRemotePhysicalLayoutPreview({renew:true}),6500);}
function clearRemotePhysicalLayoutPreview(){clearRemotePhysicalParityOverlay();const previewId=remotePhysicalPreviewId,hadPreview=remotePhysicalPreviewRevision>0;stopRemotePhysicalPreviewTimers();remotePhysicalPreviewId='';remotePhysicalPreviewSignature='';remotePhysicalPreviewSeenSignature='';remotePhysicalPreviewRevision=0;verifiedPhysicalRevision=-1;verifiedPhysicalSignature='';baselinePhysicalSignature='';if(!previewId||!hadPreview)return;try{resilientFetch(serverPath('/api/devices'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'clear-layout-preview',endpoint:bootstrapApi.ACTIVE_ENDPOINT,previewId}),cache:'no-store',keepalive:true},{timeoutMs:2500,retry:false}).catch(()=>{});}catch(e){}}
function targetViewportFromDevice(row){
  if(!row||!['local','viewer'].includes(String(row.mode||'')))return null;
  const pairs=[
    ['layoutWidth','layoutHeight','layout viewport'],
    ['viewportWidth','viewportHeight','browser viewport'],
    ['visualViewportWidth','visualViewportHeight','visual viewport'],
    ['width','height','reported viewport'],
    ['screenWidth','screenHeight','screen viewport']
  ];
  let rawW=0,rawH=0,metric='';
  for(const [wk,hk,label] of pairs){
    const w=Number(row?.[wk]),h=Number(row?.[hk]);
    if(Number.isFinite(w)&&Number.isFinite(h)&&w>0&&h>0){rawW=w;rawH=h;metric=label;break;}
  }
  if(rawW<480||rawH<270||rawW>7680||rawH>4320)return null;
  const aspect=rawW/rawH;if(!Number.isFinite(aspect)||aspect<.4||aspect>4)return null;
  const width=Math.round(rawW),height=Math.round(rawH);
  return {width,height,metric,deviceId:String(row?.deviceId||''),mode:String(row?.mode||''),physical:String(row?.mode||'')==='local',online:!!row?.online,ageSeconds:Number(row?.ageSeconds)||0,lastSeen:Number(row?.lastSeen)||0,dpr:Number(row?.dpr)||1,visualWidth:Number(row?.visualViewportWidth)||0,visualHeight:Number(row?.visualViewportHeight)||0,visualScale:Number(row?.visualViewportScale)||1,screenWidth:Number(row?.screenWidth)||0,screenHeight:Number(row?.screenHeight)||0,fontProbeWidth:Number(row?.fontProbeWidth)||0,fontProbeHeight:Number(row?.fontProbeHeight)||0,fontName:String(row?.fontName||''),configSavedAt:Number(row?.configSavedAt)||0,persisted:!!row?.persistedKiosk};
}
function bestLayoutTargetDevice(rows,{freshSince=0,physicalOnly=true}={}){
  const candidates=(rows||[]).filter(row=>{
    if(!row||row.endpoint!==bootstrapApi.ACTIVE_ENDPOINT)return false;
    if(physicalOnly&&String(row.mode||'')!=='local')return false;
    if(freshSince&&Number(row.lastSeen||0)<freshSince)return false;
    return !!targetViewportFromDevice(row);
  }).sort((a,b)=>{
    const ao=a.online?1:0,bo=b.online?1:0;if(ao!==bo)return bo-ao;
    const ap=a.mode==='local'?1:0,bp=b.mode==='local'?1:0;if(ap!==bp)return bp-ap;
    return Number(b.lastSeen||0)-Number(a.lastSeen||0);
  });
  return candidates[0]||null;
}
async function readDisplayDevices(){
  const res=await resilientFetch(serverPath('/api/devices'),{cache:'no-store'}),data=await res.json().catch(()=>({}));
  if(!res.ok||!Array.isArray(data.devices))throw new Error(data.error||('HTTP '+res.status));
  return data.devices;
}
async function requestFreshDisplayMetrics(){
  const requestedAt=Date.now()/1000;
  try{await resilientFetch(serverPath('/api/devices'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'heartbeat',endpoint:bootstrapApi.ACTIVE_ENDPOINT}),cache:'no-store'});}catch(e){}
  let latestValid=null;
  for(let attempt=0;attempt<18;attempt++){
    await new Promise(resolve=>setTimeout(resolve,attempt?140:90));
    try{
      const rows=await readDisplayDevices(),valid=bestLayoutTargetDevice(rows),fresh=bestLayoutTargetDevice(rows,{freshSince:requestedAt-.15});
      if(valid)latestValid=valid;
      if(fresh)return fresh;
    }catch(e){}
  }
  return latestValid;
}
async function fetchRemoteLayoutTarget(){
  try{
    const row=await requestFreshDisplayMetrics();
    return targetViewportFromDevice(row);
  }catch(e){console.warn('Could not read target display viewport',e);}
  return null;
}
function remoteLayoutPreviewUrl(target=remoteLayoutPreviewTarget){
  const params=new URLSearchParams({endpoint:bootstrapApi.ACTIVE_ENDPOINT,layoutPreview:'1',targetWidth:String(Math.round(Number(target?.width)||0)),targetHeight:String(Math.round(Number(target?.height)||0)),targetDpr:String(Number(target?.dpr)||1),targetDeviceId:String(target?.deviceId||''),_:String(Date.now())});
  return '/layout-preview?'+params.toString();
}
function primeRemoteLayoutFrameViewport(frame,target=remoteLayoutPreviewTarget){
  if(!frame||!target)return;
  const width=Math.max(1,Math.round(Number(target.width)||1)),height=Math.max(1,Math.round(Number(target.height)||1));
  frame.width=String(width);frame.height=String(height);frame.style.width=width+'px';frame.style.height=height+'px';
}
function syncRemoteLayoutEditorAffordances(attempt=0){
  const frame=remoteLayoutFrame(),picker=document.getElementById('remote-layout-element-picker');if(!frame||!picker)return;
  try{
    const doc=frame.contentDocument,innerPicker=doc?.getElementById('layout-toolbar-block');
    if(!doc||!innerPicker||innerPicker.options.length<2){if(attempt<14)setTimeout(()=>syncRemoteLayoutEditorAffordances(attempt+1),100);return;}
    const current=picker.value;
    picker.innerHTML=Array.from(innerPicker.options).map(o=>`<option value="${escHtml(o.value)}"${o.disabled?' disabled':''}>${escHtml(o.textContent||o.label||'')}</option>`).join('');
    if(Array.from(picker.options).some(o=>o.value===current))picker.value=current;
  }catch(e){if(attempt<14)setTimeout(()=>syncRemoteLayoutEditorAffordances(attempt+1),100);}
}
function selectRemoteLayoutElement(key){
  if(!key)return;const frame=remoteLayoutFrame();
  try{frame?.contentWindow?.selectLayoutBlock?.(key);const inner=frame?.contentDocument?.getElementById('layout-toolbar-block');if(inner)inner.value=key;scheduleRemoteLayoutProxySync();}catch(e){}
}
function syncRemoteEditorHitTargets(scale){
  const frame=remoteLayoutFrame();
  try{
    const root=frame?.contentDocument?.documentElement;if(!root)return;
    const inv=Math.max(.25,Math.min(4,1/Math.max(.1,Number(scale)||1)));
    root.style.setProperty('--ld-editor-label-size',(11*inv).toFixed(2)+'px');
    root.style.setProperty('--ld-editor-label-pad-y',(4*inv).toFixed(2)+'px');
    root.style.setProperty('--ld-editor-label-pad-x',(7*inv).toFixed(2)+'px');
    root.style.setProperty('--ld-editor-label-radius',(5*inv).toFixed(2)+'px');
    root.style.setProperty('--ld-editor-handle-size',(18*inv).toFixed(2)+'px');
    root.style.setProperty('--ld-editor-handle-border',(2*inv).toFixed(2)+'px');
    root.style.setProperty('--ld-editor-border-size',(2*inv).toFixed(2)+'px');
    root.style.setProperty('--ld-editor-box-radius',(9*inv).toFixed(2)+'px');
  }catch(e){}
}
function fitRemoteLayoutPreview(){
  if(remoteLayoutLiveEditing)return; // The live iframe keeps its existing 100%-size viewport and position.
  const shell=document.getElementById('remote-layout-preview-shell'),stage=document.getElementById('remote-layout-preview-stage'),frame=document.getElementById('remote-layout-preview-frame');
  if(!shell?.classList.contains('show')||!stage||!frame||!remoteLayoutPreviewTarget)return;
  // Physical CSS coordinates are never scaled to fit the remote browser.
  // A smaller browser scrolls around the full-sized Pi canvas.
  const tw=remoteLayoutPreviewTarget.width,th=remoteLayoutPreviewTarget.height;
  primeRemoteLayoutFrameViewport(frame,remoteLayoutPreviewTarget);frame.style.left='0px';frame.style.top='0px';frame.style.transform='none';syncRemoteEditorHitTargets(1);
  const meta=document.getElementById('remote-layout-preview-meta');if(meta){const state=remoteLayoutPreviewTarget.online?'live physical display':(remoteLayoutPreviewTarget.persisted?'last physical kiosk heartbeat':'last reported physical display'),dpr=remoteLayoutPreviewTarget.dpr&&Math.abs(remoteLayoutPreviewTarget.dpr-1)>.01?` · DPR ${remoteLayoutPreviewTarget.dpr.toFixed(2)}`:'';meta.textContent=`${tw}×${th} physical CSS viewport${dpr} · ${state} · native 100% viewport · scroll to navigate`;}
}
async function openRemoteLayoutPreview(){
  const shell=document.getElementById('remote-layout-preview-shell'),frame=document.getElementById('remote-layout-preview-frame'),meta=document.getElementById('remote-layout-preview-meta');
  if(!shell||!frame){
    alert('Arrange cannot open: its editor controls are missing from the dashboard. Reload the page after updating LibreDisplay.');
    return;
  }
  if(remoteLayoutLiveEditing&&remoteLayoutLiveEditorActive())return;
  const session=++remoteLayoutPreviewSession;
  // Show the click response immediately; validate actual Pi pixels before enabling edits.
  shell.classList.add('show');shell.setAttribute('aria-hidden','false');
  if(meta)meta.textContent='Opening the current live dashboard for editing…';
  setRemotePhysicalParityStatus('Checking live frame','pending');
  remoteLayoutPreviewTarget=null;
  const activate=async(live,target)=>{
    if(session!==remoteLayoutPreviewSession||!shell.classList.contains('show'))return false;
    const remote=LibreDisplayRuntime.getModule('remote');let physical=null,reference=null,measured=null;
    try{
      const row=bestLayoutTargetDevice(await readDisplayDevices());
      physical=targetViewportFromDevice(row);
      if(!physical?.physical||!physical.online||!physical.deviceId||row.mode!=='local'||
         Math.abs(physical.width-target.width)>2||Math.abs(physical.height-target.height)>2)
        throw new Error('No matching live Pi screen; editing a browser approximation is unsafe');
      if(meta)meta.textContent='Measuring actual Pi element rectangles…';
      measured=await requestFreshPiLayoutSnapshot(physical);
      if(meta)meta.textContent='Pairing the Pi geometry with the real framebuffer…';
      reference=await captureMatchedPiReference(physical,measured);
    }catch(error){
      if(meta)meta.textContent='Arrange unavailable: '+String(error?.message||error).slice(0,170);
      setRemotePhysicalParityStatus('Physical Pi reference unavailable · no edits made','warn');return false;
    }
    if(session!==remoteLayoutPreviewSession||!shell.classList.contains('show')){
      URL.revokeObjectURL(reference?.url);return false;
    }
    remoteLayoutPreviewTarget=physical;
    remoteLayoutLiveEditing=true;document.body.classList.add('remote-layout-live-edit');
    try{
      const childLayout=live.contentWindow.LibreDisplayRuntime.getModule('layout');
      if(!childLayout.setPhysicalEditorGeometry?.(measured))throw new Error('Pi rectangle mapping is incomplete');
      childLayout.startLayoutEditor();
      if(!childLayout.physicalEditorIsMapped?.())throw new Error('Pi measured rectangles could not be mapped to the saved layout');
    }
    catch(error){
      remoteLayoutLiveEditing=false;document.body.classList.remove('remote-layout-live-edit');
      URL.revokeObjectURL(reference?.url);
      live.contentWindow.LibreDisplayRuntime?.getModule?.('layout')?.clearPhysicalEditorGeometry?.();
      if(meta)meta.textContent='The live dashboard could not enter editing mode. Reload the live view and retry.';
      setRemotePhysicalParityStatus('Editor startup failed','warn');
      console.error('Arrange live editor startup failed',error);return false;
    }
    if(!remoteLayoutLiveEditorActive()){
      remoteLayoutLiveEditing=false;document.body.classList.remove('remote-layout-live-edit');
      URL.revokeObjectURL(reference?.url);
      live.contentWindow.LibreDisplayRuntime?.getModule?.('layout')?.clearPhysicalEditorGeometry?.();
      if(meta)meta.textContent='The live dashboard did not enter editing mode. Reload the live view and retry.';
      setRemotePhysicalParityStatus('Editor not ready','warn');return false;
    }
    try{remote.startArrangePhysicalReference(live,physical,reference);}
    catch(error){URL.revokeObjectURL(reference?.url);closeRemoteLayoutPreview();if(meta)meta.textContent='Could not retain Pi verification capture: '+String(error);return false;}
    remotePhysicalPreviewId=newRemotePhysicalPreviewId();remotePhysicalPreviewRevision=0;
    remotePhysicalPreviewSignature='';remotePhysicalPreviewSeenSignature=JSON.stringify(remoteLayoutDraftState()||{});
    baselinePhysicalSignature=remotePhysicalPreviewSeenSignature;
    verifiedPhysicalRevision=-1;verifiedPhysicalSignature='';
    if(meta)meta.textContent=`${physical.width}×${physical.height} · live Owner scene · ${measured.entities.length} Pi elements verified`;
    setRemotePhysicalParityStatus('Live Owner handles mapped · Pi verification retained · unchanged draft not applied','good');
    activateRemoteLayoutProxy();syncRemoteLayoutEditorAffordances();scheduleRemoteLayoutProxySync(60);
    startPhysicalPairedRefresh(session);
    // Match real compositor pixels before claiming the editor is representative.
    void verifyLiveArrangePhysicalTarget(session,physical);
    return true;
  };
  let target=remoteLayoutTargetFromLiveFrame();
  if(target){
    const live=remoteLayoutLiveCandidate(target);
    if(live){await activate(live,target);return;}
  }
  // The owner frame may still be loading after a cold start. Retry briefly,
  // making the reason visible rather than falling through to a black preview.
  if(meta)meta.textContent='Waiting for the live dashboard to finish loading…';
  for(let attempt=0;attempt<16;attempt++){
    await new Promise(resolve=>setTimeout(resolve,200));
    if(session!==remoteLayoutPreviewSession||!shell.classList.contains('show'))return;
    target=remoteLayoutTargetFromLiveFrame();
    const live=target&&remoteLayoutLiveCandidate(target);
    if(live){await activate(live,target);return;}
  }
  if(meta)meta.textContent='Arrange cannot start because the native live dashboard is not ready or its saved configuration differs. Reload the normal view, then retry. No separate scene was created.';
  setRemotePhysicalParityStatus('Live frame unavailable · Close or Reload preview','warn');
}
async function verifyLiveArrangePhysicalTarget(session,liveTarget){
  // The physical heartbeat is a verification task, never the Arrange entry gate.
  let authoritative=null;
  try{const rows=await readDisplayDevices();authoritative=targetViewportFromDevice(bestLayoutTargetDevice(rows));}
  catch(_e){/* Keep the editor responsive during a server/heartbeat outage. */}
  if(session!==remoteLayoutPreviewSession||!remoteLayoutLiveEditing)return;
  if(!authoritative||!authoritative.online||!authoritative.deviceId){
    setRemotePhysicalParityStatus('Pi unavailable · visual editing only · unverified','warn');return;
  }
  if(Math.abs(authoritative.width-liveTarget.width)>2||Math.abs(authoritative.height-liveTarget.height)>2||
     (liveTarget.deviceId&&authoritative.deviceId!==liveTarget.deviceId)){
    setRemotePhysicalParityStatus('Pi viewport changed · editing not physically verified','warn');return;
  }
  remoteLayoutPreviewTarget=authoritative;
  setRemotePhysicalParityStatus('Pi unchanged · edit an element to verify the draft','pending');
  startRemotePhysicalPreviewLease();
  setTimeout(()=>{if(session===remoteLayoutPreviewSession)maybeQueueRemotePhysicalLayoutPreview();},90);
}
function closeRemoteLayoutPreview({preservePhysical=false}={}){
  stopPhysicalPairedRefresh();
  LibreDisplayRuntime.getModule('remote')?.stopArrangePhysicalReference?.();
  clearRemotePhysicalParityOverlay();
  remoteLayoutPreviewSession++;
  if(remoteLayoutLiveEditing){
    if(remoteLayoutLiveEditorActive()){
      // The Close action is Cancel, not a hidden save or a destructive reload.
      try{remoteLayoutFrame()?.contentWindow?.LibreDisplayRuntime?.getModule?.('layout')?.cancelLayoutEditor?.();}catch(_e){}
    }
    remoteLayoutLiveEditing=false;remoteLayoutLiveSaveInFlight=false;remoteLayoutLiveCancelInFlight=false;
    document.body.classList.remove('remote-layout-live-edit');
  }
  deactivateRemoteLayoutProxy();
  if(preservePhysical){stopRemotePhysicalPreviewTimers();clearRemotePhysicalParityOverlay();remotePhysicalPreviewId='';remotePhysicalPreviewSignature='';remotePhysicalPreviewSeenSignature='';remotePhysicalPreviewRevision=0;}else clearRemotePhysicalLayoutPreview();
  const shell=document.getElementById('remote-layout-preview-shell'),frame=document.getElementById('remote-layout-preview-frame');
  if(shell){shell.classList.remove('show');shell.setAttribute('aria-hidden','true');}
  if(frame){frame.onload=null;frame.removeAttribute('src');frame.src='about:blank';frame.style.removeProperty('transform');frame.style.removeProperty('width');frame.style.removeProperty('height');frame.style.removeProperty('left');frame.style.removeProperty('top');}
  remoteLayoutPreviewTarget=null;document.body.classList.remove('remote-layout-proxy');
  document.getElementById('layout-toolbar')?.classList.remove('show');document.getElementById('layout-properties')?.classList.remove('show');document.getElementById('block-catalog')?.classList.remove('show');document.getElementById('block-config-modal')?.classList.remove('show');
}
function reloadRemoteLayoutPreview(){
  if(remoteLayoutLiveEditing){
    if(!confirm('Discard unsaved Arrange changes and reopen editing on the same live display?'))return;
    closeRemoteLayoutPreview();
    void openRemoteLayoutPreview();
    return;
  }
  const shell=document.getElementById('remote-layout-preview-shell'),frame=document.getElementById('remote-layout-preview-frame');if(!frame||!shell?.classList.contains('show'))return;
  if(!remoteLayoutPreviewTarget){openRemoteLayoutPreview();return;}
  const session=++remoteLayoutPreviewSession;deactivateRemoteLayoutProxy();
  primeRemoteLayoutFrameViewport(frame,remoteLayoutPreviewTarget);
  frame.onload=()=>{if(session!==remoteLayoutPreviewSession||!shell.classList.contains('show'))return;activateRemoteLayoutProxy();fitRemoteLayoutPreview();syncRemoteLayoutEditorAffordances();scheduleRemoteLayoutProxySync(60);remotePhysicalPreviewSeenSignature='';setTimeout(maybeQueueRemotePhysicalLayoutPreview,90);};
  frame.src=remoteLayoutPreviewUrl(remoteLayoutPreviewTarget);
}
async function handleEmbeddedLayoutEditorAction(action){
  if(action==='saved'){
    const wasLive=remoteLayoutLiveEditing;
    remoteLayoutLiveSaveInFlight=false;
    closeRemoteLayoutPreview({preservePhysical:true});
    if(wasLive)await LibreDisplayRuntime.getModule('layout')?.requestSavedLayoutDisplayApply?.(true);
    await LibreDisplayRuntime.getModule('remote').pollServerConfig();
    openSetup(false);
    return;
  }
  if(action==='cancelled'){closeRemoteLayoutPreview();openSetup(false);}
}
function notifyLayoutPreviewParent(action){
  // The native Owner child can report an edit transaction, but only when its
  // parent has explicitly entered live-scene Arrange. Never interfere with
  // normal viewing, normal settings, or unrelated embedded dashboards.
  const nativeChild=bootstrapApi.PAGE_PARAMS.get('nativeLive')==='1';
  if(window.parent===window||(!LAYOUT_PREVIEW_MODE&&!nativeChild))return;
  if(nativeChild){
    try{if(!window.parent.document.body.classList.contains('remote-layout-live-edit'))return;}
    catch(_e){return;}
  }
  try{if(window.parent.location.origin===location.origin&&typeof window.parent.handleEmbeddedLayoutEditorAction==='function'){window.parent.handleEmbeddedLayoutEditorAction(action);return;}}catch(e){}
  window.parent.postMessage({type:'libredisplay-layout-editor',action},location.origin);
}
window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==remoteLayoutFrame()?.contentWindow)return;const msg=e.data||{};if(msg.type!=='libredisplay-layout-editor')return;handleEmbeddedLayoutEditorAction(msg.action);});
function launchLayoutEditorFromSettings(){
  if(LibreDisplayRuntime.getModule('system').settingsDirty&&!confirm('You have unsaved Settings changes. The layout editor uses the currently saved dashboard settings. Continue without saving those other changes?'))return;
  try{closeSetup(true);}catch(error){console.error('Could not close Settings for Arrange',error);alert('Arrange could not close Settings. Reload the page and retry.');return;}
  if(bootstrapApi.REMOTE_SETTINGS_MODE){void openRemoteLayoutPreview();return;}setTimeout(startLayoutEditor,80);
}
function stopLayoutEditorUi(){LibreDisplayRuntime.getModule("layout")?.clearPhysicalEditorGeometry?.();
  toggleLayoutShortcuts(false);
  layoutEditorActive=false;LibreDisplayRuntime.getModule('layout').refreshIntegrationMutationWatches?.();layoutApi().layoutPointerState=null;layoutSelectedKey='';layoutApi().layoutSelectedKeys=[];layoutApi().layoutUndoStack=[];layoutApi().layoutRedoStack=[];updateLayoutHistoryButtons();
  document.body.classList.remove('layout-editing');
  const layer=document.getElementById('layout-editor-layer'),toolbar=document.getElementById('layout-toolbar'),props=document.getElementById('layout-properties');
  layer?.classList.remove('show','grid-on');toolbar?.classList.remove('show');props?.classList.remove('show');layer?.setAttribute('aria-hidden','true');toolbar?.setAttribute('aria-hidden','true');props?.setAttribute('aria-hidden','true');
  if(layer)layer.innerHTML='';closeBlockCatalog();document.getElementById('block-config-modal')?.classList.remove('show');layoutCustomBlocksDraft=[];layoutApi().layoutContentScaleDraft={};layoutApi().layoutElementStyleDraft={};layoutApi().layoutPartStyleDraft={};layoutApi().currentWeatherPartLayoutDraft={};layoutApi().currentWeatherLayoutDraft=cfg.currentWeatherLayout||'stacked';layoutApi().currentWeatherPartPointerState=null;layoutApi().layoutSelectedPart='whole';layoutApi().layoutSelectedPartKeys=[];layoutApi().layoutScaleEditActive=false;layoutApi().layoutStyleEditField='';layoutApi().layoutPartFineEditField='';layoutApi().layoutInspectorDragState=null;layoutApi().layoutSessionViewport=null;
  document.removeEventListener('pointermove',moveLayoutPointer);document.removeEventListener('pointerup',endLayoutPointer);
}
// Preserve the compatibility bridge for legacy bare-identifier callers.
LibreDisplayRuntime.exposeModule("layout", {remoteLayoutFrame,remoteLayoutLiveCandidate,remoteLayoutTargetFromLiveFrame,verifyLiveArrangePhysicalTarget,remoteLayoutLiveEditorActive,remoteLayoutInnerDocument,remoteLayoutProxyRoot,remoteLayoutProxyCounterpart,remoteLayoutProxyMirrorElement,syncRemoteLayoutProxyUi,scheduleRemoteLayoutProxySync,activateRemoteLayoutProxy,deactivateRemoteLayoutProxy,handleRemoteLayoutProxyEvent,targetViewportFromDevice,bestLayoutTargetDevice,readDisplayDevices,requestFreshDisplayMetrics,fetchRemoteLayoutTarget,newRemotePhysicalPreviewId,setRemotePhysicalParityStatus,compareLayoutRenderSnapshots,pollRemotePhysicalParity,sendRemotePhysicalLayoutPreview,maybeQueueRemotePhysicalLayoutPreview,clearRemotePhysicalLayoutPreview,remoteLayoutPreviewUrl,primeRemoteLayoutFrameViewport,syncRemoteLayoutEditorAffordances,selectRemoteLayoutElement,syncRemoteEditorHitTargets,fitRemoteLayoutPreview,openRemoteLayoutPreview,closeRemoteLayoutPreview,reloadRemoteLayoutPreview,handleEmbeddedLayoutEditorAction,notifyLayoutPreviewParent,launchLayoutEditorFromSettings,stopLayoutEditorUi}, {
  "remoteLayoutProxyActive": {configurable:true,get:()=>remoteLayoutProxyActive,set:(value)=>{remoteLayoutProxyActive=value;}},
  "remoteLayoutLiveEditing": {configurable:true,get:()=>remoteLayoutLiveEditing},
  "remoteLayoutProxySyncTimer": {configurable:true,get:()=>remoteLayoutProxySyncTimer,set:(value)=>{remoteLayoutProxySyncTimer=value;}},
  "remoteLayoutPreviewTarget": {configurable:true,get:()=>remoteLayoutPreviewTarget,set:(value)=>{remoteLayoutPreviewTarget=value;}},
  "remoteLayoutPreviewSession": {configurable:true,get:()=>remoteLayoutPreviewSession,set:(value)=>{remoteLayoutPreviewSession=value;}}
}, {globalFunctions:['remoteLayoutFrame','remoteLayoutInnerDocument','scheduleRemoteLayoutProxySync','selectRemoteLayoutElement','fitRemoteLayoutPreview','closeRemoteLayoutPreview','reloadRemoteLayoutPreview','notifyLayoutPreviewParent','launchLayoutEditorFromSettings','stopLayoutEditorUi'],globalStates:['remoteLayoutProxyActive']});
}
// End source section: /js/layout/remote.js
// LibreDisplay source section: /js/layout/persistence.js
{
const layoutApi=()=>LibreDisplayRuntime.getModule("layout");
// Arrange save/cancel/reset commands, keyboard nudging, and resize reconciliation.
const {saveCfg}=LibreDisplayRuntime.getModule('config');
const bootstrapApi=LibreDisplayRuntime.getModule('bootstrap');
const {serverPath}=bootstrapApi;
const {normalizeHexColor,resilientFetch}=LibreDisplayRuntime.getModule('shared');
async function requestSavedLayoutDisplayApply(force=false){
  if(!force&&!LAYOUT_PREVIEW_MODE&&!bootstrapApi.REMOTE_SETTINGS_MODE)return {ok:true,requested:false};
  try{
    const response=await resilientFetch(serverPath('/api/devices'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({endpoint:bootstrapApi.ACTIVE_ENDPOINT,action:'apply-config',targetSavedAt:Number(cfg?._savedAt||0)}),cache:'no-store'},{timeoutMs:7000,attempts:2});
    const data=await response.json().catch(()=>({}));
    if(!response.ok||!data?.ok)throw new Error(data?.error||`HTTP ${response.status}`);
    return {ok:true,requested:true,endpoint:String(data.endpoint||bootstrapApi.ACTIVE_ENDPOINT)};
  }catch(error){return {ok:false,requested:true,error:String(error?.message||error)};}
}
function cancelLayoutEditor(){
  const hadSession=layoutEditorActive||!!layoutApi().layoutEditorOriginal;
  if(hadSession){
    const o=layoutApi().layoutEditorOriginal||{layoutMode:'default',layoutBlocks:{},layoutContentScale:{},layoutElementStyle:{},layoutPartStyle:{},currentWeatherLayout:'stacked',currentWeatherPartLayout:{},layoutGridPx:20,layoutSnap:true};
    cfg.layoutMode=o.layoutMode;cfg.layoutBlocks=JSON.parse(JSON.stringify(o.layoutBlocks||{}));cfg.layoutContentScale=JSON.parse(JSON.stringify(o.layoutContentScale||{}));cfg.layoutElementStyle=JSON.parse(JSON.stringify(o.layoutElementStyle||{}));cfg.layoutPartStyle=JSON.parse(JSON.stringify(o.layoutPartStyle||{}));cfg.currentWeatherLayout=o.currentWeatherLayout||'stacked';cfg.currentWeatherPartLayout=JSON.parse(JSON.stringify(o.currentWeatherPartLayout||{}));cfg.layoutGridPx=o.layoutGridPx||20;cfg.layoutSnap=o.layoutSnap!==false;cfg.customBlocks=JSON.parse(JSON.stringify(layoutCustomBlocksOriginal||[]));customBlockRenderSignature='';
  }
  const pristine=hadSession&&layoutApi().layoutEditorOriginal?.layoutMode==='custom'&&Object.keys(layoutApi().layoutEditorDraft||{}).length===Object.keys(layoutApi().layoutEditorOriginal.layoutBlocks||{}).length&&Object.entries(layoutApi().layoutEditorDraft||{}).every(([key,value])=>JSON.stringify(value)===JSON.stringify(layoutApi().layoutEditorOriginal.layoutBlocks[key]))&&JSON.stringify(layoutCustomBlocksOriginal||[])===JSON.stringify(layoutCustomBlocksDraft||[])&&JSON.stringify(layoutApi().layoutEditorOriginal.layoutContentScale||{})===JSON.stringify(layoutApi().layoutContentScaleDraft||{})&&JSON.stringify(layoutApi().layoutEditorOriginal.layoutElementStyle||{})===JSON.stringify(layoutApi().layoutElementStyleDraft||{})&&JSON.stringify(layoutApi().layoutEditorOriginal.layoutPartStyle||{})===JSON.stringify(layoutApi().layoutPartStyleDraft||{})&&(layoutApi().layoutEditorOriginal.currentWeatherLayout||'stacked')===(layoutApi().currentWeatherLayoutDraft||'stacked');
  stopLayoutEditorUi();
  if(hadSession){if(pristine)updateCustomBlockUniversalStates(cfg.customBlocks);else{renderCustomBlocks(cfg.customBlocks);applyUiCustomization(cfg);}}else document.body.classList.remove('layout-editing');
  layoutApi().layoutEditorOriginal=null;layoutCustomBlocksOriginal=[];
  if((LAYOUT_PREVIEW_MODE||bootstrapApi.PAGE_PARAMS.get('nativeLive')==='1')&&window.parent!==window)setTimeout(()=>notifyLayoutPreviewParent('cancelled'),0);
}
function resetLayoutEditorDraft(){
  if(!layoutEditorActive)return;pushLayoutHistory();
  layoutApi().layoutEditorDraft=measureDefaultLayoutRects();layoutApi().currentWeatherPartLayoutDraft={};layoutApi().currentWeatherLayoutDraft='stacked';layoutSelectedKey='';layoutApi().layoutSelectedKeys=[];
  cfg.layoutMode='custom';cfg.layoutBlocks=JSON.parse(JSON.stringify(layoutApi().layoutEditorDraft));
  document.body.classList.add('custom-layout','layout-editing');
  for(const [key,r] of Object.entries(layoutApi().layoutEditorDraft))applyOneLayoutRect(key,r);
  renderLayoutEditorBoxes();
}
function recoverSelectedLayoutItem(){
  const l=layoutApi(),selectedKey=l.layoutSelectedKey,selectedPart=l.layoutSelectedPart;
  if(!l.layoutEditorActive||!selectedKey)return false;
  if(selectedPart!=='whole'){
    const customId=customKeyId(selectedKey);
    if(customId){const ok=l.recoverIntegrationInternalPart?.();if(ok){l.renderLayoutEditorBoxes();l.updateLayoutSelectedInfo();}return !!ok;}
    l.pushLayoutHistory();const current=l.selectedPartStyle(),patch={visible:true};
    if(selectedKey==='current'&&l.currentWeatherLayoutDraft==='free'){
      const fallback=l.CURRENT_WEATHER_PART_FALLBACKS?.[selectedPart]||{x:40,y:40,w:20,h:10,z:2},row={...fallback,...(l.currentWeatherPartLayoutDraft?.[selectedPart]||{})},w=Math.max(2,Number(row.w)||20),h=Math.max(2,Number(row.h)||10);
      row.x=(100-w)/2;row.y=(100-h)/2;l.currentWeatherPartLayoutDraft={...(l.currentWeatherPartLayoutDraft||{}),[selectedPart]:row};l.writeBuiltInPartStyle('current',selectedPart,patch);
    }else if(current.mode==='free'){
      if(current.preserveFlow){patch.x=Number.isFinite(Number(current.originX))?Number(current.originX):0;patch.y=Number.isFinite(Number(current.originY))?Number(current.originY):0;}
      else{patch.x=(100-Math.max(2,Number(current.w)||20))/2;patch.y=(100-Math.max(2,Number(current.h)||10))/2;}
      l.writeBuiltInPartStyle(selectedKey,selectedPart,patch);
    }else l.writeBuiltInPartStyle(selectedKey,selectedPart,patch);
    l.applyLayoutInspectorPreview();l.renderCurrentWeatherPartBoxes();l.renderBuiltInPartBoxes();l.updateLayoutSelectedInfo();return true;
  }
  const raw=l.layoutEditorRectForKey(selectedKey),def=l.layoutEditorDefForKey(selectedKey);if(!raw||!def||def.locked)return false;
  const vp=l.layoutViewportSize(),px=l.pxRectFromNormalized(raw),width=Math.max(def.minW||40,Math.min(vp.width,px.width)),height=Math.max(def.minH||40,Math.min(vp.height,px.height)),left=Math.max(0,Math.min(vp.width-width,px.left)),top=Math.max(0,Math.min(vp.height-height,px.top));
  if(Math.abs(left-px.left)<.1&&Math.abs(top-px.top)<.1&&Math.abs(width-px.width)<.1&&Math.abs(height-px.height)<.1)return true;
  l.pushLayoutHistory();l.setLayoutEditorRectForKey(selectedKey,l.normalizedRectFromPx({left,top,width,height}));l.renderLayoutEditorBoxes();l.selectLayoutBlock(selectedKey,true);return true;
}
function resetSelectedLayoutBlock(){
  if(!layoutEditorActive||!layoutSelectedKey)return;pushLayoutHistory();
  const customId=customKeyId(layoutSelectedKey);if(customId){const b=customBlockById(customId,layoutCustomBlocksDraft);if(!b)return;b.rect=defaultBlockRect(b.type);b.config=b.config||{};Object.assign(b.config,{_contentScale:100,_hAlign:'auto',_vAlign:'auto',_fontFamily:'',_textColor:'',_opacity:100,_internalLayout:{}});renderCustomBlocks(layoutCustomBlocksDraft);renderLayoutEditorBoxes();selectLayoutBlock(layoutSelectedKey);return;}
  if(!layoutApi().LAYOUT_BLOCK_DEFS[layoutSelectedKey])return;
  cfg.layoutMode='custom';cfg.layoutBlocks=JSON.parse(JSON.stringify(layoutApi().layoutEditorDraft));
  const defaults=measureDefaultLayoutRects(),r=defaults[layoutSelectedKey];if(!r)return;
  layoutApi().layoutEditorDraft[layoutSelectedKey]=r;layoutApi().layoutContentScaleDraft[layoutSelectedKey]=100;layoutApi().layoutElementStyleDraft[layoutSelectedKey]={hAlign:'auto',vAlign:'auto',fontFamily:'',textColor:'',opacity:100,fitContent:true};layoutApi().layoutPartStyleDraft[layoutSelectedKey]={};if(layoutSelectedKey==='current'){layoutApi().currentWeatherPartLayoutDraft={};layoutApi().currentWeatherLayoutDraft='stacked';}cfg.layoutBlocks=JSON.parse(JSON.stringify(layoutApi().layoutEditorDraft));
  document.body.classList.add('custom-layout','layout-editing');
  for(const [key,rect] of Object.entries(layoutApi().layoutEditorDraft))applyOneLayoutRect(key,rect);
  renderLayoutEditorBoxes();selectLayoutBlock(layoutSelectedKey);
}
function resetSavedBlockLayout(){
  if(!confirm('Reset the saved drag/resize block arrangement and return to the default dashboard geometry?'))return;
  cfg.layoutMode='default';cfg.layoutBlocks={};saveCfg();applyUiCustomization(cfg);updateLayoutModeStatus(cfg);setAppearanceForm(cfg);
}
function nudgeSelectedLayoutBlock(key,resize=false){
  const l=layoutApi(),selectedKey=l.layoutSelectedKey,selectedPart=l.layoutSelectedPart;
  if(l.layoutEditorActive&&selectedPart!=='whole'&&customKeyId(selectedKey))return !!l.nudgeIntegrationSelectedParts?.(key,resize);
  if(l.layoutEditorActive&&selectedPart!=='whole'&&!customKeyId(selectedKey)){
    if(resize){const current=l.selectedPartStyle(),delta=(key==='ArrowRight'||key==='ArrowDown')?5:(key==='ArrowLeft'||key==='ArrowUp')?-5:0;if(delta){l.setSelectedPartStyleValue('scale',Math.min(300,Math.max(25,current.scale+delta)),false);return true;}}
    const partKeys=(l.layoutPartSelectionKeys?.()||[]),dx=key==='ArrowRight'?1:key==='ArrowLeft'?-1:0,dy=key==='ArrowDown'?1:key==='ArrowUp'?-1:0;if(!dx&&!dy)return false;
    if(selectedKey==='current'&&l.currentWeatherMovablePartDef(selectedPart)){
      const selected=partKeys.filter(partKey=>l.currentWeatherMovablePartDef(partKey)),keys=selected.includes(selectedPart)?selected:[selectedPart],legacy=l.currentWeatherLayoutDraft==='free';l.pushLayoutHistory();
      for(const partKey of keys){const fallback=l.CURRENT_WEATHER_PART_FALLBACKS?.[partKey]||{x:0,y:0,w:20,h:10,z:2},row=legacy?{...(l.currentWeatherPartLayoutDraft?.[partKey]||fallback)}:{...(l.ensureBuiltInPartFreeLayout('current',partKey,l.currentWeatherPartElement(partKey))||l.normalizePartStyleValue?.(l.layoutPartStyleDraft?.current?.[partKey]||{})||fallback)};row.x=Math.min(200,Math.max(-100,row.x+dx));row.y=Math.min(200,Math.max(-100,row.y+dy));if(legacy)l.currentWeatherPartLayoutDraft={...(l.currentWeatherPartLayoutDraft||{}),[partKey]:row};else l.writeBuiltInPartStyle('current',partKey,{x:row.x,y:row.y});}
      l.applyLayoutInspectorPreview();l.renderCurrentWeatherPartBoxes();l.updateLayoutSelectedInfo();return true;
    }
    const primary=l.builtInPartDef(selectedKey,selectedPart);if(primary&&primary.movable!==false){const selected=partKeys.filter(partKey=>l.builtInPartDef(selectedKey,partKey)?.movable!==false),keys=selected.includes(selectedPart)?selected:[selectedPart];l.pushLayoutHistory();for(const partKey of keys){const target=l.builtInPartTargets(selectedKey,partKey)?.[0],row=l.ensureBuiltInPartFreeLayout(selectedKey,partKey,target)||l.normalizePartStyleValue?.(l.layoutPartStyleDraft?.[selectedKey]?.[partKey]||{})||{x:0,y:0};l.writeBuiltInPartStyle(selectedKey,partKey,{x:Math.min(200,Math.max(-100,row.x+dx)),y:Math.min(200,Math.max(-100,row.y+dy))});}l.applyLayoutInspectorPreview();l.renderBuiltInPartBoxes();l.updateLayoutSelectedInfo();return true;}
  }
  const selectedRect=l.layoutEditorRectForKey(selectedKey),def=l.layoutEditorDefForKey(selectedKey);if(!l.layoutEditorActive||!selectedKey||!selectedRect||!def||def.locked)return false;
  l.pushLayoutHistory();const vp=l.layoutViewportSize(),grid=Math.max(4,Number(document.getElementById('layout-toolbar-grid')?.value)||20),r=l.pxRectFromNormalized(selectedRect),selected=l.layoutSelectionMovableKeys?.()||[selectedKey];
  if(!resize&&selected.length>1){const bounds=l.layoutSelectionBounds?.(selected);if(!bounds)return false;let dx=key==='ArrowRight'?grid:key==='ArrowLeft'?-grid:0,dy=key==='ArrowDown'?grid:key==='ArrowUp'?-grid:0;dx=Math.max(-bounds.left,Math.min(vp.width-bounds.right,dx));dy=Math.max(-bounds.top,Math.min(vp.height-bounds.bottom,dy));for(const item of selected){const raw=l.layoutEditorRectForKey(item);if(!raw)continue;const px=l.pxRectFromNormalized(raw);l.setLayoutEditorRectForKey(item,l.normalizedRectFromPx({left:px.left+dx,top:px.top+dy,width:px.width,height:px.height}));}l.renderLayoutEditorBoxes();return true;}
  const currentWeatherScreenRects=resize&&selectedKey==='current'&&l.currentWeatherLayoutDraft==='free'?l.captureCurrentWeatherPartScreenRects?.():null,integrationFrameState=resize&&customKeyId(selectedKey)?l.captureIntegrationFreePartScreenRects?.(selectedKey):null;
  if(resize){if(!customKeyId(selectedKey)&&l.LAYOUT_BLOCK_DEFS[selectedKey]){l.layoutElementStyleDraft[selectedKey]={...(l.layoutElementStyleDraft[selectedKey]||{}),fitContent:false};l.resetBuiltInLayoutFitForKey?.(selectedKey);}if(key==='ArrowRight')r.width+=grid;if(key==='ArrowLeft')r.width-=grid;if(key==='ArrowDown')r.height+=grid;if(key==='ArrowUp')r.height-=grid;r.width=Math.max(def.minW,Math.min(vp.width-r.left,r.width));r.height=Math.max(def.minH,Math.min(vp.height-r.top,r.height));}
  else{if(key==='ArrowRight')r.left+=grid;if(key==='ArrowLeft')r.left-=grid;if(key==='ArrowDown')r.top+=grid;if(key==='ArrowUp')r.top-=grid;r.left=Math.max(0,Math.min(vp.width-r.width,r.left));r.top=Math.max(0,Math.min(vp.height-r.height,r.top));}
  l.setLayoutEditorRectForKey(selectedKey,l.normalizedRectFromPx(r));if(currentWeatherScreenRects)l.preserveCurrentWeatherPartsAcrossFrameResize?.(currentWeatherScreenRects);if(integrationFrameState)l.preserveIntegrationFreePartScreenRects?.(integrationFrameState);l.renderLayoutEditorBoxes();return true;
}
window.addEventListener('resize',()=>{
  fitRemoteLayoutPreview();
  if(layoutEditorActive){refreshLayoutSessionViewport();for(const [key,r] of Object.entries(layoutApi().layoutEditorDraft))applyOneLayoutRect(key,r);for(const b of layoutCustomBlocksDraft)applyCustomBlockRect(document.querySelector(`.custom-block[data-block-id="${CSS.escape(b.id)}"]`),b);renderLayoutEditorBoxes();requestAnimationFrame(keepLayoutInspectorOnScreen);}
  else {if(cfg.layoutMode==='custom')applyCustomLayout(cfg);layoutApi().scheduleBuiltInPartFlowOffsets?.();for(const b of cfg.customBlocks||[])applyCustomBlockRect(document.querySelector(`.custom-block[data-block-id="${CSS.escape(b.id)}"]`),b);}
});
function hexRgb(hex){
  const s=normalizeHexColor(hex,'#ffffff').slice(1);
  return {r:parseInt(s.slice(0,2),16),g:parseInt(s.slice(2,4),16),b:parseInt(s.slice(4,6),16)};
}
// Preserve the compatibility bridge for legacy bare-identifier callers.
LibreDisplayRuntime.exposeModule("layout", {requestSavedLayoutDisplayApply,cancelLayoutEditor,resetLayoutEditorDraft,recoverSelectedLayoutItem,resetSelectedLayoutBlock,resetSavedBlockLayout,nudgeSelectedLayoutBlock,hexRgb}, {}, {globalFunctions:['cancelLayoutEditor','resetLayoutEditorDraft','recoverSelectedLayoutItem','resetSelectedLayoutBlock','resetSavedBlockLayout','nudgeSelectedLayoutBlock','hexRgb']});
}
// End source section: /js/layout/persistence.js
