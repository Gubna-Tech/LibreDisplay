function createAtmosphere(){
  const times=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const clamp=(v,d=100,max=200)=>Math.max(0,Math.min(max,Number.isFinite(+v)?+v:d))/100;
  const path=(d,f,a=1)=>`<path d="${d}" fill="${f}" opacity="${a}"/>`;
  const line=(d,c,w=2,a=1)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" opacity="${a}"/>`;
  const oval=(x,y,w,h,c,a=1)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${c}" opacity="${a}"/>`;
  const group=(x,y,body,k=1,r=0)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})">${body}</g>`;
  const move=(name,body,sec,phase=0)=>`<g class="at-${name}" style="--period:${sec}s;--offset:-${phase}s">${body}</g>`;
  const fade=(body,a)=>a>0?`<g opacity="${Math.min(1,a)}">${body}</g>`:'';
  const glow=(x,y,r,c)=>oval(x,y,r,r,'url(#at-'+c+')');
  const ice='#e3f6ff',gold='#ffda8a',ink='#13293e';
  const colors={sun:'#ffd578',moon:'#cceeff',fire:'#f66327',lamp:'#fff6c9',violet:'#a6a4ff'};
  const gradient=(id,a,b,alpha=1,end=1)=>`<linearGradient id="at-${id}" x2="0" y2="1"><stop stop-color="${a}" stop-opacity="${alpha}"/><stop offset="1" stop-color="${b}" stop-opacity="${end}"/></linearGradient>`;
  const palette={
    clear:['#0a73af','#f7bd68'],night:['#091638','#805bb3'],partly:['#4088b4','#ffc884'],cloud:['#344964','#91afa9'],
    fog:['#738e9e','#9dacb0'],rain:['#20405a','#428d9c'],snow:['#4579a2','#b0cfee'],storm:['#171c3d','#655774'],
    tornado:['#142d32','#a1a477'],tropical:['#112f46','#387c83'],wind:['#2b4353','#819dac'],flood:['#174262','#445c71'],
    winter:['#446889','#cbe7ed'],cold:['#1b3364','#659fce'],visibility:['#65767c','#bcb196'],fire:['#542439','#dc552d'],heat:['#b4462d','#ffb349']
  };
  function light(x,y,k=1){
    return group(x,y,glow(0,0,37,'sun')+oval(0,0,5,5,'#fff7c5'),k);
  }
  function fir(x,y,h,c,snow=false,lean=0){
    const bough='M0 -150L-20 -112L-11 -115L-35 -75L-20 -80L-46 -42L-22 -49L-53 -10L-6 -17L-4 0H5L6 -17L49 -9L24 -47L45 -43L18 -82L33 -77L10 -118L19 -112Z';
    return group(x,y,path(bough,c)+path('M0 -146L-18 -114L-9 -119L-31 -80L-12 -86L-39 -48L-14 -56L-44 -15L-5 -26Z','#b6e2dc',.14)+(snow?path('M0 -152L-20 -110L-3 -123L16 -116ZM-13 -104L-36 -74L-18 -80L-5 -90L26 -85L0 -101L-20 -92ZM-18 -70L-46 -43L-30 -46L-13 -58L23 -53L-6 -66L-29 -54Z',ice,.88):''),h/150,lean);
  }
  function ridges(far,near,snow=false){
    return path('M-50 789L75 698L112 712L233 604L281 658L304 649L461 758L554 718L617 733L724 684L779 719L918 755L1074 640L1116 662L1232 581L1371 687L1409 657L1615 766V920H-50Z',far,.76)
      +(snow?path('M111 713L233 604L281 658L304 649L380 705L303 673L292 688L232 630L215 661L198 651ZM1116 662L1232 581L1333 659L1247 622L1261 647L1218 614L1161 676L1173 644ZM663 713L724 684L779 719L727 698L716 714L701 705Z',ice,.95):'')
      +path('M-20 727Q111 692 333 779T729 784Q850 735 1080 773T1620 706V920H-20Z',near,.89);
  }
  function lake(night,snow=false){
    const water=path('M0 795Q320 782 733 799T1600 783V900H0Z','url(#at-water)');
    const ripples=times(3,j=>move('ripple',times(14,i=>line('M'+((i*337+j*172)%1580)+' '+(800+(i*13+j*34)%98)+'h'+(14+i*29%89),ice,2,.26)),5+j,2*j));
    const shine=times(12,i=>line('M'+(1210-i*7+(i*19)%42)+' '+(797+i*8)+'h'+(25+i*8),night?ice:gold,3,.65));
    return ridges(night?'#404679':'#658eaa',night?'#182b50':'#2c6170',snow)+water+ripples+shine+
      path('M0 762Q181 766 459 865L200 900H0ZM1600 749Q1380 802 1310 871L1600 900Z',ink)+times(13,i=>fir(i<8?i*45:1600-(i-8)*49,790+i%8*10,176-(i%8)*17,ink,snow));
  }
  function stars(lite){
    return times(lite?18:48,i=>{
      const x=(i*283+29)%1597,y=35+i*97%364;
      return i%7?oval(x,y,i%3+1,i%3+1,ice,.68):group(x,y,move('twinkle',glow(0,0,18,'moon')+path('M0 -12L2 -2L10 0L2 2L0 12L-2 2L-10 0L-2 -2Z',ice),3+i%3,i%9));
    });
  }
  function sunlight(data){
    const now=data?.current?.time,daily=data?.daily;
    if(typeof now!=='string'||!Array.isArray(daily?.sunrise))return 0;
    const day=now.slice(0,10),i=daily.sunrise.findIndex(t=>typeof t==='string'&&t.startsWith(day));
    const minutes=t=>typeof t==='string'&&t.startsWith(day+'T')?Number(t.slice(11,13))*60+Number(t.slice(14,16)):NaN;
    const rise=minutes(daily.sunrise[i]),set=minutes(daily.sunset?.[i]),time=minutes(now);
    if(!(rise<=time&&time<=set&&set>rise))return 0;
    const limit=Math.min(90,(set-rise)/3);
    return Math.round(12*Math.max(0,1-Math.min(time-rise,set-time)/limit))/12;
  }
  function solarDisc(lite,warmth,cloud){
    const tint=(r,g,b)=>`rgb(${r},${Math.round(g-66*warmth)},${Math.round(b-95*warmth)})`;
    const corona=tint(255,226,151),rim=tint(255,241,182),light=tint(255,255,235);
    const radial=(id,stops)=>`<radialGradient id="at-${id}">${stops.map(([offset,color,alpha])=>`<stop offset="${offset}" stop-color="${color}" stop-opacity="${alpha}"/>`).join('')}</radialGradient>`;
    const defs=radial('corona',[[0,light,1],[.17,rim,.83],[.28,corona,.46],[.58,corona,.14],[1,corona,0]])+
      radial('photosphere',[[0,'#fffffc',1],[.62,'#fffef1',1],[.88,light,1],[.95,rim,.98],[1,rim,0]])+
      radial('shaft',[[0,light,.55],[.36,rim,.22],[1,corona,0]]);
    const beams=times(lite?4:8,i=>group(0,0,oval(0,0,[186,104,150,115,126,172,92,122][i],i%3===0?8:3.6,'url(#at-shaft)'),1,[3,67,116,151,27,89,134,48][i]));
    const radius=42+3*warmth;
    return group(1235,150+warmth*35,'<defs>'+defs+'</defs>'+glow(0,0,222,'corona')+
      fade(move('radiance',beams,13),1-cloud)+oval(0,0,108,85,'url(#at-shaft)',.9)+glow(0,0,radius,'photosphere'));
  }
  function twilight(data){
    const stamp=data?.current?.time,daily=data?.daily;
    if(typeof stamp!=='string')return 0;
    const minutes=t=>typeof t==='string'&&t.slice(0,11)===stamp.slice(0,11)?Number(t.slice(11,13))*60+Number(t.slice(14,16)):NaN;
    for(const key of ['sunrise','sunset']){
      const t=daily?.[key]?.find?.(v=>Number.isFinite(minutes(v)));
      const elapsed=(minutes(stamp)-minutes(t))*(key==='sunrise'?-1:1);
      if(elapsed>=0&&elapsed<75)return Math.round(15-elapsed/5)/15;
    }
    return 0;
  }
  function celestial(night,lite,moonPath,warmth,cloud,lit,dusk){
    if(night){
      const sky=fade(stars(lite),(.92-.29*lit)*(1-.81*dusk)*(1-cloud*.72));
      const halo=moonPath?fade(glow(0,0,120,'moon'),.09+.18*lit):'';
      const disc=oval(0,0,46,46,'#526687',.23)+(moonPath?group(-50,-50,path(moonPath,'url(#at-lunar)',.74-.17*lit)):'');
      return sky+group(1235,152,fade(halo+disc,1-dusk*.34),.82);
    }
    return solarDisc(lite,warmth,cloud);
  }
  function clouds(dark,cover=1){
    const cloud=path('M-300 0Q-295 -39 -242 -38Q-209 -117 -142 -91C-91 -200 39 -162 67 -103Q154 -143 199 -65Q284 -89 312 -3C208 13 44 28 -300 0Z',dark?'url(#at-cell)':'url(#at-vapor)')+line('M-229 -60Q-198 -107 -143 -91C-80 -205 42 -156 65 -103',dark?'#94a8b3':'#fff3d1',5,.52);
    const wisps=times(4,j=>oval(-120+j*89,-11-j*13%24,143-j*15,25+j*3,dark?'#182a3c':ice,.16));
    return times(dark?5:4,i=>{
      const depth=.73+i%3*.24,period=Math.round(134/depth),phase=(495+i*(dark?490:566))/2500;
      const y=106+i*71%127-(i===3?94*(1-cover):0);
      const body=group(0,y,cloud+wisps,depth);
      return `<g class="at-traverse" style="--period:${period}s;--phase:${phase.toFixed(3)};--reverse-phase:${(1-phase).toFixed(3)}">${body}</g>`;
    });
  }
  function cottage(x,y,k,snow){
    return group(x,y,move('thermal',path('M35 -156Q50 -183 27 -216Q-1 -251 34 -302Q20 -271 58 -242Q83 -220 47 -156Z','url(#at-steam)'),7)+path('M30 -150V-189H51V-150Z',ink)+path('M-94 -92H94V0H-94Z','#593b40')+path('M-94 -92L-20 -165L54 -92V0H-94Z','#a35e45')+path('M-111 -89L-21 -173H68L119 -83H48L-21 -150L-95 -81Z',snow?ice:ink)+path('M-9 0H28V-64H-9ZM63 -58H87V-29H63ZM-78 -58H-38V-24H-78Z',gold)+line('M-58 -58V-24M-78 -41H-38M75 -58V-29',ink,4)+light(-58,-40,1.3)+light(76,-44,1.1),k);
  }
  function reeds(x,y,k){
    return group(x,y,times(12,i=>line('M'+(i*8)+' 0q'+(i*7-36)+' -46 '+(i*9-53)+' '+(-45-i*29%111),i%2?'#344e4a':'#628275',5)),k);
  }
  function rainGarden(code,lite,splash,landscape){
    const frozen=[56,57,66,67].includes(code),lightRain=[51,53,55,56,57].includes(code),heavy=[65,67,82].includes(code);
    const puddles=times(lite?3:heavy?10:6,i=>group(120+i*341%1340,821+i*53%73,oval(0,0,132,13,'#8bcbdf',.22)+fade(move('rings',oval(0,0,62,8,'none').replace('/>',' stroke="#d7f4ff" stroke-width="3"/>')+line('M-7 -9L-16 -20M3 -12L9 -30',ice,3),lightRain?4.8:heavy?1.4:2.6,i*.67),splash)));
    if(!landscape)return puddles;
    const branch=path('M-30 749Q132 707 296 590L274 614Q110 767 -30 779Z','#1c4247')+times(9,i=>{
      const leaf=path('M0 0Q-69 -47 -121 -4Q-80 44 0 0Z',frozen?'#5891a3':'#326764')+line('M0 0Q-50 -9 -107 -4M-66 -6L-78 -17M-40 -5L-59 9M-33 -5L-45 -14',ice,2,.46);
      return group(44+i*30,740-i*18,leaf+(frozen?path('M-101 -6L-97 33L-90 -7Z',ice,.83):''),1.22-i*.075,i%2?-18:68);
    });
    const reflection=times(7,i=>line('M'+(1312+i*17%31)+' '+(805+i*14)+'h'+(71-i*7),gold,4,.54));
    const lamp=group(1372,810,line('M0 0V-177M-27 -182H27L12 -145H-12Z',ink,7)+path('M-32 -186L0 -221L32 -186ZM-20 0L-8 -61H8L20 0Z',ink)+path('M-20 -179H20L10 -151H-10Z',gold)+light(0,-166,2.7));
    return lamp+path('M0 807Q440 764 849 811T1600 786V920H0Z','url(#at-water)')+reflection+puddles+branch+reeds(1491,875,1.4)+times(lite?3:7,i=>group(37+i*37,727-i*13,move(frozen?'twinkle':'drop',path('M0 -14Q-14 5 0 8Q13 4 0 -14Z',ice,.9)+oval(-2,2,2,3,'white'),3+i%4,i*.94)))+
      (frozen?icicles(18):'');
  }
  function icicles(n){
    const rack=times(n,i=>group(i*19,0,path('M-10 -3L-6 32L0 '+(39+i*71%113)+'L10 -3Z','url(#at-ice)')+line('M-6 0L0 '+(30+i*71%113),ice,2)));
    return rack+group(1610-19*n,0,rack);
  }
  function frost(lite){
    const arm=line('M0 0V-133M-30 -116L0 -86L30 -116M-34 -90L0 -53L34 -90M-21 -63L0 -40L21 -63',ice,3)+line('M-30 -73V-87H-16M30 -73V-87H16M-13 -115L0 -102L13 -115',ice,2);
    const fern=times(6,i=>group(0,0,arm,1,i*60));
    return times(lite?4:8,i=>group(i%2?1600-i*10:i*14,870-i*33,fern,1.3-i*.11,i*31));
  }
  function snowField(blizzard,lite,landscape){
    return (landscape?ridges('#63869b','#344e6d',true)+times(lite?10:19,i=>fir(i*273%1610,810+i*19%58,80+i*57%159,'#27485e',true,blizzard?11:0))+cottage(320,822,1.09,true):'')
      +path('M0 802Q210 765 517 824T1136 812T1610 810V921H0Z','url(#at-bank)')+path('M0 896Q378 812 854 864T1600 849V920H0Z',ice,.64)
      +times(blizzard?5:2,i=>group(114+i*309,846+i*17%31,move('drift',path('M-220 0Q-106 -43 226 -15Q-105 -16 -220 0Z',ice,.7),blizzard?3.1:12,i*1.3)));
  }
  function mist(lite,dense){
    return times(lite?2:4,i=>group(0,651+i*51,move('drift',path('M-250 21Q38 -66 275 14T756 4T1192 35T1860 -2V206H-250Z','url(#at-mist)',dense?.79:.49),34+i*5,i*12)));
  }
  function beacon(x,y,k){
    return group(x,y,path('M-49 0L-26 -217H26L49 0Z',ice)+path('M-42 -50L-37 -104H37L42 -50ZM-30 -160L-25 -211H25L30 -160Z','#9c4434')+path('M-40 -208H40V-222H29V-260L44 -264L0 -295L-44 -264L-29 -260V-222H-40Z',ink)+path('M-21 -255H21V-226H-21Z',gold)+line('M0 -172V-151M0 -90V-69M0 -36V0',ink,13)+group(0,-241,move('beam',path('M0 0L866 -45L866 146Z','url(#at-beam)')+glow(0,0,92,'sun'),9))+light(0,-241,1.6),k);
  }
  function palms(){
    const leaf=path('M0 0Q84 -83 195 29L139 4L149 15L92 -4L114 7L65 -3L82 9Z','#112e38')+line('M0 0Q83 -49 180 21','#4e736d',3);
    const crown=times(7,i=>group(0,0,leaf,.66+i%3*.16,i*31-58));
    const palm=path('M-19 0Q-34 -178 -155 -260Q-42 -223 16 0Z','#1b2e38')+group(-148,-252,move('flutter',crown,3.2));
    return path('M1037 900Q1231 790 1615 752V939Z',ink)+group(1512,786,palm,1.1)+group(1357,819,palm,.66);
  }
  function gusts(lite,reverse){
    const leaf=path('M-23 0Q-7 -23 24 -3Q5 18 -23 0Z','#d59142')+path('M-22 0Q-6 -20 24 -3L-7 1Z','#f6ce79')+line('M-31 3Q-9 -1 15 -2M-6 0L2 -7M3 -1L12 4','#83512d',1.5);
    const debris=times(lite?6:13,i=>{
      const period=4.8+i%5*.83;
      const wake=line('M-134 5Q-83 -6 -38 0M-92 9L-57 6',ice,2,.45);
      return group(0,229+i*157%566,move('sweep',wake+move('tumble',group(0,0,leaf,.52+i%4*.18),1.1+i%3*.45,i*.37),period,period*((i*.618+.14)%1)));
    });
    return reverse?`<g transform="translate(1600 0) scale(-1 1)">${debris}</g>`:debris;
  }
  function cyclone(lite,south){
    const tuft=oval(0,6,42,27,'#243e54',.56)+path('M-43 5Q-41 -7 -31 -9Q-28 -21 -16 -19Q-3 -31 9 -20Q22 -22 28 -11Q42 -12 45 7Q17 21 -9 16Q-30 20 -43 5Z','url(#at-wall)',.82)+oval(-9,-10,29,19,'url(#at-spindrift)',.6);
    const curl=(i,j,n)=>{
      const t=j/(n-1),angle=2.45*t,r=66+204*t*t+7*Math.sin(j*21+i*5);
      const x=Math.round(Math.cos(angle)*r),y=Math.round(Math.sin(angle)*r);
      return group(x,y,`<use href="#at-tuft"/>`+(lite?'':oval(0,-15,38,17,'url(#at-spindrift)',.35)),(.65+.45*t+.22*Math.cos(3*j+i)).toFixed(2),Math.round(87+111*t));
    };
    const bands=times(5,i=>group(0,0,fade(times(lite?10:16,j=>curl(i,j,lite?10:16)),.81-i%2*.15),.84+i%3*.13,i*72));
    const wall=times(15,i=>group(0,0,group(65+i%3*3,0,'<use href="#at-tuft"/>',.8+i%4*.09,76),1,i*24));
    const eye=oval(0,0,38,38,'url(#at-eye)')+line('M-29 -17Q-1 -49 28 -20','#def6ff',3,.58);
    const defs='<defs><linearGradient id="at-wall" x2=".35" y2="1"><stop stop-color="#e1fbff"/><stop offset=".36" stop-color="#7e9fac"/><stop offset=".82" stop-color="#324f64"/><stop offset="1" stop-color="#25374b" stop-opacity="0"/></linearGradient><radialGradient id="at-eye"><stop stop-color="#071423"/><stop offset=".64" stop-color="#112a40"/><stop offset="1" stop-color="#96b7c1"/></radialGradient><radialGradient id="at-spindrift"><stop stop-color="#f3ffff"/><stop offset="1" stop-color="#d3e7ef" stop-opacity="0"/></radialGradient><g id="at-tuft">'+tuft+'</g></defs>';
    const vortex=oval(0,0,238,218,'url(#at-spindrift)',.52)+oval(0,0,145,134,'url(#at-spindrift)',.72)+move('orbit',bands,39,8)+move('orbit',wall,21,3)+eye;
    return defs+fade(clouds(true),.58)+`<g transform="translate(1020 179) scale(${south?-1.6:1.6} .81)">${vortex}</g>`;
  }
  function breakers(lite,reverse){
    const water=times(lite?2:3,i=>{
      const crest=path('M0 0C109 -4 158 -75 244 -46Q214 -40 215 -28Q247 -31 266 -15Q289 1 360 0V180H0Z',['#486e81','#21566b','#103247'][i])+
        path('M91 -20Q192 -79 249 -46Q226 -47 217 -31L237 -35L230 -26Q262 -25 271 -11L234 -19L240 -12L205 -22L200 -13Q185 -41 91 -20Z','#b4dde3',.87)+
        line('M26 17Q119 1 165 -18M148 11Q183 -2 221 8M254 -1Q280 12 322 13','#82b5c8',3,.64);
      const spray=times(lite?4:10,j=>line('M'+(202+j*9)+' '+(-47-j*13%22)+'l'+(9+j*3)+' -5',ice,2+j%3,.81));
      return group(-400-i*95,810+i*(lite?75:44),move('surf',times(8,j=>group(j*360,0,crest+spray)),5.4-i*1.3,i*.86));
    });
    return reverse?`<g transform="translate(1600 0) scale(-1 1)">${water}</g>`:water;
  }
  function hail(lite){
    return times(lite?3:9,i=>group(180+i*381%1290,859-i*47%72,move('bounce',oval(0,0,9,7,ice)+oval(-3,-2,3,2,'white'),1.6+i%3*.22,i*.58)));
  }
  function snowFence(){
    const post=path('M-7 0V-93L0 -104L8 -93V0Z','#853f2b')+path('M-8 -88L0 -109L10 -90L10 -74L-7 -70Z',ice);
    return group(1044,847,line('M-14 -49Q170 -32 592 -63M-12 -18L570 -39','#5f4b40',10)+times(6,i=>group(i*104,-i*4,post,1,5)));
  }
  function coast(lite,surge){
    return path('M-40 738Q380 721 896 741T1650 728V940H-40Z','url(#at-water)')+beacon(216,774,1.1)+path('M0 746L116 717L182 751L281 735L395 796L530 819L568 893L0 917Z',ink)+times(lite?2:4,i=>group(i*20,783+i*39,move('ripple',times(6,j=>group(j*321-128,0,path('M0 0Q93 16 173 -24Q250 -55 321 0Q228 -33 176 -9Q74 22 0 0Z',ice,.7),1,surge?-6:0)),surge?2.2:8,i*1.6)));
  }
  function squall(lite,storm){
    const shelf=path('M-150 -80H1750V210Q1500 102 1240 169T678 163Q218 92 -150 310Z','url(#at-cell)')+path('M-100 282Q246 29 934 197Q388 112 -100 353Z','#b5ccce',.38)+times(lite?4:10,i=>group(i*175,206-i*49%87,path('M-84 -65L-292 358L-134 330L120 -39Z','url(#at-mist)',.21)));
    const scud=times(lite?4:8,i=>group(i*231,138+i*29%61,path('M-178 -54Q-122 6 -78 -16C-59 18 29 36 69 1Q148 7 181 -65Z','url(#at-scud)',.76),.71+i%3*.23));
    return move('drift',shelf+scud,storm?14:26);
  }
  function lightning(lite,source){
    const frequency={rare:18,normal:13,frequent:9}[source.weatherEffectLightningFrequency]||13;
    const branch='M0 0L-68 116L-24 100L-110 231L-68 210L-185 435M-91 206L-183 256L-199 308L-250 327M-49 139L-5 173L52 254L44 284L91 329M-126 321L-92 349L-85 387';
    return times(lite?1:2,i=>group(i?405:1348,126,move('arc',glow(-85,180,225,'violet')+line(branch,'#9299ff',17,.17)+line(branch,ice,4,.94),frequency+(i?4:0),i?8:2),(i?.77:1)*Math.min(1.38,clamp(source.weatherLightningSize))));
  }
  function windField(lite,reverse){
    const sock=line('M0 0V-263',ink,9)+line('M0 -255L46 -295M0 -255L45 -222',ice,3)+group(44,-255,move('flutter',path('M0 -40L243 1L243 32L0 38Z','#f76c39')+path('M42 -33L81 -26V36L42 37ZM123 -20L163 -13V34L123 35Z',ice)+oval(0,0,9,39,'#8d3223'),2.4));
    return path('M0 838Q438 769 883 833T1600 815V930H0Z','#274850')+`<g transform="translate(${reverse?1440:160} 837) scale(${reverse?-1:1} 1)">${sock}</g>`+
      times(lite?5:11,i=>fir(i*239%1600,891-i*29%35,98+i*29%121,'#1e4647',false,reverse?-27:27))+
      times(lite?2:5,i=>group(220+i*279,247+i*81,move('drift',line('M-231 0Q-94 -15 22 -1T195 -6Q232 -26 204 -39Q186 -43 183 -30M-82 11Q19 29 134 12',ice,3,.46),4+i,i*1.5)));
  }
  function flood(lite,level){
    const gauge=path('M-23 70V-201H23V70Z',ice)+times(12,i=>path('M-22 '+(i*21-198)+'h'+(i%2?20:40)+'v8h-'+(i%2?20:40)+'Z',i<6?'#d7543c':ink));
    const bridge=path('M0 652H1600V685H0ZM126 680H177V901H126ZM511 680H555V901H511ZM926 680H970V901H926ZM1380 680H1440V901H1380Z',ink)+line('M0 630H1600M0 651H1600',ink,7)+times(31,i=>line('M'+i*53+' 630v28',ink,5));
    const surface=900-198*level;
    const waves=times(lite?2:4,j=>group(0,j*33,move('ripple',times(6,i=>group(i*321-130,0,path('M0 0Q84 -44 174 -12T322 0V50H0Z','#26607a',.55)+line('M0 -1Q84 -45 174 -13T322 -1','#c6ebee',4,.9)+line('M75 0Q139 -20 240 20',ice,3,.63))),3+j,j*1.8)));
    return fade(group(-112,-92,bridge,1.08),.8)+group(1286,Math.min(865,surface+85),gauge)+group(0,surface,path('M0 3H1600V410H0Z','url(#at-water)')+waves)+group(205,surface-20,move('bob',path('M-39 8L-32 -41H32L39 8L19 41H-16Z','#d04e32')+path('M-34 -32H34L36 -10H-36Z',ice)+line('M-21 -45V-82H21V-45',ink,6)+light(0,-86),3));
  }
  function stormPlain(lite,tornado){
    const pole=line('M0 0V-172M-51 -135H51M-35 -154H35',ink,9)+line('M-46 -147V-135M46 -147V-135',ink,6);
    return path('M-50 790Q230 733 560 797T1030 802T1650 756V909H-50Z','#293d43')+path('M0 842Q293 779 585 852T1610 817V920H0Z',ink)+group(118,817,pole,1.5)+group(510,822,pole,.84)+group(775,831,pole,.58)+line('M-15 663L49 598Q245 758 473 699Q575 751 750 747M-10 662L185 597Q343 723 548 699Q691 756 801 747',ink,3)+
      (tornado?times(lite?2:5,i=>group(1235,780+i*17,move('dust',oval(0,0,160+i*34,39,'#9d896d',.45)+line('M-190 -15Q65 28 253 -22','#dbc698',6,.54),4+i,i*1.4))):times(7,i=>fir(i*123+837,841,80+i%3*39,ink,false,17)));
  }
  function desert(fire,lite,day){
    const mesa=path('M-50 795L140 679L174 609L295 595L346 706L436 733L511 788L812 731L998 777L1189 693L1217 649L1289 642L1336 691L1640 785V919H-50Z','#7e4136');
    const brush=path('M-20 779Q285 720 545 813T1035 805T1620 762V920H-20Z','#492933')+times(lite?7:16,i=>group(i*219%1600,868-i*27%68,line('M0 0L-3 -61L4 -109M-3 -54L-35 -72L-39 -97M-1 -35L27 -55L41 -86M24 -55L22 -83M-1 -82L-21 -103','#301f2d',7),.57+i%4*.28));
    const plume=times(lite?2:4,i=>group(230+i*330,757,move('thermal',path('M-130 28Q-22 -36 -65 -97T22 -211Q-47 -170 76 -94T106 24Z','url(#at-smoke)',.74),10+i,i*3)));
    return (!fire&&day?group(1207,232,glow(0,0,325,'fire')+glow(0,0,202,'sun')+oval(0,0,81,81,'#ffdf91')):'')+mesa+(fire?plume+times(5,i=>glow(90+354*i,762,235,'fire')):times(4,i=>group(0,731+i*14,move('drift',line('M-100 0Q339 -33 837 3T1710 0',gold,5,.55),5+i,i))))+brush;
  }
  function art({condition,day,code,wind,south=false,moonPath,cover,warmth=0,lit=.5,dusk=0,settled=false,freezing=false,source:s={},hazard='',lite=false,holiday=false}){
    const landscape=s.weatherLandscape===true;
    const key=hazard||(condition==='clear'&&!day?'night':condition);
    if(!Object.prototype.hasOwnProperty.call(palette,key)||s.weatherIllustrations===false)return '';
    const storm=key==='storm',fog=key==='visibility'||key==='fog',dark=!day||storm||['tornado','winter','tropical','rain'].includes(key);
    const [top,bottom]=!day&&['partly','cloud','rain','fog','snow'].includes(key)?['#06132b','#385179']:palette[key],sun=s.weatherEffectSun!==false,cloud=s.weatherEffectClouds!==false,wet=s.weatherEffectPrecipitation!==false;
    const op=(name,d=100)=>clamp(s['weather'+name],d);
    const cloudsOn=cloud?op('CloudOpacity')*op('CloudDensity'):0;
    const skyLight=day?op('SunGlow'):1;
    const bank=key==='winter'?op('HazardWinterDrift'):1;
    const snow=key==='snow'&&wet&&s.weatherSnowEnabled!==false?op('SnowOpacity')*op('SnowDensity'):0;
    const rain=wet&&s.weatherRainEnabled!==false?op('RainOpacity')*op('RainDensity'):0;
    const family={rain:'RainSpeed',snow:'SnowSpeed',fog:'FogSpeed',cloud:'CloudSpeed',partly:'CloudSpeed',clear:'SunRaySpeed',flood:'HazardFloodSpeed',wind:'HazardWindSpeed'}[key];
    const speed=(hazard?op('HazardSpeed'):op('EffectSpeed'))*(family?op(family):1);
    let sky='',ground='',alpha=1;
    if(['clear','night','partly'].includes(key)){
      const veil=key==='partly'?clamp(cover??50,50,100):0;
      if(sun&&skyLight>0)sky=fade(celestial(!day,lite,moonPath,warmth,veil,lit,dusk),skyLight*(1-.85*veil));
      if(key==='partly')sky+=fade(clouds(false,veil),cloudsOn*(.34+.66*veil));
      if(landscape)ground=lake(!day,settled);
      alpha=key==='partly'?Math.max(sun?skyLight:0,cloudsOn):sun?skyLight:0;
    }else if(key==='cloud'){
      const windy=wind.strength>0&&wind.fast;
      sky=clouds(true);
      if(!landscape)ground=windy?gusts(lite,wind.direction<0):'';
      else ground=windy?windField(lite,wind.direction<0)+gusts(lite,wind.direction<0):ridges('#5a7784','#2c525d',settled)+times(lite?6:12,i=>fir(i*257%1600,889-i*13%59,115+i*37%126,ink));
      alpha=cloudsOn;
    }else if(key==='rain'){
      sky=fade(clouds(true),cloudsOn);
      ground=fade(rainGarden(freezing?code:({56:51,57:55,66:61,67:65}[code]??code),lite,op('RainSplash',70),landscape),rain);
      alpha=Math.max(cloudsOn,rain);
    }else if(key==='snow'||key==='winter'){
      sky=key==='winter'?fade(squall(lite,true),op('HazardWinterWhiteout')):fade(clouds(false),cloudsOn);
      if(settled)ground=fade(snowField(key==='winter'||(code===75&&s.weatherSnowBlowing!==false),lite,landscape)+(landscape&&key==='winter'?snowFence():''),key==='winter'?bank:snow);
      alpha=key==='winter'?Math.max(bank,op('HazardWinterWhiteout')):Math.max(snow,cloudsOn);
    }else if(fog){
      ground=(!landscape?'':key==='fog'?ridges('#688b94','#3a5261',settled)+times(8,i=>fir(69+i*218,855,170+i*37%173,ink)):coast(lite,false))+(key==='visibility'||s.weatherFogRollingBanks!==false?mist(lite,key==='visibility'):'');
      alpha=key==='visibility'?op('HazardVisibilityOpacity'):op('FogOpacity')*op('FogDensity',115);
    }else if(storm||key==='tornado'){
      const deck=hazard?(storm?op('HazardStormCloud'):1):s.weatherStormCloudDeck===false?0:cloudsOn;
      sky=fade(squall(lite,true),deck);
      if(storm&&s.weatherEffectLightning!==false&&s.weatherLightningStreaks!==false&&op('LightningBolts')>0)sky+=fade(lightning(lite,s),op('EffectLightningBrightness',65)*op('LightningBolts'));
      if(landscape)ground=stormPlain(lite,!storm);
      if(storm&&[96,99].includes(code)&&rain)ground+=hail(lite);
      alpha=storm?(hazard?Math.max(deck,op('HazardStormGust')):Math.max(deck,rain)):op('HazardTornadoOpacity');
    }else if(key==='flood'){
      ground=flood(lite,op('HazardFloodLevel'));
    }else if(key==='wind'){
      sky=clouds(true);ground=(landscape?windField(lite,wind.direction<0):'')+gusts(lite,wind.direction<0);alpha=op('HazardWindGusts');
    }else if(key==='tropical'){
      const bands=op('HazardTropicalBands'),surge=op('HazardTropicalSurge');
      sky=fade(cyclone(lite,south),bands);
      ground=fade(breakers(lite,wind.direction<0)+(landscape?palms():''),surge);
      alpha=Math.max(bands,surge);
    }else if(key==='cold'){
      if(freezing){sky=icicles(lite?9:18);ground=(landscape?lake(true,settled):'')+frost(lite);}
    }else if(key==='fire'||key==='heat'){
      if(landscape)ground=desert(key==='fire',lite,day);
      alpha=op('HazardHeatShimmer');
    }
    const opacity=hazard?op('HazardOpacity')*op('HazardIntensity',70):op('EffectOpacity',34)*op('EffectAtmosphere',55)*3.5;
    if(!alpha||!opacity)return '';
    const nightDefs=day?'':gradient('lunar','#dce9f4','#849bb9',.95,.7)+(dusk?gradient('dusk','#555080','#ec9872',0,.43):'');
    if(!day&&dusk&&!hazard&&['night','partly','cloud'].includes(key))sky=path('M0 0H1600V350H0Z','url(#at-dusk)',dusk*.68)+sky;
    const defs=nightDefs+gradient('sky',top,bottom,dark?.81:.69,0)+gradient('land',top,bottom,0,.84)+gradient('scud','#233344','#162238',0,.9)+gradient('cell',day?'#768b9d':'#445779',day?'#1b2d41':'#101c34')+gradient('vapor',day?'#fffdf4':'#8294b2',day?'#9cb5c4':'#283951',day?.97:.67,.69)+gradient('mist','#cfe1eb','#b3c9d3',.73,0)+gradient('water',dark?'#385673':'#6ca8b8','#152d4a')+gradient('steam','#fff','#fff',0,.74)+gradient('bank','#fffdf4','#82aaca')+gradient('ice','#eafcff','#82cbef',.97,.32)+gradient('smoke','#493948','#522a37',0,.91)+
      '<linearGradient id="at-beam"><stop stop-color="#fffbd0" stop-opacity=".89"/><stop offset="1" stop-color="#fff5b8" stop-opacity="0"/></linearGradient>'+
      Object.entries(colors).map(([id,color])=>`<radialGradient id="at-${id}"><stop stop-color="${color}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`).join('');
    const flow=Math.max(.38,Math.min(2.4,wind.strength||.48))*Math.max(.2,op('CloudSpeed'))*Math.max(.2,hazard?op('HazardSpeed'):op('EffectSpeed'));
    const layer=(cls,y,body)=>`<svg class="at-${cls}" viewBox="0 ${y} 1600 450" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
    return `<span class="at-scene at-scene-${key}${lite?' at-lite':''}${wind.direction<0?' at-westward':''}${holiday?' at-festive':''}" style="opacity:${Math.min(.97,alpha*opacity).toFixed(3)};--at-speed:${Math.max(.2,speed)};--at-wind:${wind.direction||1};--at-flow:${flow.toFixed(3)};--at-course:${wind.direction<0?'reverse':'normal'}" aria-hidden="true">${layer('sky',0,'<defs>'+defs+'</defs>'+path('M0 0H1600V399H0Z','url(#at-sky)')+sky)}${layer('land',450,(landscape&&ground?path('M0 508H1600V920H0Z','url(#at-land)'):'')+ground)}</span>`;
  }
  function weatherWindKmh(data){
    const units=String(data?.current_units?.wind_speed_10m||'').toLowerCase().replace(/\s+/g,'');
    const value=data?.current?.wind_speed_10m;
    return value==null?NaN:Number(value)*(['mph','mp/h','mi/h'].includes(units)?1.609344:1);
  }
  function weatherSurface(current={}){
    const raw=current?.temperature_2m,temp=raw==null||raw===''?NaN:Number(raw),freezing=Number.isFinite(temp)&&temp<=0;
    const settled=Number.isFinite(temp)&&temp<=2&&(Number(current?.snow_depth)>0||Number(current?.snowfall)>0&&freezing);
    return {temp,freezing,settled};
  }
  function appendIllustration(frag,host,condition,source,data,wind,world,lite,day,allowed){
    host.classList.remove('at-branched','at-dry-heat');
    const first=world.hazards?.[0],hazard=first?.subtype||first?.key||'';
    host.classList.toggle('at-night',!day);
    host.classList.toggle('at-no-lightning',source.weatherEffectLightning===false||source.weatherLightningStreaks===false||Number(source.weatherLightningBolts)===0);
    if(!source.weatherAnimationsEnabled||!source.weatherFullscreenEffects||source.weatherIllustrations===false||(!hazard&&!allowed))return;
    const {lunarPhaseDetails,moonIlluminatedPath}=LibreDisplayRuntime.getModule('weather');
    const moon=day||hazard||!['clear','partly'].includes(condition)?null:lunarPhaseDetails(data?.current?.time,data?.latitude??source.lat??0,data?.utc_offset_seconds);
    const moonPath=moon?moonIlluminatedPath(moon):'';
    const artwork=art({condition,day,south:Number(data?.latitude??source.lat)<0,moonPath,lit:moon?.illumination??0,dusk:day?0:twilight(data),warmth:day?sunlight(data):0,cover:data?.current?.cloud_cover,...weatherSurface(data?.current),code:Number(data?.current?.weather_code),source,hazard,lite,holiday:!!world.holidayKeys?.length,wind:{...wind,fast:weatherWindKmh(data)>=30}});
    if(!artwork)return;
    const frame=document.createElement('span');
    frame.className='at-frame'+(hazard?' at-warning':'');
    frame.innerHTML=artwork;
    frag.appendChild(frame);
    host.classList.toggle('at-branched',artwork.includes('at-arc'));
    host.classList.toggle('at-dry-heat',hazard==='heat');
  }
  return {art,sunlight,twilight,weatherWindKmh,weatherSurface,appendIllustration};
}
LibreDisplayRuntime.exposeModule('atmosphere',createAtmosphere(),{},{globals:false});
