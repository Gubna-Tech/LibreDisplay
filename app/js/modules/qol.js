{
const bootstrapApi=LibreDisplayRuntime.getModule('bootstrap');
const configApi=LibreDisplayRuntime.getModule('config');
const sharedApi=LibreDisplayRuntime.getModule('shared');
const {serverPath}=bootstrapApi;
const {resilientFetch}=sharedApi;
const DOG_BEHAVIORS=Object.freeze([
  ['rest','Rest'],['sit','Sit'],['sleep','Sleep'],['sniff','Sniff'],['watch','Watch surroundings'],['wander','Wander'],['inspect','Inspect dashboard'],['survey','Survey room'],['stretch','Stretch'],['scratch','Scratch'],['dig','Dig / groom'],['roll','Roll over'],['fetch','Fetch / play with toys'],['bird','Watch / chase birds'],['friend','Play with companion']
]);
const DOG_BEHAVIOR_DEFAULTS=Object.freeze(Object.fromEntries(DOG_BEHAVIORS.map(([key])=>[key,100])));
const DOG_BEHAVIOR_CONTROL_IDS=Object.freeze(['s-weather-dog-behavior-rest', 's-weather-dog-behavior-sit', 's-weather-dog-behavior-sleep', 's-weather-dog-behavior-sniff', 's-weather-dog-behavior-watch', 's-weather-dog-behavior-wander', 's-weather-dog-behavior-inspect', 's-weather-dog-behavior-survey', 's-weather-dog-behavior-stretch', 's-weather-dog-behavior-scratch', 's-weather-dog-behavior-dig', 's-weather-dog-behavior-roll', 's-weather-dog-behavior-fetch', 's-weather-dog-behavior-bird','s-weather-dog-behavior-friend']);
const DOG_BEHAVIOR_PRESETS=Object.freeze({
  calm:{rest:155,sit:145,sleep:160,sniff:105,watch:120,wander:65,inspect:65,survey:75,stretch:100,scratch:85,dig:25,roll:30,fetch:20,bird:35,friend:45},
  natural:{...DOG_BEHAVIOR_DEFAULTS},
  playful:{rest:70,sit:75,sleep:55,sniff:120,watch:95,wander:145,inspect:130,survey:105,stretch:110,scratch:90,dig:150,roll:160,fetch:185,bird:145,friend:170},
  active:{rest:50,sit:55,sleep:35,sniff:135,watch:100,wander:180,inspect:165,survey:125,stretch:120,scratch:95,dig:175,roll:175,fetch:200,bird:180,friend:185}
});
const SECTION_GROUPS=Object.freeze({
  calendars:{label:'Calendars',match:(key)=>key==='calendars'||key==='calendarOrder'||key.startsWith('calendar')||['showEventTimes','showNoEvents','uiCalendarPct'].includes(key)},
  weather:{label:'Weather',match:(key)=>['city','locName','lat','lon','useFahrenheit','locationAdmin1','locationCountry','locationCountryCode','locationTimezone','locationGeocodeId','weatherRefreshMin','showWind','showHumidity','showSunset','weatherDetailsOrder','weatherDetailsEnabled'].includes(key)},
  weatherfx:{label:'Weather effects',match:(key)=>key.startsWith('weatherEffect')||key.startsWith('weatherRain')||key.startsWith('weatherSnow')||key.startsWith('weatherFog')||key.startsWith('weatherCloud')||key.startsWith('weatherSun')||key.startsWith('weatherLightning')||key.startsWith('weatherHazard')},
  nature:{label:'Nature & wildlife',match:(key)=>key.startsWith('weatherSeason')||key.startsWith('weatherBird')||key.startsWith('weatherColdFrost')},
  companions:{label:'Companion',match:(key)=>key.startsWith('weatherDog')},
  holidays:{label:'Holidays',match:(key)=>key.startsWith('holidayOverlay')},
  backgrounds:{label:'Backgrounds',match:(key)=>key.startsWith('background')||key.startsWith('bg')||key.startsWith('photo')||key.startsWith('stock')||key.startsWith('media')},
  personalization:{label:'Personalization',match:(key)=>['uiTheme','fontFamily','primaryTextColor','secondaryOpacity','textShadowPct','locale','motionPreference','highContrast','focusOutline','settingsUiSize','settingsCogPosition','settingsCogOpacity','settingsCogSize','settingsCogLabel'].includes(key)},
  layout:{label:'Layout',match:(key)=>key.startsWith('layout')||key.startsWith('ui')||['calendarBandHeight','bottomPanelHeight','leftPanelWidth','sidePaddingPx','forecastGapPx','forecastRowGapPx','forecastColumns','hourlyForecastHours','dailyForecastDays','calendarDays','calendarColumns','calendarCellHeight','calendarScrollMode','calendarScrollSpeed','calendarMaxEvents','currentWeatherLayout','currentWeatherGapPx','currentWeatherMoonWidthPx','currentWeatherPartLayout','customBlocks'].includes(key)},
  displaycare:{label:'Display care',match:(key)=>key.startsWith('burnIn')}
});
const PRESET_DEFS=Object.freeze({
  'settings-naturescape-birds':{label:'Bird activity',presets:{subtle:'Subtle',natural:'Natural',lively:'Lively'},values:{
    subtle:{'s-weather-bird-intensity':25,'s-weather-bird-flock':30,'s-weather-bird-speed':90,'s-weather-bird-rare':12},
    natural:{'s-weather-bird-intensity':55,'s-weather-bird-flock':60,'s-weather-bird-speed':100,'s-weather-bird-rare':30},
    lively:{'s-weather-bird-intensity':95,'s-weather-bird-flock':105,'s-weather-bird-speed':120,'s-weather-bird-rare':45}
  }},
  'settings-weather-motion':{label:'Weather effects',presets:{minimal:'Minimal',realistic:'Realistic',dramatic:'Dramatic'},values:{
    minimal:{'s-weather-effect-intensity':25,'s-weather-effect-opacity':18,'s-weather-effect-atmosphere':25,'s-weather-effect-particle-scale':90},
    realistic:{'s-weather-effect-intensity':50,'s-weather-effect-opacity':34,'s-weather-effect-atmosphere':55,'s-weather-effect-particle-scale':100},
    dramatic:{'s-weather-effect-intensity':85,'s-weather-effect-opacity':62,'s-weather-effect-atmosphere':85,'s-weather-effect-particle-scale':125}
  }},
  'settings-background-style':{label:'Background presentation',presets:{clean:'Clean',photo:'Photo first',cinematic:'Cinematic'},values:{
    clean:{'s-bg-top':62,'s-bg-bottom':66,'s-bg-blur':0,'s-bg-transition':1},
    photo:{'s-bg-top':42,'s-bg-bottom':46,'s-bg-blur':0,'s-bg-transition':1.5},
    cinematic:{'s-bg-top':28,'s-bg-bottom':34,'s-bg-blur':1,'s-bg-transition':2.5}
  }},
  'settings-calendar-presentation':{label:'Calendar density',presets:{compact:'Compact',balanced:'Balanced',roomy:'Roomy'},values:{
    compact:{'s-calendar-event-gap':3,'s-calendar-event-padding':2,'s-calendar-event-title-size':92,'s-calendar-event-time-size':88,'s-calendar-event-line-height':108,'s-calendar-event-radius':4},
    balanced:{'s-calendar-event-gap':7,'s-calendar-event-padding':4,'s-calendar-event-title-size':100,'s-calendar-event-time-size':100,'s-calendar-event-line-height':120,'s-calendar-event-radius':6},
    roomy:{'s-calendar-event-gap':11,'s-calendar-event-padding':7,'s-calendar-event-title-size':108,'s-calendar-event-time-size':104,'s-calendar-event-line-height':132,'s-calendar-event-radius':10}
  }}
});
let defaultControlValues=new Map();
let favoriteDraft=[];
let inheritanceDraft={parentEndpoint:'main',sections:[]};
let eventRulesDraft=[];
let modifiedOnly=false;
let settingsEnhanced=false;
const clone=value=>JSON.parse(JSON.stringify(value));
const qolClamp=(value,min,max,fallback)=>{const n=Number(value);return Math.min(max,Math.max(min,Number.isFinite(n)?n:fallback));};
const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const safeHex=(value,fallback='')=>/^#[0-9a-f]{6}$/i.test(String(value||''))?String(value).toLowerCase():fallback;
function normalizeDogBehaviorWeights(raw){const src=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};return Object.fromEntries(DOG_BEHAVIORS.map(([key])=>[key,Math.round(qolClamp(src[key],0,200,100))]));}
function dogBehaviorWeight(source,key){return normalizeDogBehaviorWeights(source?.weatherDogBehaviorWeights)[key]??100;}
function normalizeFavorites(raw){const seen=new Set(),out=[];for(const id of Array.isArray(raw)?raw:[]){const key=String(id||'');if(!/^s-[a-zA-Z0-9_-]{1,96}$/.test(key)||seen.has(key))continue;seen.add(key);out.push(key);if(out.length>=80)break;}return out;}
function normalizeInheritance(raw){const src=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{},parent=/^[a-zA-Z0-9_-]{1,64}$/.test(String(src.parentEndpoint||''))?String(src.parentEndpoint):'main',sections=[...new Set((Array.isArray(src.sections)?src.sections:[]).filter(x=>SECTION_GROUPS[x]))];return {parentEndpoint:parent,sections};}
function normalizeEventRules(raw){const out=[];for(const item of Array.isArray(raw)?raw:[]){if(!item||typeof item!=='object')continue;const field=['title','calendar','location','allDay'].includes(item.field)?item.field:'title',operator=['contains','equals','startsWith','endsWith'].includes(item.operator)?item.operator:'contains',emphasis=['normal','strong','muted'].includes(item.emphasis)?item.emphasis:'normal';out.push({id:/^[a-zA-Z0-9_-]{1,64}$/.test(String(item.id||''))?String(item.id):'rule-'+Math.random().toString(36).slice(2,9),enabled:item.enabled!==false,field,operator,value:String(item.value??'').slice(0,120),hide:!!item.hide,titlePrefix:String(item.titlePrefix||'').slice(0,12),color:safeHex(item.color,''),background:safeHex(item.background,''),emphasis});if(out.length>=40)break;}return out;}
function sectionKeys(section,source={}){const def=SECTION_GROUPS[section];if(!def)return [];return Object.keys(source||{}).filter(key=>!['_savedAt','_schemaVersion','onboardingComplete','settingsFavorites','settingsInheritance'].includes(key)&&def.match(key));}
function copySectionConfig(target,source,section){const out=clone(target||{});for(const key of sectionKeys(section,source)){out[key]=clone(source[key]);}return out;}
async function applyInheritedConfig(){
  const active=String(bootstrapApi.ACTIVE_ENDPOINT||'main'),inheritance=normalizeInheritance(configApi.cfg?.settingsInheritance);if(active==='main'||!inheritance.sections.length||inheritance.parentEndpoint===active)return {applied:false};
  try{const res=await resilientFetch(serverPath('/api/config?endpoint='+encodeURIComponent(inheritance.parentEndpoint)),{cache:'no-store'});if(!res.ok)return {applied:false,error:'parent unavailable'};const data=await res.json();const parent=data?.config||data;if(!parent||typeof parent!=='object')return {applied:false,error:'parent configuration unavailable'};let merged=clone(configApi.cfg);for(const section of inheritance.sections)merged=copySectionConfig(merged,parent,section);merged.settingsInheritance=inheritance;configApi.cfg=merged;configApi.ensureCfgDefaults();return {applied:true,sections:inheritance.sections};}catch(error){return {applied:false,error:String(error?.message||error)};}
}
function controlValue(el){if(!el)return '';if(el.type==='checkbox'||el.type==='radio')return !!el.checked;if(el.tagName==='SELECT'&&el.multiple)return [...el.selectedOptions].map(x=>x.value);return String(el.value??'');}
function setControlValue(el,value,{dispatch=true}={}){if(!el)return;if(el.type==='checkbox'||el.type==='radio')el.checked=!!value;else if(el.tagName==='SELECT'&&el.multiple){const values=new Set(Array.isArray(value)?value:[]);for(const option of el.options)option.selected=values.has(option.value);}else el.value=String(value??'');if(dispatch){el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}}
function serializedControlValue(el){return JSON.stringify(controlValue(el));}
function settingsControlLabel(el){const id=el?.id;if(!id)return '';const wrapper=el.closest('.s-row,.checkline'),label=document.querySelector(`label[for="${CSS.escape(id)}"]`)||(wrapper?.matches?.('label')?wrapper:null)||wrapper?.querySelector('label');if(label){const copy=label.cloneNode(true);for(const node of copy.querySelectorAll('.range-value,.help-tip,button'))node.remove();const primary=copy.querySelector('b');if(primary){const text=primary.textContent?.trim()?.replace(/\s+/g,' ');if(text)return text;}for(const node of copy.querySelectorAll('small,.settings-note,.howto'))node.remove();const text=copy.textContent?.trim()?.replace(/\s+/g,' ');if(text)return text;}return id;}
function stableSettingsControls(){return [...document.querySelectorAll('.s-section[data-settings-tab] input[id^="s-"]:not([type="hidden"]),.s-section[data-settings-tab] select[id^="s-"],.s-section[data-settings-tab] textarea[id^="s-"]')].filter(el=>!el.dataset.qolGenerated&&el.id!=='s-settings-search'&&!el.disabled);}
function prepareMountedSettings(){
  defaultControlValues=new Map();settingsEnhanced=false;
  for(const el of stableSettingsControls())defaultControlValues.set(el.id,serializedControlValue(el));
}
function addFavoriteToggle(el){if(!el?.id||document.querySelector(`[data-favorite-control="${CSS.escape(el.id)}"]`))return;const wrap=el.closest('.s-row,.checkline');if(!wrap)return;wrap.classList.add('settings-favoriteable');const star=document.createElement('span');star.className='settings-favorite-toggle';star.tabIndex=0;star.setAttribute('role','button');star.dataset.favoriteControl=el.id;star.setAttribute('aria-label','Add this setting to Favorites');star.title='Add/remove from Favorites';star.textContent='☆';const toggle=event=>{event.preventDefault();event.stopPropagation();toggleFavorite(el.id);};star.addEventListener('click',toggle);star.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){toggle(event);}});wrap.appendChild(star);}
function refreshFavoriteStars(){const set=new Set(favoriteDraft);for(const star of document.querySelectorAll('[data-favorite-control]')){const on=set.has(star.dataset.favoriteControl);star.textContent=on?'★':'☆';star.classList.toggle('active',on);star.setAttribute('aria-pressed',on?'true':'false');star.setAttribute('aria-label',on?'Remove this setting from Favorites':'Add this setting to Favorites');}const count=document.getElementById('settings-favorites-count');if(count)count.textContent=favoriteDraft.length?String(favoriteDraft.length):'';}
function toggleFavorite(id){favoriteDraft=normalizeFavorites(favoriteDraft.includes(id)?favoriteDraft.filter(x=>x!==id):[...favoriteDraft,id]);refreshFavoriteStars();renderFavorites();LibreDisplayRuntime.getModule('system').markSettingsDirty?.();}
function moveFavorite(id,delta){const from=favoriteDraft.indexOf(id);if(from<0)return;const to=Math.max(0,Math.min(favoriteDraft.length-1,from+delta));if(to===from)return;const next=[...favoriteDraft];next.splice(from,1);next.splice(to,0,id);favoriteDraft=next;renderFavorites();refreshFavoriteStars();LibreDisplayRuntime.getModule('system').markSettingsDirty?.();}
function proxyForControl(source){const box=document.createElement('div');box.className='settings-favorite-card';const top=document.createElement('div');top.className='settings-favorite-card-head';const copy=document.createElement('div');const title=document.createElement('b');title.textContent=settingsControlLabel(source);const section=source.closest('.s-section');const meta=document.createElement('small');meta.textContent=(section?.querySelector(':scope > h3')?.childNodes[0]?.textContent?.trim()||'Setting')+' · '+(LibreDisplayRuntime.getModule('settings').SETTINGS_TAB_TITLES?.[section?.dataset.settingsTab]||section?.dataset.settingsTab||'');copy.append(title,meta);const actions=document.createElement('div');actions.className='settings-favorite-card-actions';const up=document.createElement('button');up.type='button';up.className='btn-util';up.textContent='↑';up.title='Move favorite up';up.setAttribute('aria-label','Move '+settingsControlLabel(source)+' up');up.addEventListener('click',()=>moveFavorite(source.id,-1));const down=document.createElement('button');down.type='button';down.className='btn-util';down.textContent='↓';down.title='Move favorite down';down.setAttribute('aria-label','Move '+settingsControlLabel(source)+' down');down.addEventListener('click',()=>moveFavorite(source.id,1));const open=document.createElement('button');open.type='button';open.className='btn-util';open.textContent='Open';open.addEventListener('click',()=>LibreDisplayRuntime.getModule('settings').openSettingsSearchResult?.(section?.id,source.id));const remove=document.createElement('button');remove.type='button';remove.className='btn-util';remove.textContent='Remove';remove.addEventListener('click',()=>toggleFavorite(source.id));actions.append(up,down,open,remove);top.append(copy,actions);box.append(top);
  let proxy;
  if(source.type==='checkbox'){const label=document.createElement('label');label.className='checkline';proxy=document.createElement('input');proxy.type='checkbox';proxy.checked=source.checked;label.append(proxy,document.createTextNode(' Enabled'));box.append(label);}else if(source.tagName==='SELECT'){proxy=source.cloneNode(true);proxy.removeAttribute('id');proxy.dataset.qolGenerated='1';proxy.value=source.value;const row=document.createElement('div');row.className='s-row';row.append(proxy);box.append(row);}else if(source.type==='range'){const row=document.createElement('div');row.className='settings-favorite-range';proxy=document.createElement('input');for(const attr of ['type','min','max','step'])if(source.hasAttribute(attr))proxy.setAttribute(attr,source.getAttribute(attr));proxy.value=source.value;const number=document.createElement('input');number.type='number';number.className='settings-range-number';for(const attr of ['min','max','step'])if(source.hasAttribute(attr))number.setAttribute(attr,source.getAttribute(attr));number.value=source.value;proxy.addEventListener('input',()=>{number.value=proxy.value;setControlValue(source,proxy.value);});number.addEventListener('change',()=>{proxy.value=number.value;setControlValue(source,number.value);});row.append(proxy,number);box.append(row);}else{proxy=source.cloneNode(true);proxy.removeAttribute('id');proxy.dataset.qolGenerated='1';proxy.value=source.value;const row=document.createElement('div');row.className='s-row';row.append(proxy);box.append(row);}
  if(proxy&&source.type!=='range'){const eventName=(proxy.type==='checkbox'||proxy.tagName==='SELECT')?'change':'input';proxy.addEventListener(eventName,()=>setControlValue(source,controlValue(proxy)));source.addEventListener(eventName,()=>{if(proxy.type==='checkbox')proxy.checked=source.checked;else proxy.value=source.value;},{once:false});}
  return box;
}
function searchControlProxy(source){
  if(!source)return null;const wrap=document.createElement('div');wrap.className='settings-search-direct-control';wrap.dataset.qolGenerated='1';wrap.dataset.sourceControl=source.id||'';let proxy=null;
  if(source.type==='checkbox'||source.type==='radio'){const label=document.createElement('label');label.className='checkline';proxy=document.createElement('input');proxy.type=source.type;proxy.checked=source.checked;label.append(proxy,document.createTextNode(source.type==='checkbox'?' '+(source.checked?'On':'Off'):' Select'));wrap.append(label);proxy.addEventListener('change',()=>{setControlValue(source,proxy.checked);label.lastChild.textContent=' '+(proxy.checked?'On':'Off');});}
  else if(source.tagName==='SELECT'){proxy=source.cloneNode(true);proxy.removeAttribute('id');proxy.dataset.qolGenerated='1';proxy.value=source.value;proxy.addEventListener('change',()=>setControlValue(source,proxy.value));wrap.append(proxy);}
  else if(source.type==='range'){const range=document.createElement('input');for(const attr of ['type','min','max','step'])if(source.hasAttribute(attr))range.setAttribute(attr,source.getAttribute(attr));range.value=source.value;range.dataset.qolGenerated='1';const num=document.createElement('input');num.type='number';num.className='settings-range-number';for(const attr of ['min','max','step'])if(source.hasAttribute(attr))num.setAttribute(attr,source.getAttribute(attr));num.value=source.value;num.dataset.qolGenerated='1';const sync=value=>{const min=Number(source.min),max=Number(source.max),v=qolClamp(value,Number.isFinite(min)?min:-Infinity,Number.isFinite(max)?max:Infinity,Number(source.value)||0);range.value=String(v);num.value=String(v);setControlValue(source,v);};range.addEventListener('input',()=>sync(range.value));num.addEventListener('input',()=>sync(num.value));wrap.classList.add('settings-search-direct-range');wrap.append(range,num);}
  else if(!['file','button','submit','reset'].includes(source.type)){proxy=source.cloneNode(true);proxy.removeAttribute('id');proxy.dataset.qolGenerated='1';proxy.value=source.value;proxy.addEventListener('input',()=>setControlValue(source,proxy.value));proxy.addEventListener('change',()=>setControlValue(source,proxy.value));wrap.append(proxy);}
  return wrap.childElementCount?wrap:null;
}
function renderFavorites(){const host=document.getElementById('settings-favorites-list');if(!host)return;host.replaceChildren();const valid=favoriteDraft.map(id=>document.getElementById(id)).filter(Boolean);if(!valid.length){const empty=document.createElement('div');empty.className='settings-favorites-empty';empty.innerHTML='<b>No favorites yet.</b><span>Use the ☆ beside any setting to keep your most-used controls here.</span>';host.append(empty);return;}for(const source of valid)host.append(proxyForControl(source));}
function augmentRange(el){if(!el||el.type!=='range'||el.dataset.precisionEnhanced==='1')return;el.dataset.precisionEnhanced='1';const row=el.closest('.s-row');if(!row)return;const tools=document.createElement('div');tools.className='settings-range-precision';tools.dataset.qolGenerated='1';const num=document.createElement('input');num.type='number';num.className='settings-range-number';num.dataset.qolGenerated='1';for(const attr of ['min','max','step'])if(el.hasAttribute(attr))num.setAttribute(attr,el.getAttribute(attr));num.value=el.value;num.setAttribute('aria-label',(settingsControlLabel(el)||'Setting')+' exact value');
  el.addEventListener('input',()=>{num.value=el.value;refreshModifiedState(el);});num.addEventListener('input',()=>{const min=Number(el.min),max=Number(el.max),v=qolClamp(num.value,Number.isFinite(min)?min:-Infinity,Number.isFinite(max)?max:Infinity,Number(el.value)||0);el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));});num.addEventListener('change',()=>el.dispatchEvent(new Event('change',{bubbles:true})));tools.append(num);row.append(tools);
}
function refreshModifiedState(el){if(!el?.id||!defaultControlValues.has(el.id))return;const changed=serializedControlValue(el)!==defaultControlValues.get(el.id),row=el.closest('.s-row,.checkline');row?.classList.toggle('settings-control-modified',changed);refreshModifiedCounts();if(modifiedOnly)applyModifiedFilter();}
function refreshModifiedCounts(){for(const section of document.querySelectorAll('.s-section[data-settings-tab]')){const rows=[...section.querySelectorAll('.settings-control-modified')];let badge=section.querySelector(':scope > h3 .settings-modified-count');if(rows.length&&!badge){badge=document.createElement('span');badge.className='settings-modified-count';section.querySelector(':scope > h3')?.append(badge);}if(badge){badge.textContent=rows.length?`${rows.length} customized`:'';badge.style.display=rows.length?'inline-flex':'none';}}}
function applyModifiedFilter(){for(const section of document.querySelectorAll('.s-section[data-settings-tab]')){if(!modifiedOnly){section.classList.remove('settings-modified-section-hidden');for(const row of section.querySelectorAll('.s-row,.checkline'))row.classList.remove('settings-modified-row-hidden');continue;}let any=false;for(const row of section.querySelectorAll('.s-row,.checkline')){const show=row.classList.contains('settings-control-modified');row.classList.toggle('settings-modified-row-hidden',!show);if(show)any=true;}section.classList.toggle('settings-modified-section-hidden',!any&&section.dataset.settingsTab!=='favorites');}}
function installModifiedToggle(){const tools=document.querySelector('.settings-page-tools');if(!tools||document.getElementById('settings-modified-toggle'))return;const btn=document.createElement('button');btn.id='settings-modified-toggle';btn.type='button';btn.className='btn-util settings-modified-toggle';btn.textContent='Modified only';btn.addEventListener('click',()=>{modifiedOnly=!modifiedOnly;btn.classList.toggle('active',modifiedOnly);btn.setAttribute('aria-pressed',modifiedOnly?'true':'false');applyModifiedFilter();});tools.prepend(btn);}
function addSearchAliases(){const aliasRules=[['dog','dog puppy pet canine companion',true],['calendar','calendar calander schedule events appointments agenda',true],['background','background wallpaper photo picture slideshow',true],['display','display screen television tv monitor',true],['weather','weather forecast conditions',false],['oled','oled burn burn-in dim screen care',true],['favorite','favorite favourites star starred quick access',true]];for(const el of stableSettingsControls()){const id=String(el.id||'').toLowerCase(),label=String(settingsControlLabel(el)||'').toLowerCase(),aliases=[];for(const [key,value,useId] of aliasRules)if(label.includes(key)||(useId&&id.includes(key)))aliases.push(value);if(aliases.length)el.dataset.searchAliases=aliases.join(' ');else delete el.dataset.searchAliases;}}
function currentValueLabel(el){if(!el)return '';if(el.type==='checkbox')return el.checked?'On':'Off';if(el.tagName==='SELECT')return el.selectedOptions?.[0]?.textContent?.trim()||el.value;if(el.type==='range')return `${el.value}${/opacity|intensity|size|speed|scale|pct|percent|activity|frequency/i.test(el.id)?'%':''}`;return String(el.value||'').trim();}
function setPresetValues(values){for(const [id,value] of Object.entries(values||{})){const el=document.getElementById(id);if(el)setControlValue(el,value);}LibreDisplayRuntime.getModule('system').markSettingsDirty?.();globalThis.previewAppearance?.();}
function installSectionPresets(){for(const [sectionId,def] of Object.entries(PRESET_DEFS)){const section=document.getElementById(sectionId);if(!section||section.querySelector('.settings-section-preset'))continue;const row=document.createElement('div');row.className='settings-section-preset';const label=document.createElement('label');label.textContent=def.label+' preset';const select=document.createElement('select');select.dataset.qolGenerated='1';select.innerHTML='<option value="custom">Custom</option>'+Object.entries(def.presets).map(([key,name])=>`<option value="${esc(key)}">${esc(name)}</option>`).join('');select.value=sectionId==='settings-naturescape-dog-behaviors'?(document.getElementById('s-weather-dog-behavior-preset')?.value||'natural'):'custom';select.addEventListener('change',()=>{if(select.value==='custom')return;if(def.apply)def.apply(select.value);else setPresetValues(def.values?.[select.value]);});row.append(label,select);const howto=section.querySelector(':scope > .howto');howto?.after(row);for(const el of section.querySelectorAll('input,select')){if(el===select||el.id==='s-weather-dog-behavior-preset')continue;el.addEventListener('input',()=>{select.value='custom';if(sectionId==='settings-naturescape-dog-behaviors')syncDogBehaviorPresetCustom();});}}
}
function applyDogBehaviorPreset(key,slot=0){const select=document.getElementById(slot?'s-pet2-personality':'s-weather-dog-behavior-preset'),prefix=slot?'s-pet2-behavior-':'s-weather-dog-behavior-';if(key!=='custom'&&DOG_BEHAVIOR_PRESETS[key])for(const [behavior] of DOG_BEHAVIORS){const el=document.getElementById(prefix+behavior);if(!el)continue;el.value=String(DOG_BEHAVIOR_PRESETS[key][behavior]??100);const precision=el.closest('.s-row')?.querySelector('.settings-range-number');if(precision)precision.value=el.value;const label=document.getElementById(el.id+'-value');if(label)label.textContent=el.value+'%';refreshModifiedState(el);}if(select){select.value=key;refreshModifiedState(select);}LibreDisplayRuntime.getModule('system').markSettingsDirty?.();globalThis.previewAppearance?.();}
function syncDogBehaviorPresetCustom(){const select=document.getElementById('s-weather-dog-behavior-preset');if(select)select.value='custom';}
function renderEventRules(){const host=document.getElementById('calendar-event-rules-list');if(!host)return;host.replaceChildren();if(!eventRulesDraft.length){host.innerHTML='<div class="settings-note">No rules yet. Add one to hide, emphasize, recolor, or label matching events.</div>';return;}for(const rule of eventRulesDraft){const card=document.createElement('div');card.className='calendar-event-rule';card.dataset.ruleId=rule.id;card.innerHTML=`<label class="checkline"><input data-rule="enabled" type="checkbox" ${rule.enabled!==false?'checked':''}> Rule enabled</label><div class="calendar-rule-grid"><select data-rule="field"><option value="title">Event title</option><option value="calendar">Calendar name</option><option value="location">Location</option><option value="allDay">All-day event</option></select><select data-rule="operator"><option value="contains">contains</option><option value="equals">equals</option><option value="startsWith">starts with</option><option value="endsWith">ends with</option></select><input data-rule="value" type="text" maxlength="120" placeholder="Match text" value="${esc(rule.value)}"></div><div class="calendar-rule-actions"><label><input data-rule="hide" type="checkbox" ${rule.hide?'checked':''}> Hide matching events</label><input data-rule="titlePrefix" type="text" maxlength="12" placeholder="Prefix, e.g. 🎂" value="${esc(rule.titlePrefix)}"><label>Text <input data-rule="color" type="color" value="${esc(rule.color||'#ffffff')}"></label><label>Card <input data-rule="background" type="color" value="${esc(rule.background||'#223344')}"></label><select data-rule="emphasis"><option value="normal">Normal</option><option value="strong">Emphasize</option><option value="muted">Mute</option></select><button type="button" class="btn-util" data-rule-remove>Remove</button></div>`;for(const field of ['field','operator','emphasis'])card.querySelector(`[data-rule="${field}"]`).value=rule[field];host.append(card);}bindEventRuleInputs();}
function bindEventRuleInputs(){const host=document.getElementById('calendar-event-rules-list');if(!host||host.dataset.bound==='1')return;host.dataset.bound='1';const update=event=>{const card=event.target.closest('.calendar-event-rule');if(!card)return;const rule=eventRulesDraft.find(x=>x.id===card.dataset.ruleId);if(!rule)return;const name=event.target.dataset.rule;if(!name)return;if(['enabled','hide'].includes(name))rule[name]=!!event.target.checked;else if(['color','background'].includes(name))rule[name]=safeHex(event.target.value,'');else rule[name]=String(event.target.value||'').slice(0,name==='titlePrefix'?12:120);LibreDisplayRuntime.getModule('system').markSettingsDirty?.();};host.addEventListener('input',update);host.addEventListener('change',update);host.addEventListener('click',event=>{const btn=event.target.closest('[data-rule-remove]');if(!btn)return;const id=btn.closest('.calendar-event-rule')?.dataset.ruleId;eventRulesDraft=eventRulesDraft.filter(x=>x.id!==id);renderEventRules();LibreDisplayRuntime.getModule('system').markSettingsDirty?.();});}
function addEventRule(){eventRulesDraft=normalizeEventRules([...eventRulesDraft,{id:'rule-'+Date.now().toString(36),enabled:true,field:'title',operator:'contains',value:'',hide:false,titlePrefix:'',color:'',background:'',emphasis:'normal'}]);renderEventRules();LibreDisplayRuntime.getModule('system').markSettingsDirty?.();}
function applyCalendarEventRules(event,source=configApi.cfg){let out={...event,_qolStyle:{}};const feed=source?.calendars?.[event.calIdx]||{};for(const rule of normalizeEventRules(source?.calendarEventRules)){if(!rule.enabled)continue;let hay;if(rule.field==='calendar')hay=String(feed.label||'');else if(rule.field==='location')hay=String(event.location||'');else if(rule.field==='allDay')hay=event.allDay?'true':'false';else hay=String(event.title||'');const needle=String(rule.value||'');const a=hay.toLowerCase(),b=needle.toLowerCase();let match=false;if(rule.operator==='equals')match=a===b;else if(rule.operator==='startsWith')match=a.startsWith(b);else if(rule.operator==='endsWith')match=a.endsWith(b);else match=a.includes(b);if(!match)continue;if(rule.hide)return null;if(rule.titlePrefix)out.title=rule.titlePrefix+' '+out.title;if(rule.color)out._qolStyle.color=rule.color;if(rule.background)out._qolStyle.background=rule.background;if(rule.emphasis!=='normal')out._qolStyle.emphasis=rule.emphasis;}return out;}
function hydrateInheritanceUi(){const host=document.getElementById('settings-inheritance-options');if(!host)return;inheritanceDraft=normalizeInheritance(configApi.cfg.settingsInheritance);host.replaceChildren();if(String(bootstrapApi.ACTIVE_ENDPOINT||'main')==='main'){host.innerHTML='<div class="settings-note"><b>Main is the household defaults source.</b> Other displays can follow any of the sections below while keeping their own overrides elsewhere.</div>';return;}const intro=document.createElement('div');intro.className='settings-note';intro.textContent='Choose which sections this display should inherit from Main. Editing an inherited section automatically makes that section local again.';host.append(intro);for(const [key,def] of Object.entries(SECTION_GROUPS)){const label=document.createElement('label');label.className='checkline';const input=document.createElement('input');input.type='checkbox';input.dataset.inheritSection=key;input.checked=inheritanceDraft.sections.includes(key);input.addEventListener('change',()=>{inheritanceDraft.sections=input.checked?[...new Set([...inheritanceDraft.sections,key])]:inheritanceDraft.sections.filter(x=>x!==key);LibreDisplayRuntime.getModule('system').markSettingsDirty?.();refreshInheritanceBadges();});label.append(input,document.createTextNode(' Follow Main for '+def.label));host.append(label);}refreshInheritanceBadges();}
function refreshInheritanceBadges(){for(const section of document.querySelectorAll('.s-section[data-settings-tab]')){section.querySelector(':scope > h3 .settings-inherited-badge')?.remove();const group=tabToSectionGroup(section.dataset.settingsTab);if(!group||!inheritanceDraft.sections.includes(group))continue;const badge=document.createElement('span');badge.className='settings-inherited-badge';badge.textContent='Inherited from Main';section.querySelector(':scope > h3')?.append(badge);}}
function tabToSectionGroup(tab){return ({calendars:'calendars',holidays:'holidays',weather:'weather',weatherfx:'weatherfx',weatheralerts:'weatherfx',nature:'nature',wildlife:'nature',companions:'companions',backgrounds:'backgrounds',look:'personalization',layout:'layout',displaycare:'displaycare'})[tab]||'';}
function noteLocalOverride(event){const section=event.target?.closest?.('.s-section[data-settings-tab]');if(!section||event.target?.dataset?.inheritSection)return;const group=tabToSectionGroup(section.dataset.settingsTab);if(!group||!inheritanceDraft.sections.includes(group))return;inheritanceDraft.sections=inheritanceDraft.sections.filter(x=>x!==group);const box=document.querySelector(`[data-inherit-section="${CSS.escape(group)}"]`);if(box)box.checked=false;refreshInheritanceBadges();}
async function copySectionBetweenDisplays(){const source=document.getElementById('s-section-copy-source')?.value,target=document.getElementById('s-section-copy-target')?.value,section=document.getElementById('s-section-copy-group')?.value,status=document.getElementById('s-section-copy-status');if(!source||!target||!section||source===target){if(status)status.textContent='Choose two different displays and a section.';return false;}try{const [srcRes,dstRes]=await Promise.all([resilientFetch(serverPath('/api/config?endpoint='+encodeURIComponent(source)),{cache:'no-store'}),resilientFetch(serverPath('/api/config?endpoint='+encodeURIComponent(target)),{cache:'no-store'})]);if(!srcRes.ok||!dstRes.ok)throw new Error('Could not read one of the saved display configurations.');const srcData=await srcRes.json(),dstData=await dstRes.json(),src=srcData.config||srcData,dst=dstData.config||dstData;const next=copySectionConfig(dst,src,section);next._savedAt=Date.now();const save=await resilientFetch(serverPath('/api/config?endpoint='+encodeURIComponent(target)),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({config:next}),cache:'no-store'});if(!save.ok)throw new Error('Could not save the target display.');LibreDisplayRuntime.getModule('remote').sendDisplayCommand?.(target,'reload');if(status)status.textContent=`Copied ${SECTION_GROUPS[section]?.label||section} from ${source} to ${target}.`;return true;}catch(error){if(status)status.textContent='Copy failed: '+String(error?.message||error);return false;}}
function renderSectionCopyUi(){const source=document.getElementById('s-section-copy-source'),target=document.getElementById('s-section-copy-target'),group=document.getElementById('s-section-copy-group');if(!source||!target||!group)return;const endpoints=LibreDisplayRuntime.getModule('remote').displayEndpoints||[];const options=endpoints.map(row=>`<option value="${esc(row.id)}">${esc(row.name||row.id)}${row.id===bootstrapApi.ACTIVE_ENDPOINT?' · current':''}</option>`).join('');source.innerHTML=options;target.innerHTML=options;source.value=bootstrapApi.ACTIVE_ENDPOINT;if(endpoints.length>1)target.value=endpoints.find(x=>x.id!==bootstrapApi.ACTIVE_ENDPOINT)?.id||endpoints[0].id;group.innerHTML=Object.entries(SECTION_GROUPS).map(([key,def])=>`<option value="${esc(key)}">${esc(def.label)}</option>`).join('');}
function enhanceSettings(){
  if(!document.getElementById('settings-content'))return;
  favoriteDraft=normalizeFavorites(configApi.cfg.settingsFavorites);inheritanceDraft=normalizeInheritance(configApi.cfg.settingsInheritance);eventRulesDraft=normalizeEventRules(configApi.cfg.calendarEventRules);
  for(const el of stableSettingsControls()){addFavoriteToggle(el);if(el.type==='range')augmentRange(el);el.addEventListener('input',()=>refreshModifiedState(el));el.addEventListener('change',()=>refreshModifiedState(el));}
  installModifiedToggle();addSearchAliases();installSectionPresets();renderFavorites();refreshFavoriteStars();renderEventRules();hydrateInheritanceUi();renderSectionCopyUi();
  document.getElementById('s-calendar-event-rule-add')?.addEventListener('click',addEventRule);
  document.getElementById('s-section-copy-run')?.addEventListener('click',copySectionBetweenDisplays);
  document.getElementById('settings-mount')?.addEventListener('input',noteLocalOverride,true);
  document.getElementById('settings-mount')?.addEventListener('change',noteLocalOverride,true);
  for(const el of stableSettingsControls())refreshModifiedState(el);
  settingsEnhanced=true;
}
function applyDraftToConfig(target=configApi.cfg){target.settingsFavorites=normalizeFavorites(favoriteDraft);target.settingsInheritance=normalizeInheritance(inheritanceDraft);target.calendarEventRules=normalizeEventRules(eventRulesDraft);return target;}
function resetSettingsSession(){settingsEnhanced=false;favoriteDraft=[];eventRulesDraft=[];inheritanceDraft={parentEndpoint:'main',sections:[]};modifiedOnly=false;}
function applyControlAliasesToSearchText(el,text=''){return `${text} ${el?.dataset?.searchAliases||''} ${currentValueLabel(el)}`.trim();}
function hydrateSettings(){if(!settingsEnhanced)enhanceSettings();else{favoriteDraft=normalizeFavorites(configApi.cfg.settingsFavorites);inheritanceDraft=normalizeInheritance(configApi.cfg.settingsInheritance);eventRulesDraft=normalizeEventRules(configApi.cfg.calendarEventRules);renderFavorites();refreshFavoriteStars();renderEventRules();hydrateInheritanceUi();renderSectionCopyUi();for(const el of stableSettingsControls())refreshModifiedState(el);}}
let lastToy=-1;
function playFetch(node,runtime,bounds,activity,move,face,state,next){
 const mouth=node.querySelector('.dogv2-svg .dogv2-mouth'),stage=node.querySelector('.dogv2-facing-stage');
 const start=runtime.x,dir=start>(bounds.minX+bounds.maxX)/2?-1:1,size=bounds.visualWidth/240*(1-.17*(runtime.depth||0));
 const distance=Math.min(dir>0?bounds.maxX-start:start-bounds.minX,window.innerWidth*(.17+.09*Math.random()),520*size);
 if(!mouth||!stage||distance<45*size||runtime.reducedMotion||runtime.staticSceneMode||node.classList.contains('dog-still'))return false;
 const cat=node.dataset?.species==='cat',toys=cat?['<circle r="8" fill="#b96f85" stroke="#733e58"/><path d="M-7-3Q0 7 7-3M-6 4Q0-6 6 4" stroke="#ffd8e5" stroke-width="1.4" fill="none"/>','<ellipse rx="9" ry="5" fill="#939993"/><circle cx="7" cy="-3" r="3" fill="#ceaaa9"/><path d="M-8 1q-9 -8 -10 1" stroke="#8d7472" fill="none" stroke-width="2"/><circle cx="9" cy="-1" r="1.2" fill="#2f2525"/>','<path d="M-9 8Q-8-9 8-9Q8 4-9 8Z" fill="#5db5ae"/><path d="M-9 8L7-8M-4 3l-4 -5M0-1l4 4" stroke="#f2e0a7" fill="none" stroke-width="1.4"/>']:[
  '<circle r="9" fill="#c4ed48" stroke="#658a24"/><path d="M-6-6Q4-5-1 1T5 7" stroke="ivory" stroke-width="2" fill="none"/><path d="M-7 2Q0 10 8 0Q6 9-1 9Q-6 8-7 2" fill="#466422" opacity=".4"/>',
  '<circle r="7" fill="none" stroke="#08586a" stroke-width="5"/><circle r="7" cy="-.7" fill="none" stroke="#45e6de" stroke-width="3.5"/><circle r="7" fill="none" stroke="ivory" stroke-width="3" stroke-dasharray="2 9"/>',
  '<path d="M-10-4L10 4" stroke="#8c331d" stroke-width="6"/><path d="M-10-4L10 4" stroke="#ff784a" stroke-width="5"/><path d="M-10-4L10 4" stroke="#fff0cd" stroke-width="5" stroke-dasharray="2 2"/><g fill="#ff8347" stroke="#8c331d"><circle cx="-9" cy="-4" r="4"/><circle cx="9" cy="4" r="4"/></g>'
 ];
 lastToy=(lastToy+1)%toys.length;
 const art=toys[lastToy],box=mouth.getBBox(),mx=box.x+box.width*.82,my=box.y+box.height+4;
 const target=start+dir*distance,ground=runtime.bottom,offset=size*(dir>0?mx:240-mx);
 const toy=document.createElement('span'),serial=runtime.serial;
 toy.className='dog-fetch-toy';
 toy.style.opacity=node.style.getPropertyValue('--dog-opacity')||1;
 toy.innerHTML=`<svg viewBox="-14 -14 28 28">${art}</svg>`;
 node.parentElement.appendChild(toy);runtime.fetchToy=toy;
 let carried,turn;
 const cleanup=()=>{toy.remove();carried?.remove();turn?.cancel();runtime.endFetch=null;runtime.fetchToy=null;};
 runtime.endFetch=cleanup;
 function after(ms,fn){
   runtime.timer=setTimeout(()=>{
     if(runtime.endFetch!==cleanup)return;
     if(serial!==runtime.serial||!node.isConnected){cleanup();return;}
     runtime.lastMotionAt=Date.now();
     fn();
   },ms);
 }
 const frame=(x,y,angle=0)=>`translate3d(${x-14}px,${-y-14}px,0) scale(${size}) rotate(${angle}deg)`;
 face(node,dir);
 state('ball-throw');
 const floor=ground+14*size,end=frame(target+offset,floor),duration=1250/Math.sqrt(activity);
 toy.style.transform=end;
 const bounce=lastToy===2 ? .12 : lastToy===1 ? .46 : 1;
 const frames=Array.from({length:33},(_,i)=>{
   const t=i/32,u=t<.625?t/.625:t<.875?(t-.625)*4:(t-.875)*8;
   const height=t<.625?(140-my-14)*(1-u)+176*u*(1-u):bounce*(t<.875?94:26)*u*(1-u);
   return {transform:frame(start+offset+dir*distance*t*(1.45-.45*t),floor+height*size,dir*360*(t-1))};
 });
 toy.animate?.(frames,duration);
 function chase(){
   state('ball-chase');
   const travel=move(target,Math.min(165*size,95+activity*32));
   after(Math.max(duration*.64,travel*1000)+90,pickup);
 }
 function pickup(){
   if(runtime.moving){after(60,pickup);return;}
   if(cat){state('cat-pounce');after(1100,()=>{cleanup();next();});return;}state('ball-pickup');
   after(240,lift);
 }
 function lift(){
   const r=mouth.getBoundingClientRect(),origin=node.parentElement.getBoundingClientRect();
   const point=mouth.getScreenCTM?.();
   const x=point?point.a*mx+point.c*my+point.e:r.left+r.width*(dir>0 ? .82 : .18);
   const y=point?point.b*mx+point.d*my+point.f:r.bottom+4*size;
   const grip=frame(x-origin.left,origin.bottom-y);
   toy.style.transform=grip;
   toy.animate?.([{transform:end},{transform:grip}],{duration:190,easing:'ease-in'});
   after(190,carry);
 }
 function carry(){
   toy.remove();
   carried=document.createElementNS('http://www.w3.org/2000/svg','g');
   carried.setAttribute('transform',`translate(${mx} ${my})`);
   carried.innerHTML=art;
   mouth.parentNode.appendChild(carried);
   state('ball-carry');
   after(310,pivot);
 }
 function pivot(){
   turn=stage.animate?.([{transform:`scaleX(${dir})`},{transform:`scaleX(${dir*.78}) translateY(3px)`,offset:.49},{transform:`scaleX(${-dir*.78}) translateY(3px)`,offset:.51},{transform:`scaleX(${-dir})`}],{duration:270,easing:'ease-in-out',fill:'forwards'});
   after(270,returnHome);
 }
 function returnHome(){
   face(node,-dir);
   turn?.cancel();
   const back=move(start,Math.min(120*size,66+activity*17));
   after(back*1000+220,settle);
 }
 function settle(){
   if(runtime.moving){after(60,settle);return;}
   state('sit');
   after(1800,()=>{cleanup();next();});
 }
 after(duration*.36,chase);
 return true;
}
function shelterPosition(x,ground,min,max){
 const box=document.querySelector('#weather-effects-overlay')?.getBoundingClientRect();
 const h=box?.height||window.innerHeight||720,left=box?.left||0,base=box?.bottom||h;
 const rects=[];
 for(const el of document.querySelectorAll('#clock-block,#clock-date,#wx-icon,#wx-temp,#wx-feels,#wx-cond,#wx-moon-info,#wx-details,#wx-forecast,#wx-hourly,.custom-block,#calendar-legend,#alert-zone.show .alert-viewport')){
   const r=el.getBoundingClientRect();
   if(r.width&&r.height&&r.bottom>base-h*.65)rects.push({l:r.left-left-10,r:r.right-left+10,b:base-r.bottom-10,t:base-r.top+10});
 }
 const xs=[x,min,max,...rects.flatMap(r=>[r.l-217,r.r-23])],ys=[ground,...rects.map(r=>r.t)];
 let best={x,bottom:ground},score=Infinity;
 for(const a of xs)for(const b of ys){
   if(a<min||a>max||b<ground||b>h*.46||b+144>h)continue;
   let cost=Math.abs(a-x)+(b-ground)*2;
   for(const r of rects)cost+=Math.max(0,Math.min(r.r,a+217)-Math.max(r.l,a+23))*Math.max(0,Math.min(r.t,b+144)-Math.max(r.b,b));
   if(cost<score){score=cost;best={x:a,bottom:b};}
 }
 return best;
}
const companionActors=new Map(),companionHomes=new Map();
let companionMeeting=null,lastCompanionMeeting=0;
function companionPlatformTarget(rect,bounds,ground,currentX,species,vh){
 const size=bounds.visualWidth/240, height=vh-rect.top-ground-15*size, maxHeight=(species==='cat'?220:145)*size;
 if(height<24*size||height>maxHeight||rect.right-rect.left<185*size)return null;
 const clamp=x=>Math.max(bounds.minX,Math.min(bounds.maxX,x));
 const sides=[{x:rect.left-220*size,landing:rect.left-20*size,exit:rect.left-220*size,right:true},{x:rect.right-20*size,landing:rect.right-220*size,exit:rect.right-20*size,right:false}].filter(t=>t.x>=bounds.minX&&t.x<=bounds.maxX&&t.landing>=bounds.minX&&t.landing<=bounds.maxX);
 sides.sort((a,b)=>Math.abs(a.x-currentX)-Math.abs(b.x-currentX));
 if(!sides.length)return null;
 const t=sides[0],step=clamp(t.landing+(t.right?1:-1)*Math.min(52*size,Math.max(0,rect.width-205*size)));
 return {...t,bottom:ground,platformBottom:ground+height,step,top:rect.top,left:rect.left,aimX:t.landing+(t.right?213:27)*size};
}
function runCompanionPlatform(t,a){
 const land=(next)=>{a.state('wander');const d=a.move({x:t.exit,bottom:t.bottom,hop:true},130);a.after(d*1000+140,next);};
 const down=()=>land(a.next);
 a.state('wander');
 a.after(a.move({x:t.x,bottom:t.bottom},65)*1000+150,()=>{
   if(!a.valid()){a.next();return;}
   a.after(a.move({x:t.landing,bottom:t.platformBottom,hop:true},145)*1000+140,()=>{
     if(!a.valid()){down();return;}
     a.look(t.aimX,t.top);a.state('surface-sniff');a.interest();
     a.after(1800,()=>{
       if(!a.valid()){down();return;}
       a.state('surface-paw');a.interest();
       a.after(1200,()=>{if(!a.valid()||Math.abs(t.step-t.landing)<8){down();return;}a.state('wander');a.after(a.move({x:t.step,bottom:t.platformBottom},45)*1000+200,down);});
     });
   });
 });
}
function reserveCompanionHome(slot,x,ground,min,max,size){
 const vw=window.innerWidth||1280,vh=window.innerHeight||720,scale=Math.min(size,Math.max(.25,(vw-24)/450)),width=194*scale,height=144*scale,offset=23*scale;
 const other=companionHomes.get(slot===0?1:0), hi=Math.max(8,vw-width-offset-8),lo=8;
 const preferred=shelterPosition(x,ground,Math.max(lo,min),Math.max(Math.max(lo,min),Math.min(max,hi)));
 const xs=[preferred.x,x,min,max,lo,hi,...(other?[other.x+other.offset+other.width-offset+14,other.x+other.offset-offset-width-14]:[])],ys=[preferred.bottom,ground,...(other?[other.bottom+other.height+12]:[])];
 let best=null,score=Infinity;
 for(const raw of xs)for(const bottom of ys){
   const px=Math.max(lo,Math.min(hi,raw));if(bottom<ground||bottom+height>vh-5)continue;
   if(other&&px+offset<other.x+other.offset+other.width+10&&px+offset+width>other.x+other.offset-10&&bottom<other.bottom+other.height+9&&bottom+height>other.bottom-9)continue;
   const cost=Math.abs(px-preferred.x)+Math.abs(bottom-preferred.bottom)*1.6+(px<min||px>max?180:0);
   if(cost<score){score=cost;best={x:px,bottom,scale,width,height,offset};}
 }
 if(!best)best={x:other&&other.x<vw/2?hi:lo,bottom:ground,scale,width,height,offset};
 companionHomes.set(slot,best);
 return best;
}
function releaseCompanionHome(slot){companionHomes.delete(slot);}
function registerCompanion(slot,actor){companionActors.set(slot,actor);}
function isCompanionMeeting(slot){return companionMeeting?.slots.includes(slot)===true;}
function cancelCompanionMeeting(skip=-1){
 if(!companionMeeting)return;
 const meeting=companionMeeting;companionMeeting=null;clearTimeout(meeting.timer);
 for(const slot of meeting.slots)if(slot!==skip){const a=companionActors.get(slot);if(a?.alive())a.resume();}
}
function unregisterCompanion(slot){companionActors.delete(slot);releaseCompanionHome(slot);if(isCompanionMeeting(slot))cancelCompanionMeeting(slot);}
function companionMeetingPlan(a,b,vh){
 const left=a.x<=b.x?a:b,right=left===a?b:a,depth=Math.min(1,Math.max(0,((Number(a.depth)||0)+(Number(b.depth)||0))/2)),perspective=1-.17*depth,ls=left.size*perspective,rs=right.size*perspective,gap=8;
 const min=Math.max(left.bounds.minX+210*ls,right.bounds.minX+30*rs-gap),max=Math.min(left.bounds.maxX+210*ls,right.bounds.maxX+30*rs-gap);
 if(max<min)return null;
 const center=Math.min(max,Math.max(min,(left.x+120*ls+right.x+120*rs)/2)),ground=Math.min(54,Math.max(18,vh*.035))+depth*Math.min(vh*.21,320);
 const l={x:center-210*ls,bottom:ground,depth},r={x:center+gap-30*rs,bottom:ground,depth};
 return left===a?[l,r]:[r,l];
}
function tryCompanionMeeting(slot,force=false){
 if(companionMeeting||(!force&&Date.now()-lastCompanionMeeting<35000))return false;
 const slots=[slot,slot===0?1:0],actors=slots.map(i=>companionActors.get(i));
 if(actors.some(a=>!a?.alive()))return false;
 const snaps=actors.map(a=>a.snapshot());
 if(snaps.some(s=>!s.eligible||(!force&&s.friendWeight<=0)))return false;
 const vh=window.innerHeight||720,targets=companionMeetingPlan(...snaps,vh);if(!targets)return false;
 const meeting={slots,timer:0};companionMeeting=meeting;lastCompanionMeeting=Date.now();
 const active=()=>companionMeeting===meeting&&actors.every(a=>a.alive());
 const phase=(fn,ms)=>{meeting.timer=setTimeout(()=>{if(!active()){if(companionMeeting===meeting)cancelCompanionMeeting();return;}fn();},ms);};
 const pose=k=>actors.forEach((a,i)=>{const other=targets[1-i],size=snaps[1-i].size*(1-.17*(other.depth||0));a.pose(k,{x:other.x+120*size,y:vh-other.bottom-80*size});});
 const duration=Math.max(...actors.map((a,i)=>a.begin(targets[i])));
 const greet=()=>{if(actors.some(a=>a.snapshot().moving)){phase(greet,150);return;}pose('friend-sniff');phase(()=>{pose('friend-play');phase(()=>{pose('friend-rest');phase(()=>cancelCompanionMeeting(),1900);},2200);},2200);};phase(greet,duration*1000+220);
 return true;
}
LibreDisplayRuntime.exposeModule('qol',{playFetch,shelterPosition,reserveCompanionHome,releaseCompanionHome,companionPlatformTarget,runCompanionPlatform,registerCompanion,unregisterCompanion,isCompanionMeeting,tryCompanionMeeting,companionMeetingPlan,DOG_BEHAVIORS,DOG_BEHAVIOR_CONTROL_IDS,DOG_BEHAVIOR_DEFAULTS,DOG_BEHAVIOR_PRESETS,SECTION_GROUPS,normalizeDogBehaviorWeights,dogBehaviorWeight,normalizeFavorites,normalizeInheritance,normalizeEventRules,sectionKeys,copySectionConfig,applyInheritedConfig,prepareMountedSettings,enhanceSettings,hydrateSettings,applyDraftToConfig,resetSettingsSession,toggleFavorite,moveFavorite,renderFavorites,refreshModifiedState,applyModifiedFilter,applyDogBehaviorPreset,syncDogBehaviorPresetCustom,applyCalendarEventRules,addEventRule,copySectionBetweenDisplays,renderSectionCopyUi,applyControlAliasesToSearchText,currentValueLabel,searchControlProxy},{},{globals:false});
}
