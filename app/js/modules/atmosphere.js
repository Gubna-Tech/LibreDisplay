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
  const atmosphericGradient=(id,stops)=>`<linearGradient id="at-${id}" x1="0" y1="0" x2="0" y2="1">${stops.map(([offset,color,alpha])=>`<stop offset="${offset}" stop-color="${color}" stop-opacity="${alpha}"/>`).join('')}</linearGradient>`;
  const skyWash=(top,bottom,alpha)=>atmosphericGradient('sky',[[0,top,alpha],[.28,top,alpha*.73],[.56,bottom,alpha*.43],[.78,bottom,alpha*.20],[.92,bottom,alpha*.035],[1,bottom,0]]);
  const landWash=(top,bottom)=>atmosphericGradient('land',[[0,top,0],[.10,top,.012],[.28,top,.15],[.52,bottom,.39],[.78,bottom,.67],[1,bottom,.84]]);
  const twilightWash=()=>atmosphericGradient('dusk',[[0,'#555080',0],[.27,'#756286',.10],[.53,'#be8186',.30],[.65,'#ec9872',.43],[.77,'#ec9872',.30],[.90,'#ec9872',.055],[.97,'#ec9872',.005],[1,'#ec9872',0]]);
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
  function randomField(seed){
    return ()=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    };
  }
  function stars(lite){
    const rand=randomField(817255),points=[];
    const field=times(lite?114:245,i=>{
      const x=Math.round(rand()*1600),y=Math.round(Math.pow(rand(),1.18)*468);
      if(Math.hypot(x-1235,y-152)<79||points.some(p=>Math.hypot(x-p[0],y-p[1])<10))return '';
      points.push([x,y]);
      const tint=['#c8dfff','#fff1ce','#fbfcff','#fff9f1','#d7eaff'][Math.floor(rand()*5)];
      const r=+(.62+Math.pow(rand(),4)*1.85).toFixed(2),alpha=(.44+.52*rand())*(1-.75*Math.pow(y/468,2));
      const star=(r>1.64?fade(glow(0,0,r*5,'moon'),.32):'')+oval(0,0,r,r,tint,1);
      return group(x,y,fade(r>1.95&&!lite?move('twinkle',star,(2.5+rand()*6).toFixed(2),(rand()*7).toFixed(2)):star,alpha.toFixed(2)));
    });
    return field+times(lite?52:153,()=>{
      const x=rand()*1500,y=93+.17*x+(rand()+rand()+rand()-1.5)*121;
      const r=.38+rand()*.61;
      return oval(Math.round(x),Math.round(y),r.toFixed(2),r.toFixed(2),'#c3dbfc',(.15+rand()*.34).toFixed(2));
    });
  }
  function downwind(body,reverse){
    return reverse?`<g transform="translate(1600 0) scale(-1 1)">${body}</g>`:body;
  }
  function squallDeck(lite,violent,reverse){
    const rand=randomField(violent?76206:31607);
    const bank=(width,h)=>{
      let x=0,y=0,d='M0 0';
      while(x<width){
        const a=Math.round(39+rand()*126),b=Math.round((.23+.77*rand())*h*Math.sin(Math.PI*Math.min(1,(x+a)/width)));
        d+=`q${Math.round(a*.39)} ${Math.round(b-y+rand()*54)} ${a} ${b-y}`;
        x+=a;y=b;
      }
      return d+`Q${Math.round(x*.48)} ${-h*2} 0 0Z`;
    };
    const shade=violent?'#122636':'#445c71';
    const defs='<defs>'+gradient('ceiling',shade,violent?'#39596a':'#91a8b6',1,.86)+gradient('wisp','#547282','#c4dee3',.78,.03)+'</defs>';
    const under=times(lite?4:7,i=>{
      const width=Math.round(280+rand()*470),h=Math.round(38+rand()*88),y=Math.round(18+rand()*(violent?117:83));
      const silhouette=bank(width,h),period=(violent?13:31)+rand()*(violent?19:36);
      const position=Math.round(1600*(i+.35)/(lite?4:7));
      const body=group(-width/2,y,group(0,8,path(silhouette,'url(#at-wisp)',.53))+path(silhouette,'url(#at-ceiling)',.55+rand()*.41));
      const offset=((i+rand()*.6)*period/(lite?4:7)).toFixed(2);
      return group(position,0,`<g class="at-scud" style="--bank:${-position}px;--period:${period.toFixed(2)}s;--offset:-${offset}s">${body}</g>`);
    });
    return defs+downwind(under,reverse);
  }
  function gusts(lite,reverse,strong=false){
    const rand=randomField(strong?72481:5639);
    const leaves=[
      'M-17 2Q-3 -15 19 -4Q9 12 -17 2Z',
      'M-15 6L-12 -3L-5 -1L-7 -12L1 -7L8 -16L8 -6L20 -10L13 1L17 5L6 6L5 11Z',
      'M-26 4Q-1 -7 24 -2Q-3 6 -26 4Z',
      'M-14 0Q-10 -11 -2 -6Q0 -15 7 -7Q16 -10 18 -2Q13 7 7 5Q0 11 -4 5Q-10 8 -14 0Z'
    ];
    const tints=['#cfa05b','#7b9355','#ae6437','#cfb755','#6e8149','#95734a','#b4ae68'];
    const stream=times(strong?(lite?9:19):(lite?5:11),i=>{
      const depth=rand(),r=()=>rand().toFixed(3),shape=Math.floor(rand()*leaves.length);
      const y=Math.round(280+rand()*520),size=(.31+depth*.76).toFixed(2);
      const leaf=path(leaves[shape],tints[Math.floor(rand()*tints.length)])+line('M-19 4Q-8 0 11 -3','#523826',1.1,.68);
      const reed=path('M-29 1Q4 -5 32 -4L6 -1L26 1L-10 0Z','#dfcf93');
      const sprig=line('M-28 5L-7 1L14 -8L25 -7M-7 1L6 3L14 0M6 -5L8 -13','#775b42',2.5);
      const item=i%6===2?reed:strong&&i%5===1?sprig:leaf;
      const travel=(strong?3.5:6.2)+(1-depth)*3.8+rand()*2.45;
      const spin=move('tumble',group(0,0,item,size,Math.round(rand()*360)),(.76+rand()*2.7).toFixed(2),r());
      const height=Math.round((strong?36:20)+rand()*(strong?109:70));
      const float=`<g class="at-lift" style="--rise:${height}px;--period:${(1.3+rand()*3.6).toFixed(2)}s;--offset:-${(rand()*5).toFixed(2)}s">${spin}</g>`;
      const phase=rand(),x=Math.round(phase*1600);
      return group(x,y,`<g class="at-sweep" style="--start:${-x-135}px;--kick:${Math.round(rand()*275-135)}px;--drop:${Math.round(rand()*104-68)}px;--period:${travel.toFixed(2)}s;--offset:-${(phase*travel).toFixed(3)}s">${fade(float,(.42+.58*depth).toFixed(2))}</g>`);
    });
    return downwind(stream,reverse);
  }
  function windReeds(lite,reverse){
    const rand=randomField(928451);
    return downwind(times(lite?5:10,i=>{
      const x=Math.round(i*1600/(lite?5:10)+rand()*115-78),h=42+rand()*86;
      const tuft=times(lite?9:16,()=>{
        const dx=Math.round(rand()*138),len=Math.round(h*(.44+rand()*.75)),reach=Math.round(len*(.36+rand()*.98));
        const blade=path(`M${dx} 0q7 ${-len*.75} ${reach} ${-len}Q${dx+14} ${-len*.5} ${dx+6} 0Z`,rand()>.5?'#405c50':'#223f41',.91);
        return blade+(rand()<.26?group(dx+reach,-len,oval(0,0,15,2.8,'#bca97c',.86),1,-24):'');
      });
      return group(x,914,move('bend',tuft,(1.67+rand()*2.21).toFixed(2),(rand()*3).toFixed(2)));
    }),reverse);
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
  function clouds(key,cover,lite,day,scale,density,flow=1,westward=false){
    const rain=key==='rain',over=key==='cloud',scattered=key==='partly',rand=randomField(54717);
    const color=!day?['#7486a5','#324560','#152239']:rain?['#99abb8','#60778a','#35485e']:over?['#c3d0d9','#93a8b7','#647f91']:['#fffdf5','#d5e1eb','#a8c0cd'];
    const count=Math.max(scattered?3:2,Math.min(lite?5:8,Math.round((scattered?3+cover*2:5)*density)));
    const defs=`<defs><linearGradient id="at-bank-light" x2=".13" y2="1"><stop stop-color="${color[0]}"/><stop offset=".62" stop-color="${color[1]}"/><stop offset="1" stop-color="${color[2]}" stop-opacity=".68"/></linearGradient></defs>`;
    return defs+times(count,i=>{
      const depth=.74+rand()*.42,period=Math.round((rain?100:108)/depth),phase=(i+.35+rand()*.16)/count;
      const y=Math.round(88+rand()*115+(rain?23:0)-(scattered?45*(1-cover):0)),x=Math.round(phase*2500-450);
      const width=Math.round(426+rand()*172),lobes=5+Math.floor(rand()*4),peak=.29+rand()*.42;
      const spans=Array.from({length:lobes},()=>.4+rand()*1.3),sum=spans.reduce((a,b)=>a+b);
      let edge=`M${-width/2} 0`,previous=0,travel=0;
      for(let j=0;j<lobes;j++){
        const dx=Math.round(width*spans[j]/sum);
        travel+=dx;
        const ridge=Math.max(0,1-Math.abs(travel/width-peak)*2.1);
        const h=j===lobes-1?0:Math.round((16+rand()*21+ridge*58)*(rain?.72:1));
        const lift=Math.round(Math.min(dx*.65,11+rand()*42)),dy=previous-h;
        edge+=`c${Math.round(dx*.11)} ${Math.min(0,dy)-lift} ${Math.round(dx*.9)} ${Math.min(0,dy)-lift*.75} ${dx} ${dy}`;
        previous=h;
      }
      const half=width/2,contour=edge+`C${half-38} 24 103 9 37 22 S${-half+30} 23 ${-half} 0Z`;
      const shadow=`M${-half+17} 3 Q-155 -9 -98 -4 Q-43 -27 4 -12 C65 -42 71 -2 138 -7 L${half-19} 2 Q109 9 36 17 T${-half+17} 3Z`;
      const bank=path(contour,'url(#at-bank-light)',.91)+path(shadow,color[2],.19)+line(edge,color[0],2,.23);
      const body=group(0,y,bank,Math.min(1.47,depth*scale)),duration=period/Math.max(.2,flow),delay=-duration*(westward?1-phase:phase);
      return group(x,0,`<g class="at-traverse" style="--origin:${-x}px;--period:${period}s;--phase:${phase.toFixed(3)};--reverse-phase:${(1-phase).toFixed(3)};--cloud-period:${duration.toFixed(2)}s;--cloud-offset:${delay.toFixed(2)}s">${body}</g>`);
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
  function hurricaneSky(lite,reverse,rain){
    const rand=randomField(40258);
    const front='M-185 -180H1820V168Q1667 216 1534 153Q1420 183 1331 116Q1246 129 1157 96Q1054 123 998 96Q819 121 755 169Q683 211 594 194Q485 253 386 204Q296 235 245 203Q103 267 -185 190Z';
    const squalls=times(lite?3:6,i=>{
      const body=times(lite?10:19,()=>{
        const x=Math.round(rand()*2010-320),y=Math.round(rand()*490-74),l=Math.round(19+rand()*106);
        return line(`M${x} ${y}l${l} ${Math.round(l*.65)}`,'#dbeaf5',(rand()*1.3+.55).toFixed(2),(.1+rand()*.36).toFixed(2));
      });
      return move('slant',body,(.66+rand()*.64).toFixed(2),(rand()*1.9).toFixed(2));
    });
    const light=path('M-10 88L371 123L968 559L420 456Z','url(#at-shower)',.54)+path('M1100 40L1383 86L1888 482L1651 511Z','url(#at-shower)',.42);
    const shelf=move('heave',group(0,8,path(front,'#9eb6ba',.29))+path(front,'url(#at-shelf)'),11.4,4);
    return '<defs>'+gradient('shelf','#091425','#2b4658',.97,.88)+gradient('shower','#9cb6c2','#b3cfda',.78,0)+'</defs>'+downwind((rain?light:'')+shelf,reverse)+squallDeck(lite,true,reverse)+(rain?downwind(squalls,reverse):'');
  }
  function stormSurge(lite,reverse,landscape){
    const rand=randomField(14053);
    const sea=path('M-90 837Q148 778 239 807Q479 855 593 792Q699 752 840 813Q966 863 1105 810Q1382 721 1780 819V1000H-90Z','url(#at-deep)');
    const surf=times(lite?5:8,i=>{
      const x=[-72,248,685,1095,1457,432,925,1311][i],y=[875,857,866,828,876,912,899,928][i];
      const scale=[1.08,.77,1.16,1.27,.97,.92,.73,1.14][i];
      const spilling=i===1||i===4||i===6,plunging=i===0||i===3;
      const body=spilling?path('M-267 93Q-149 -11 -26 -14Q40 -53 98 -8Q193 52 313 102V195H-267Z','url(#at-breaker)')+
        path('M-111 0Q-70 -17 -18 -20Q-10 -30 13 -28Q42 -43 58 -31L67 -34Q105 -9 129 4L74 -12L86 -5L44 -17L22 -7L27 -17L-6 -13Z','#bedfdf',.84):
        plunging?path('M-259 111C-110 100 -70 -64 57 -65Q126 -71 150 -17Q99 -50 79 -26C60 7 195 27 281 86V209H-259Z','url(#at-breaker)')+
        path('M-127 19Q-16 -79 50 -68Q65 -79 84 -66Q132 -66 151 -15L135 -29L137 -11L122 -25L119 -19L110 -33Q51 -41 69 2Q34 -19 53 -43Q-12 -34 -58 8L-33 -20Z','#d6eff2',.87)+line('M-110 34Q-48 3 5 -34M34 -30Q-7 -16 -9 11',ice,2,.62):
        path('M-241 80C-128 57 -70 -89 66 -51Q103 -40 112 -12Q65 -45 32 -13C91 -17 154 92 322 65V197H-241Z','url(#at-breaker)')+
        path('M-154 32Q-59 -46 14 -40Q-61 -19 -70 33L-47 19Q-106 86 -154 32Z','#60a8a8',.35)+
        path('M-105 -7Q-70 -40 -38 -44Q-25 -55 -13 -50Q12 -65 35 -56Q57 -67 69 -53Q93 -54 114 -16Q94 -25 88 -20L76 -29L68 -18Q47 -22 35 -5L33 -17L18 -3L25 -23Q29 -35 47 -37Q-26 -46 -105 -7Z','#ccede9',.89)+
        line('M-169 44Q-109 16 -59 -14M-92 29Q-39 -17 0 -22M55 7Q115 37 148 39','#a7dbda',2,.57);
      const mist=times(lite?9:20,()=>{
        const x=Math.round(rand()*151-7),y=Math.round((spilling?-22:plunging?-63:-48)-rand()*(8+x*.29));
        return oval(x,y,(.9+rand()*4.1).toFixed(2),(.5+rand()*1.9).toFixed(2),ice,(.28+rand()*.58).toFixed(2));
      });
      const ripples=times(lite?4:10,()=>{
        const x=Math.round(rand()*297-130),y=Math.round(rand()*46+32),len=Math.round(16+rand()*71);
        return line(`M${x} ${y}q${len/2} -7 ${len} ${Math.round(rand()*13-7)}`,ice,1.7,(.16+rand()*.42).toFixed(2));
      });
      const wave=body+ripples+move('spray',mist,(1.14+rand()*1.43).toFixed(2),(rand()*3).toFixed(2));
      return group(x,y,move('surf',group(0,0,wave,scale,Math.round(rand()*18-9)),(3.8+rand()*4.2).toFixed(2),(rand()*6).toFixed(2)));
    });
    return '<defs>'+gradient('deep','#427782','#091b2d')+gradient('breaker','#429498','#102d43',.99,1)+'</defs>'+downwind(sea+surf+(landscape?palms():''),reverse);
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
      windReeds(lite,reverse);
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
  function art({condition,day,code,wind,moonPath,cover,warmth=0,lit=.5,dusk=0,settled=false,freezing=false,source:s={},hazard='',lite=false,holiday=false}){
    const landscape=s.weatherLandscape===true;
    const key=hazard||(condition==='clear'&&!day?'night':condition);
    if(!Object.prototype.hasOwnProperty.call(palette,key)||s.weatherIllustrations===false)return '';
    const storm=key==='storm',fog=key==='visibility'||key==='fog',dark=!day||storm||['tornado','winter','tropical','rain'].includes(key);
    const [top,bottom]=!day&&['partly','cloud','rain','fog','snow'].includes(key)?['#06132b','#385179']:palette[key],sun=s.weatherEffectSun!==false,cloud=s.weatherEffectClouds!==false,wet=s.weatherEffectPrecipitation!==false;
    const op=(name,d=100)=>clamp(s['weather'+name],d);
    const density=op('CloudDensity'),cloudsOn=cloud&&density>0?op('CloudOpacity'):0;
    const flow=Math.max(.38,Math.min(2.4,wind.strength||.48))*(key==='wind'?Math.max(.3,op('HazardWindSpeed')):1)*Math.max(.2,op('CloudSpeed'))*Math.max(.2,hazard?op('HazardSpeed'):op('EffectSpeed'));
    const layerClouds=(cover=1)=>clouds(key,cover,lite,day,Math.max(.4,op('CloudScale')),density,flow,wind.direction<0);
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
      if(key==='partly'&&cloudsOn>0)sky+=fade(layerClouds(veil),cloudsOn*(.62+.38*veil));
      if(landscape)ground=lake(!day,settled);
      alpha=key==='partly'?Math.max(sun?skyLight:0,cloudsOn):sun?skyLight:0;
    }else if(key==='cloud'){
      const windy=wind.strength>0&&wind.fast;
      sky=windy?fade(squallDeck(lite,false,wind.direction<0),cloudsOn):fade(layerClouds(),cloudsOn);
      if(!landscape)ground=windy?gusts(lite,wind.direction<0):'';
      else ground=windy?windField(lite,wind.direction<0)+gusts(lite,wind.direction<0):ridges('#5a7784','#2c525d',settled)+times(lite?6:12,i=>fir(i*257%1600,889-i*13%59,115+i*37%126,ink));
      alpha=windy?1:cloudsOn;
    }else if(key==='rain'){
      sky=fade(layerClouds(),cloudsOn);
      ground=fade(rainGarden(freezing?code:({56:51,57:55,66:61,67:65}[code]??code),lite,op('RainSplash',70),landscape),rain);
      alpha=Math.max(cloudsOn,rain);
    }else if(key==='snow'||key==='winter'){
      sky=key==='winter'?fade(squall(lite,true),op('HazardWinterWhiteout')):fade(layerClouds(),cloudsOn);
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
      sky=cloud?squallDeck(lite,true,wind.direction<0):'';
      ground=(landscape?windField(lite,wind.direction<0):windReeds(lite,wind.direction<0))+gusts(lite,wind.direction<0,true);
      alpha=op('HazardWindGusts');
    }else if(key==='tropical'){
      const bands=op('HazardTropicalBands'),surge=op('HazardTropicalSurge');
      sky=fade(hurricaneSky(lite,wind.direction<0,wet&&s.weatherRainEnabled!==false),bands);
      ground=fade(stormSurge(lite,wind.direction<0,landscape),surge);
      alpha=Math.max(bands,surge);
    }else if(key==='cold'){
      if(freezing){sky=icicles(lite?9:18);ground=(landscape?lake(true,settled):'')+frost(lite);}
    }else if(key==='fire'||key==='heat'){
      if(landscape)ground=desert(key==='fire',lite,day);
      alpha=op('HazardHeatShimmer');
    }
    const opacity=hazard?op('HazardOpacity')*op('HazardIntensity',70):op('EffectOpacity',34)*op('EffectAtmosphere',55)*3.5;
    if(!alpha||!opacity)return '';
    const nightDefs=day?'':gradient('lunar','#dce9f4','#849bb9',.95,.7)+(dusk?twilightWash():'');
    if(!day&&dusk&&!hazard&&['night','partly','cloud'].includes(key))sky=path('M0 0H1600V450H0Z','url(#at-dusk)',dusk*.68)+sky;
    const defs=nightDefs+skyWash(top,bottom,dark?.81:.69)+landWash(top,bottom)+gradient('scud','#233344','#162238',0,.9)+gradient('cell',day?'#768b9d':'#445779',day?'#1b2d41':'#101c34')+gradient('mist','#cfe1eb','#b3c9d3',.73,0)+gradient('water',dark?'#385673':'#6ca8b8','#152d4a')+gradient('steam','#fff','#fff',0,.74)+gradient('bank','#fffdf4','#82aaca')+gradient('ice','#eafcff','#82cbef',.97,.32)+gradient('smoke','#493948','#522a37',0,.91)+
      '<linearGradient id="at-beam"><stop stop-color="#fffbd0" stop-opacity=".89"/><stop offset="1" stop-color="#fff5b8" stop-opacity="0"/></linearGradient>'+
      Object.entries(colors).map(([id,color])=>`<radialGradient id="at-${id}"><stop stop-color="${color}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`).join('');
    const layer=(cls,y,body)=>`<svg class="at-${cls}" viewBox="0 ${y} 1600 450" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
    return `<span class="at-scene at-scene-${key}${lite?' at-lite':''}${wind.direction<0?' at-westward':''}${holiday?' at-festive':''}" style="opacity:${Math.min(.97,alpha*opacity).toFixed(3)};--at-speed:${Math.max(.2,speed)};--at-wind:${wind.direction||1};--at-flow:${flow.toFixed(3)};--at-course:${wind.direction<0?'reverse':'normal'}" aria-hidden="true">${layer('sky',0,'<defs>'+defs+'</defs>'+path('M0 0H1600V450H0Z','url(#at-sky)')+sky)}${layer('land',450,(landscape&&ground?path('M0 508H1600V920H0Z','url(#at-land)'):'')+ground)}</span>`;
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
  const motionClasses=new Set(['at-drift','at-traverse','at-ripple','at-twinkle','at-bob','at-flutter','at-beam','at-dust','at-drop','at-rings','at-thermal','at-arc','at-radiance','at-sweep','at-tumble','at-scud','at-spray','at-slant','at-bounce','at-lift','at-surf','at-bend','at-heave','fe-burst','fe-hand','fe-spin','fe-flag','fe-bob','fe-wing','fe-flame','fe-float','fe-nod','fe-pulse','fe-steam','fe-lift','fe-train','fe-fly','fe-turn','fe-beam','fe-canal','fe-sail','fe-current']);
  const atlasCache=new Map(),spriteCache=new Map();let spriteCacheBytes=0;
  const atlasStats={builds:0,reuses:0,fallbacks:0,actors:0,images:0,vectorNodes:0,sourceNodes:0,lastBuildMs:0,lastError:''};
  const vectorNS='http://www.w3.org/2000/svg';
  const actorClass=node=>Array.from(node.classList||[]).find(name=>motionClasses.has(name))||'';
  function transformOf(node){
    const list=node.transform?.baseVal;
    let m=new DOMMatrix();
    if(list)for(let i=0;i<list.numberOfItems;i++)m=m.multiply(list.getItem(i).matrix);
    return m;
  }
  function artworkBounds(nodes){
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    for(const node of nodes){
      const b=node.getBBox(),m=transformOf(node);
      for(const [x,y] of [[b.x,b.y],[b.x+b.width,b.y],[b.x,b.y+b.height],[b.x+b.width,b.y+b.height]]){
        const px=m.a*x+m.c*y+m.e,py=m.b*x+m.d*y+m.f;
        left=Math.min(left,px);top=Math.min(top,py);right=Math.max(right,px);bottom=Math.max(bottom,py);
      }
    }
    if(![left,top,right,bottom].every(Number.isFinite))throw new Error('Invalid illustration geometry');
    const pad=24,x=Math.floor(left-pad),y=Math.floor(top-pad),w=Math.max(1,Math.ceil(right+pad-x)),h=Math.max(1,Math.ceil(bottom+pad-y));
    if(w>4600||h>4600)throw new Error('Illustration sprite exceeds geometry budget');
    return {x,y,w,h};
  }
  function motionPlan(svg,defs){
    let actors=0,images=0,nodes=svg.querySelectorAll('*').length;
    const serializer=new XMLSerializer(),motion=new WeakMap();
    function hasMotion(node){
      if(!motion.has(node))motion.set(node,!!actorClass(node)||Array.from(node.children||[]).some(hasMotion));
      return motion.get(node);
    }
    function staticRun(run){
      const body=run.map(node=>{
        const clone=node.cloneNode(true);for(const d of clone.querySelectorAll('defs'))d.remove();
        return serializer.serializeToString(clone);
      }).join('');
      const key=defs+'\n'+body,existing=spriteCache.get(key);
      if(existing){spriteCache.delete(key);spriteCache.set(key,existing);images++;atlasStats.spriteReuses=(atlasStats.spriteReuses||0)+1;return existing;}
      const b=artworkBounds(run);
      const markup='<svg xmlns="'+vectorNS+'" width="'+b.w+'" height="'+b.h+'" viewBox="'+[b.x,b.y,b.w,b.h].join(' ')+'" stroke-linecap="round" stroke-linejoin="round"><defs>'+defs+'</defs>'+body+'</svg>';
      const sprite={kind:'image',...b,url:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(markup)};
      const bytes=2*(key.length+sprite.url.length);
      if(bytes<=6*1024*1024){spriteCache.set(key,sprite);spriteCacheBytes+=bytes;while(spriteCache.size>192||spriteCacheBytes>6*1024*1024){const first=spriteCache.keys().next().value,old=spriteCache.get(first);spriteCacheBytes-=2*(first.length+old.url.length);spriteCache.delete(first);}}
      images++;return sprite;
    }
    function branch(parent){
      const children=[],run=[];
      const flush=()=>{if(run.length){children.push(staticRun(run));run.length=0;}};
      for(const node of parent.children){
        if(node.localName==='defs')continue;
        if(!hasMotion(node)){run.push(node);continue;}
        if(node.localName!=='g')throw new Error('Unsupported illustrated motion node');
        flush();
        const cls=actorClass(node),m=transformOf(node);
        for(const a of node.attributes)if(!['class','style','transform','opacity'].includes(a.name))throw new Error('Unsupported illustrated group attribute');
        if(cls)actors++;
        children.push({kind:'group',cls,style:node.getAttribute('style')||'',opacity:node.getAttribute('opacity')||'',matrix:[m.a,m.b,m.c,m.d,m.e,m.f],children:branch(node)});
      }
      flush();return children;
    }
    const children=branch(svg);
    return {children,actors,images,nodes,cls:svg.getAttribute('class'),viewBox:Array.from(['x','y','width','height'],k=>svg.viewBox.baseVal[k])};
  }
  const illustrationLayers=(scene,festival=false)=>Array.from(scene.querySelectorAll(':scope > svg')).filter(node=>!festival||/^fe-(?:sky|ground|trim)$/.test(node.getAttribute('class')||''));
  const festivalStats={builds:0,fallbacks:0,reuses:0,lastError:''};
  function atlasPlan(scene,festival=false){
    const key=(festival?'festival:':'')+scene.innerHTML,old=atlasCache.get(key);
    if(old){atlasCache.delete(key);atlasCache.set(key,old);(festival?festivalStats:atlasStats).reuses++;return old;}
    const serializer=new XMLSerializer(),defNodes=new Map();
    for(const d of scene.querySelectorAll('defs'))for(const node of d.children){if(node.id)defNodes.set(node.id,serializer.serializeToString(node));}
    const defs=[...defNodes.values()].join(''),layers=illustrationLayers(scene,festival).map(svg=>motionPlan(svg,defs));
    const plan={layers,actors:layers.reduce((n,l)=>n+l.actors,0),images:layers.reduce((n,l)=>n+l.images,0),nodes:layers.reduce((n,l)=>n+l.nodes,0)};
    if(!layers.length||plan.actors>96||plan.images>120)throw new Error('Illustration exceeds compositor layer budget');
    atlasCache.set(key,plan);while(atlasCache.size>4)atlasCache.delete(atlasCache.keys().next().value);
    return plan;
  }
  function rasterSpriteSize(sprite,scale){
    const w=Math.ceil(sprite.w*Math.max(1,scale)),h=Math.ceil(sprite.h*Math.max(1,scale));
    return w>0&&h>0&&w<=4096&&h<=4096&&w*h<=4*1024*1024?{w,h,pixels:w*h}:null;
  }
  function rasterSourceAtSize(sprite,w,h){
    const markup=decodeURIComponent(sprite.url.slice(sprite.url.indexOf(',')+1));
    return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(markup.replace(/^(<svg[^>]*? width=")\d+("[^>]*? height=")\d+(")/,(_match,a,b,c)=>a+w+b+h+c));
  }
  function rasterIdle(){
    return new Promise(resolve=>{if(typeof requestIdleCallback==='function')requestIdleCallback(resolve,{timeout:1200});else setTimeout(resolve,32);});
  }
  const nativeTextureCache=new Map();
  let nativeTextureBytes=0,textureWorker=null,textureWorkerTimer=0,textureJob=0,texturePending=null,textureWorkerUnavailable=false;
  function nativeTextureCachePut(key,texture){
    const bytes=texture.blob.size+key.length*2;if(bytes>12*1024*1024)return;
    const old=nativeTextureCache.get(key);if(old){nativeTextureBytes-=old.bytes;nativeTextureCache.delete(key);}
    nativeTextureCache.set(key,{texture,bytes});nativeTextureBytes+=bytes;
    while(nativeTextureCache.size>64||nativeTextureBytes>12*1024*1024){
      const first=nativeTextureCache.keys().next().value;nativeTextureBytes-=nativeTextureCache.get(first).bytes;nativeTextureCache.delete(first);
    }
  }
  function closeTextureWorker(error=null){
    clearTimeout(textureWorkerTimer);textureWorkerTimer=0;
    if(textureWorker){textureWorker.terminate();textureWorker=null;}
    if(texturePending){const job=texturePending;texturePending=null;clearTimeout(job.timer);job.reject(error||new Error('Texture worker stopped'));}
  }
  async function workerTextureBlob(source,size,valid){
    if(textureWorkerUnavailable||typeof Worker!=='function'||typeof createImageBitmap!=='function'||typeof OffscreenCanvas!=='function')return null;
    if(texturePending)return null;
    const bitmap=await createImageBitmap(source);
    if(!valid()||texturePending){bitmap.close();return null;}
    clearTimeout(textureWorkerTimer);textureWorkerTimer=0;
    try{
      if(!textureWorker){
        const build=LibreDisplayRuntime.getModule?.('bootstrap')?.DASHBOARD_BUILD||'';
        try{textureWorker=new Worker('/js/texture-worker.js?v='+encodeURIComponent(build));}catch(error){textureWorkerUnavailable=true;throw error;}
        textureWorker.onmessage=event=>{
          const job=texturePending;if(!job||event.data?.id!==job.id)return;
          texturePending=null;clearTimeout(job.timer);
          textureWorkerTimer=setTimeout(()=>closeTextureWorker(),15000);
          if(event.data.blob instanceof Blob){
            const crop=event.data.crop,w=job.width,h=job.height;
            if(!crop||![crop.x,crop.y,crop.w,crop.h].every(Number.isInteger)||crop.x<0||crop.y<0||crop.w<1||crop.h<1||crop.x+crop.w>w||crop.y+crop.h>h){job.reject(new Error('Invalid texture bounds'));return;}
            atlasStats.workerTextures=(atlasStats.workerTextures||0)+1;job.resolve({blob:event.data.blob,crop});
          }
          else job.reject(new Error('Texture encoding failed'));
        };
        textureWorker.onerror=()=>{textureWorkerUnavailable=true;closeTextureWorker(new Error('Texture worker unavailable'));};
      }
      const id=++textureJob;
      return await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>{textureWorkerUnavailable=true;closeTextureWorker(new Error('Texture worker timeout'));},12000);
        texturePending={id,resolve,reject,timer,width:size.w,height:size.h};
        try{textureWorker.postMessage({id,bitmap,width:size.w,height:size.h},[bitmap]);}
        catch(error){closeTextureWorker(error);}
      });
    }catch(error){bitmap.close();throw error;}
  }
  function textureWorkTurn(name,valid){return LibreDisplayRuntime.getModule?.('performance')?.renderWorkTurn?.(name,{maxWaitMs:2000,valid})||Promise.resolve(valid());}
  function textureActivity(name,phase){LibreDisplayRuntime.getModule?.('performance')?.recordRenderActivity?.(name,phase);}
  function rasterTextureLayout(image,crop,size){
    const x=parseFloat(image.style.left)||0,y=parseFloat(image.style.top)||0,w=parseFloat(image.style.width),h=parseFloat(image.style.height);
    if(crop.x===0&&crop.y===0&&crop.w===size.w&&crop.h===size.h)return;
    image.style.left=(x+w*crop.x/size.w)+'px';image.style.top=(y+h*crop.y/size.h)+'px';
    image.style.width=(w*crop.w/size.w)+'px';image.style.height=(h*crop.h/size.h)+'px';
  }
  function boundTrimmedActor(source,bitmap,crop,size){
    const actor=source.parentElement;
    if(!actor?.classList.contains('at-bounded-motion')||actor.children.length!==1||(crop.x===0&&crop.y===0&&crop.w===size.w&&crop.h===size.h))return null;
    const properties=['left','top','width','height'],original=Object.fromEntries(properties.map(key=>[key,actor.style[key]]));
    const x=parseFloat(original.left)||0,y=parseFloat(original.top)||0;
    actor.style.left=(x+(parseFloat(bitmap.style.left)||0))+'px';actor.style.top=(y+(parseFloat(bitmap.style.top)||0))+'px';
    actor.style.width=bitmap.style.width;actor.style.height=bitmap.style.height;bitmap.style.left='0px';bitmap.style.top='0px';
    return {actor,original};
  }
  function restoreTrimmedActor(bound){if(bound)Object.assign(bound.actor.style,bound.original);}
  async function makeRasterTexture(sprite,size,valid,allowLocal){
    const cacheKey=sprite.url+'|'+size.w+'x'+size.h,cached=nativeTextureCache.get(cacheKey);
    if(cached){nativeTextureCache.delete(cacheKey);nativeTextureCache.set(cacheKey,cached);atlasStats.rasterCacheHits=(atlasStats.rasterCacheHits||0)+1;return valid()?{url:URL.createObjectURL(cached.texture.blob),crop:cached.texture.crop}:null;}
    if(texturePending)return null;
    if(!await textureWorkTurn('atmosphere-texture-decode',valid))return null;textureActivity('atmosphere-texture-decode','start');
    const source=document.createElement('img');source.decoding='async';try{source.src=rasterSourceAtSize(sprite,size.w,size.h);await source.decode();}finally{textureActivity('atmosphere-texture-decode','end');}
    await rasterIdle();if(!valid())return null;
    let texture=null;
    try{if(!await textureWorkTurn('atmosphere-texture-encode',valid))return null;textureActivity('atmosphere-texture-encode','start');texture=await workerTextureBlob(source,size,valid);}catch(_e){atlasStats.workerFailures=(atlasStats.workerFailures||0)+1;}finally{textureActivity('atmosphere-texture-encode','end');}
    if(!valid())return null;
    if(!texture&&allowLocal){
      const begin=performance.now(),canvas=document.createElement('canvas');canvas.width=size.w;canvas.height=size.h;
      try{
        const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)return null;
        ctx.drawImage(source,0,0,size.w,size.h);
        const blobPromise=new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
        LibreDisplayRuntime.getModule('performance')?.recordFrameWork?.('atmosphere-texture-paint',begin);
        const blob=await blobPromise;if(blob)texture={blob,crop:{x:0,y:0,w:size.w,h:size.h}};
      }finally{canvas.width=0;canvas.height=0;}
    }
    if(!texture||!valid())return null;
    nativeTextureCachePut(cacheKey,texture);return {url:URL.createObjectURL(texture.blob),crop:texture.crop};
  }
  function matrixScale(matrix){const [a,b,c,d]=matrix,aa=a*a+b*b,bb=c*c+d*d,ab=a*c+b*d;return Math.sqrt(Math.max(0,(aa+bb+Math.sqrt((aa-bb)**2+4*ab*ab))/2));}
  let textureQueue=Promise.resolve();
  function queuedRasterTexture(sprite,size,valid,allowLocal){
    const job=textureQueue.then(()=>valid()?makeRasterTexture(sprite,size,valid,allowLocal):null);
    textureQueue=job.catch(()=>{});return job;
  }
  function nativeRasterController(frame,scene,layers,festival=false){
    const allowLocal=!festival&&(scene.classList.contains('at-scene-fog')||scene.classList.contains('at-scene-visibility'));
    if(!allowLocal&&(textureWorkerUnavailable||typeof Worker!=='function'||typeof OffscreenCanvas!=='function'||typeof createImageBitmap!=='function'))return null;
    let generation=0,disposed=false,key='',urls=[],active=[],timer=0;
    const reset=()=>{for(const row of active){restoreTrimmedActor(row.bound);if(row.bitmap.isConnected)row.bitmap.replaceWith(row.source);}active=[];for(const url of urls)URL.revokeObjectURL(url);urls=[];frame.dataset.atlasRasterImages='0';frame.dataset.atlasRasterPixels='0';frame.dataset.atlasTrimmedPixels='0';};
    const refresh=()=>{
      if(disposed||!frame.isConnected||document.hidden)return;
      const scale=Math.max(1,Number(globalThis.devicePixelRatio)||1),signature=layers.map(l=>l.renderScale()*scale).join('|');
      if(signature===key||layers.some(l=>!l.renderScale()))return;key=signature;const revision=++generation;clearTimeout(timer);reset();
      const valid=()=>!disposed&&generation===revision&&frame.isConnected&&!document.hidden;
      const run=async()=>{
        const cache=new Map();let pixels=0,trimmedPixels=0;
        for(const l of layers)for(const row of l.rasters){
          if(!valid())return;
          const size=rasterSpriteSize(row.sprite,l.renderScale()*scale*row.scale);
          if(!size)continue;
          const cacheKey=row.sprite.url+'|'+size.w+'x'+size.h;let texture=cache.get(cacheKey);
          if(!texture){
            if(pixels+size.pixels>12*1024*1024||existingPixels+pixels+size.pixels>18*1024*1024)continue;
            try{await rasterIdle();if(!valid())return;texture=await queuedRasterTexture(row.sprite,size,valid,allowLocal);if(!texture)continue;if(!valid()){URL.revokeObjectURL(texture.url);return;}urls.push(texture.url);cache.set(cacheKey,texture);pixels+=size.pixels;}catch(_e){atlasStats.rasterFailures=(atlasStats.rasterFailures||0)+1;continue;}
          }
          try{
            const bitmap=row.source.cloneNode(false);rasterTextureLayout(bitmap,texture.crop,size);bitmap.src=texture.url;await bitmap.decode();
            if(!valid())return;if(!row.source.isConnected)continue;if(!await textureWorkTurn('atmosphere-texture-swap',valid)||!valid())return;if(!row.source.isConnected)continue;
            textureActivity('atmosphere-texture-swap','commit');const bound=boundTrimmedActor(row.source,bitmap,texture.crop,size);row.source.replaceWith(bitmap);trimmedPixels+=size.pixels-texture.crop.w*texture.crop.h;frame.dataset.atlasTrimmedPixels=String(trimmedPixels);active.push({source:row.source,bitmap,bound});frame.dataset.atlasRasterImages=String(active.length);frame.dataset.atlasRasterPixels=String(pixels);
            atlasStats.rasterSwaps=(atlasStats.rasterSwaps||0)+1;
          }catch(_e){atlasStats.rasterFailures=(atlasStats.rasterFailures||0)+1;}
        }
      };
      timer=setTimeout(()=>{timer=0;void run();},1000);
    };
    const visibility=()=>{if(!document.hidden){if(!key)refresh();}else{generation++;clearTimeout(timer);key='';}};
    document.addEventListener('visibilitychange',visibility);
    return {refresh,dispose(){disposed=true;generation++;clearTimeout(timer);document.removeEventListener('visibilitychange',visibility);reset();}};
  }
  function atlasLayer(plan,images,actors,festival=false){
    const layer=document.createElement('span'),space=document.createElement('span');
    layer.className=plan.cls+' at-raster-layer';space.className='at-raster-space';layer.appendChild(space);
    const [vx,vy,vw,vh]=plan.viewBox,rasters=[];if(festival)layer.style.aspectRatio=vw+' / '+vh;
    let fitKey='',renderScale=0;const fit=()=>{
      const style=getComputedStyle(layer),w=parseFloat(style.width)||layer.clientWidth,h=parseFloat(style.height)||layer.clientHeight,key=w+'x'+h;if(!w||!h||key===fitKey)return;fitKey=key;
      const k=Math.min(w/vw,h/vh),x=(w-vw*k)/2-vx*k,y=(h-vh*k)/2-vy*k;
      renderScale=k;space.style.transform='matrix('+[k,0,0,k,x,y].join(',')+')';
    };
    function append(parent,items,scale=1,rasterSafe=true){
      for(const item of items){
        if(item.kind==='image'){
          const image=document.createElement('img');image.className='at-raster-image';image.alt='';image.draggable=false;image.decoding='async';
          Object.assign(image.style,{left:item.x+'px',top:item.y+'px',width:item.w+'px',height:item.h+'px'});
          if(festival)image._ldSpriteUrl=item.url;else image.src=item.url;images.push(image);parent.appendChild(image);if(rasterSafe)rasters.push({source:image,sprite:item,scale});continue;
        }
        const wrapper=document.createElement('span');wrapper.className='at-raster-group';
        if(item.opacity!=='')wrapper.style.opacity=item.opacity;
        if(item.matrix.some((n,i)=>n!==[1,0,0,1,0,0][i]))wrapper.style.transform='matrix('+item.matrix.join(',')+')';
        parent.appendChild(wrapper);
        if(item.cls){
          const actor=document.createElement('span');actor.className=item.cls+' at-motion-actor';actor.style.cssText=item.style;
          wrapper.appendChild(actor);actors.push(actor);const translating=/^at-(?:drift|traverse|scud|ripple|heave|twinkle)$/.test(item.cls),magnification=festival?({'fe-burst':1.18,'fe-steam':1.65,'fe-lift':1.1,'fe-flame':1.04,'fe-flag':1.04,'fe-wing':1.01}[item.cls]||1):1;append(actor,item.children,scale*matrixScale(item.matrix)*magnification,rasterSafe&&(translating||festival));
          if(festival){
            const pivotY=item.cls==='fe-turn'?79:0;actor.style.transformOrigin='0 '+pivotY+'px';
            if(item.children.length===1&&item.children[0].kind==='image'){
              const sprite=item.children[0];Object.assign(actor.style,{left:sprite.x+'px',top:sprite.y+'px',width:sprite.w+'px',height:sprite.h+'px',transformOrigin:(-sprite.x)+'px '+(pivotY-sprite.y)+'px'});Object.assign(actor.firstElementChild.style,{left:'0px',top:'0px'});
            }
          }
          if(translating&&item.children.length===1&&item.children[0].kind==='image'){
            const sprite=item.children[0];actor.classList.add('at-bounded-motion');Object.assign(actor.style,{left:sprite.x+'px',top:sprite.y+'px',width:sprite.w+'px',height:sprite.h+'px'});const image=actor.firstElementChild;if(image)Object.assign(image.style,{left:'0px',top:'0px'});
          }
        }else append(wrapper,item.children,scale*matrixScale(item.matrix),rasterSafe);
      }
    }
    append(space,plan.children);
    return {layer,fit,rasters,renderScale:()=>renderScale};
  }
  async function compositeIllustration(frame,host,festival=false){
    if(!frame?.isConnected||!host.contains(frame)||frame.dataset.atlasState)return false;
    const scene=festival?frame:frame.querySelector('.at-scene');
    if(!scene||typeof DOMMatrix!=='function'||typeof XMLSerializer!=='function'||typeof ResizeObserver!=='function')return false;
    if(host.classList.contains('weather-fx-static')||host.classList.contains('weather-fx-pi-static')||document.hidden)return false;
    frame.dataset.atlasState='loading';
    const start=performance.now(),stats=festival?festivalStats:atlasStats,valid=()=>frame.isConnected&&host.contains(frame)&&!document.hidden,prefix=festival?'festival':'atmosphere';
    let observer=null,raster=null;const swaps=[];
    try{
      if(festival&&!await textureWorkTurn('festival-scene-plan',valid)){delete frame.dataset.atlasState;return false;}
      const plan=atlasPlan(scene,festival),images=[],actors=[],layers=plan.layers.map(layer=>atlasLayer(layer,images,actors,festival));
      if(festival){for(let i=0;i<images.length;i+=4){if(!valid()){delete frame.dataset.atlasState;return false;}await Promise.all(images.slice(i,i+4).map(img=>{img.src=img._ldSpriteUrl;delete img._ldSpriteUrl;return img.decode();}));if(i+4<images.length)await rasterIdle();}}
      else await Promise.all(images.map(img=>img.decode()));
      if(!valid()){delete frame.dataset.atlasState;return false;}
      if(!await textureWorkTurn(prefix+'-scene-commit',valid)||!valid()){delete frame.dataset.atlasState;return false;}
      textureActivity(prefix+'-scene-commit','commit');
      const originals=illustrationLayers(scene,festival);
      const sourceActors=originals.flatMap(node=>Array.from(node.querySelectorAll('g')).filter(actorClass)),times=sourceActors.map(node=>node.getAnimations?.()[0]?.currentTime);
      if(originals.length!==layers.length||sourceActors.length!==actors.length)throw new Error('Illustration changed during preparation');
      for(let i=0;i<layers.length;i++){originals[i].replaceWith(layers[i].layer);swaps.push([originals[i],layers[i].layer]);}
      for(const l of layers)l.fit();
      const animations=actors.map(actor=>actor.getAnimations?.()[0]);for(let i=0;i<animations.length;i++){if(animations[i]&&Number.isFinite(times[i]))animations[i].currentTime=times[i];if(festival&&animations[i])actors[i].classList.add('fe-motion-active');}
      raster=nativeRasterController(frame,scene,layers,festival);observer=new ResizeObserver(()=>{if(!frame.isConnected){observer.disconnect();raster?.dispose();return;}for(const l of layers)l.fit();raster?.refresh();});
      observer.observe(frame);raster?.refresh();
      frame._ldAtlasDispose=()=>{observer.disconnect();raster?.dispose();};
      frame.dataset.atlasState='ready';frame.dataset.atlasActors=String(plan.actors);frame.dataset.atlasImages=String(plan.images);frame.dataset.atlasSourceNodes=String(plan.nodes);
      stats.builds++;stats.actors=plan.actors;stats.images=plan.images;stats.sourceNodes=plan.nodes;stats.vectorNodes=frame.querySelectorAll('*').length;stats.lastBuildMs=+(performance.now()-start).toFixed(1);stats.lastError='';
      return true;
    }catch(error){
      observer?.disconnect();raster?.dispose();for(const [original,layer] of swaps)if(layer.isConnected)layer.replaceWith(original);frame.dataset.atlasState='fallback';stats.fallbacks++;stats.lastError=String(error?.message||error).slice(0,120);return false;
    }
  }
  const gpuScenes=new Map(),gpuChoices=new Map(),gpuMotionCache=new Map();
  let gpuTargetPixels=0;
  let gpuFrame=0,gpuReference=false,gpuForced=false,gpuBenchmarkLock=false,gpuBuildQueue=Promise.resolve();
  const identity=[1,0,0,1,0,0];
  function gpuMultiply(a,b){
    return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
  }
  function gpuTrackProgress(time,timing){
    const duration=Number(timing.duration)||0;
    if(!duration)return 0;
    const elapsed=Math.max(0,time-(Number(timing.delay)||0)),cycle=elapsed/duration,index=Math.floor(cycle);
    let p=cycle-index;
    if(timing.direction==='reverse'||timing.direction==='alternate'&&index%2===1||timing.direction==='alternate-reverse'&&index%2===0)p=1-p;
    return p;
  }
  function gpuTrackValue(track,time){
    if(!track.timing)return track.samples[0];
    const p=gpuTrackProgress(time,track.timing),samples=track.samples,n=samples.length-1;
    const offset=track.steps?Math.min(n,Math.floor(p*track.steps+1e-8)*n/track.steps):p*n,i=Math.floor(offset),f=offset-i,a=samples[i],b=samples[Math.min(n,i+1)];
    if(!f)return a;
    return a.map((v,j)=>v+(b[j]-v)*f);
  }
  function gpuComputedMotion(node){
    const cs=getComputedStyle(node),root=node.ownerSVGElement,local=node.getCTM(),base=root?.getCTM();
    if(!local||!base)throw new Error('Artwork motion geometry unavailable');
    const m=base.inverse().multiply(local);
    return [m.a,m.b,m.c,m.d,m.e,m.f,Number(cs.opacity)];
  }
  async function gpuMotionTrack(item,source,ref,valid){
    const animation=ref.getAnimations?.()[0],style=getComputedStyle(source),hidden=style.display==='none';
    if(hidden)return {samples:[[...identity,0]],hidden:true,scale:1};
    if(!animation)return {samples:[gpuComputedMotion(ref)],scale:matrixScale(gpuComputedMotion(ref))};
    const timing=animation.effect.getTiming(),steps=item.cls==='fe-hand'?60:0,n=steps?120:100,samples=[];
    const cs=getComputedStyle(ref),cacheKey=JSON.stringify([item.cls,ref.ownerSVGElement.getAttribute('viewBox'),timing.easing,animation.effect.getKeyframes(),cs.transformOrigin,...['--at-wind','--origin','--at-course','--at-flow','--at-speed','--start','--kick','--drop','--rise','--bank'].map(key=>cs.getPropertyValue(key))]);
    const cached=gpuMotionCache.get(cacheKey);
    if(cached){gpuMotionCache.delete(cacheKey);gpuMotionCache.set(cacheKey,cached);return {...cached,timing,source,epoch:0,offset:0};}
    if(!(Number(timing.duration)>0))throw new Error('Unsupported artwork animation timing');
    animation.pause();animation.effect.updateTiming({duration:1000,delay:0,endDelay:0,direction:'normal',iterations:1,iterationStart:0,fill:'both'});
    let scale=1;
    for(let i=0;i<=n;i++){
      if(i%20===0){await rasterIdle();if(!valid())throw new Error('Illustration changed');}
      animation.currentTime=i*1000/n;const sample=gpuComputedMotion(ref);
      if(!sample.every(Number.isFinite))throw new Error('Invalid artwork motion');
      samples.push(sample);scale=Math.max(scale,matrixScale(sample));
    }
    const template={samples,steps,scale};gpuMotionCache.set(cacheKey,template);while(gpuMotionCache.size>128)gpuMotionCache.delete(gpuMotionCache.keys().next().value);
    return {...template,timing,source,epoch:0,offset:0};
  }
  function gpuLayerGeometry(svg,scene,layer,dpr){
    const sr=scene.getBoundingClientRect(),r=svg.getBoundingClientRect(),css=getComputedStyle(svg),w=parseFloat(css.width),h=parseFloat(css.height),cw=scene.clientWidth,ch=scene.clientHeight,[vx,vy,vw,vh]=layer.viewBox;
    if(![sr.width,sr.height,r.width,r.height,w,h,cw,ch,vw,vh].every(v=>Number.isFinite(v)&&v>0))throw new Error('Illustration size unavailable');
    const sx=cw/sr.width,sy=ch/sr.height,k=Math.min(w/vw,h/vh),rx=r.width/w*sx*dpr,ry=r.height/h*sy*dpr;
    return {matrix:[k*rx,0,0,k*ry,(r.left-sr.left)*sx*dpr+((w-vw*k)/2-vx*k)*rx,(r.top-sr.top)*sy*dpr+((h-vh*k)/2-vy*k)*ry],opacity:Number(css.opacity)};
  }
  function gpuProgram(gl){
    function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw new Error('Artwork shader unavailable');}return s;}
    const vs=shader(gl.VERTEX_SHADER,'attribute vec2 p;attribute vec2 uv;uniform vec2 size;varying vec2 v;void main(){v=uv;gl_Position=vec4(p.x/size.x*2.0-1.0,1.0-p.y/size.y*2.0,0.0,1.0);}'),fs=shader(gl.FRAGMENT_SHADER,'precision mediump float;uniform sampler2D image;uniform float alpha;varying vec2 v;void main(){gl_FragColor=texture2D(image,v)*alpha;}'),program=gl.createProgram();
    gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);throw new Error('Artwork shader link failed');}
    return program;
  }
  function gpuRenderer(canvas,width,height){
    const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:true});
    if(!gl)throw new Error('Hardware WebGL unavailable');
    const limit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
    if(width>limit||height>limit||width*height>9*1024*1024)throw new Error('Artwork canvas exceeds native resolution budget');
    let program=null,buffer=null,disposed=false,draws=0;
    const textures=new Set(),targets=[],verts=new Float32Array(24);
    const dispose=()=>{if(disposed)return;disposed=true;for(const t of targets){gl.deleteFramebuffer(t.fbo);gpuTargetPixels-=width*height;}for(const t of textures)gl.deleteTexture(t);if(buffer)gl.deleteBuffer(buffer);if(program)gl.deleteProgram(program);canvas.width=1;canvas.height=1;};
    try{
      program=gpuProgram(gl);buffer=gl.createBuffer();gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,verts.byteLength,gl.DYNAMIC_DRAW);
      const p=gl.getAttribLocation(program,'p'),uv=gl.getAttribLocation(program,'uv'),alpha=gl.getUniformLocation(program,'alpha');
      gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,16,0);gl.enableVertexAttribArray(uv);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,16,8);
      gl.uniform2f(gl.getUniformLocation(program,'size'),width,height);gl.uniform1i(gl.getUniformLocation(program,'image'),0);gl.activeTexture(gl.TEXTURE0);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);gl.viewport(0,0,width,height);
      const texture=(source,w,h)=>{
        const t=gl.createTexture();if(!t)throw new Error('Artwork texture allocation failed');textures.add(t);gl.bindTexture(gl.TEXTURE_2D,t);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        if(source)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        if(gl.getError()!==gl.NO_ERROR)throw new Error('Artwork texture upload failed');return t;
      };
      function target(depth){
        if(depth>=3||width*height*(depth+1)>12*1024*1024)throw new Error('Artwork transparency budget exceeded');
        if(!targets[depth]){
          if(gpuTargetPixels+width*height>12*1024*1024)throw new Error('Combined artwork transparency budget exceeded');
          const tex=texture(null,width,height),fbo=gl.createFramebuffer();if(!fbo)throw new Error('Artwork blend target unavailable');
          targets[depth]={tex,fbo};gpuTargetPixels+=width*height;gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('Artwork blend target incomplete');
        }
        return targets[depth];
      }
      function quad(t,m,x,y,w,h,opacity,flip=false){
        if(opacity<=0)return;
        const x0=m[0]*x+m[2]*y+m[4],y0=m[1]*x+m[3]*y+m[5],ax=m[0]*w,ay=m[1]*w,bx=m[2]*h,by=m[3]*h;
        if(Math.max(x0,x0+ax,x0+bx,x0+ax+bx)<0||Math.min(x0,x0+ax,x0+bx,x0+ax+bx)>width||Math.max(y0,y0+ay,y0+by,y0+ay+by)<0||Math.min(y0,y0+ay,y0+by,y0+ay+by)>height)return;
        const top=flip?1:0,bottom=1-top;
        verts.set([x0,y0,0,top,x0+ax,y0+ay,1,top,x0+bx,y0+by,0,bottom,x0+bx,y0+by,0,bottom,x0+ax,y0+ay,1,top,x0+ax+bx,y0+ay+by,1,bottom]);
        gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1f(alpha,Math.max(0,Math.min(1,opacity)));gl.bufferSubData(gl.ARRAY_BUFFER,0,verts);gl.drawArrays(gl.TRIANGLES,0,6);draws++;
      }
      function blendGroup(opacity,depth,render){
        if(opacity<=0)return;
        if(opacity>=.9999){render(depth);return;}
        const t=target(depth);gl.bindFramebuffer(gl.FRAMEBUFFER,t.fbo);gl.clear(gl.COLOR_BUFFER_BIT);render(depth+1);
        gl.bindFramebuffer(gl.FRAMEBUFFER,depth?targets[depth-1].fbo:null);quad(t.tex,identity,0,0,width,height,opacity,true);
      }
      function branch(items,m,opacity,depth,now){
        for(const row of items){
          if(row.kind==='image'){quad(row.texture,m,row.x,row.y,row.w,row.h,opacity);continue;}
          if(row.track?.hidden)continue;
          let next=gpuMultiply(m,row.matrix),a=opacity*(row.opacity===''?1:Number(row.opacity));
          if(row.track){const track=row.track,v=gpuTrackValue(track,track.offset+now-track.epoch);next=gpuMultiply(next,v);a*=v[6];}
          if(a<=0)continue;
          if(row.children.length===1)branch(row.children,next,a,depth,now);
          else blendGroup(a,depth,d=>branch(row.children,next,1,d,now));
        }
      }
      return {gl,limit,texture,dispose,render(layers,now){if(disposed||gl.isContextLost())throw new Error('Artwork graphics context lost');draws=0;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.clear(gl.COLOR_BUFFER_BIT);for(const l of layers){if(l.children.length===1)branch(l.children,l.matrix,l.opacity,0,now);else blendGroup(l.opacity,0,d=>branch(l.children,l.matrix,1,d,now));}return draws;}};
    }catch(error){dispose();throw error;}
  }
  function gpuEligible(frame,host){
    return frame.isConnected&&host.contains(frame)&&!document.hidden&&!host.classList.contains('weather-fx-static')&&!host.classList.contains('weather-fx-pi-static')&&!document.documentElement.classList.contains('ld-pi3-static')&&!document.body.classList.contains('layout-editing')&&!(document.body.classList.contains('ld-weather-respect-reduced-motion')&&globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)&&LibreDisplayRuntime.getModule('bootstrap')?.managedPhysicalDisplay?.()===true;
  }
  function gpuSetMode(c,vector,now=performance.now()){
    if(c.vector===vector)return;
    if(!vector){
      for(const t of c.tracks)if(t.timing){const time=t.source.getAnimations?.()[0]?.currentTime;if(Number.isFinite(time))t.offset=time; t.epoch=now;}
      c.scene.classList.add('ld-gpu-ready');c.draws=c.renderer.render(c.layers,now);
    }else{
      c.scene.classList.remove('ld-gpu-ready');
      for(const t of c.tracks)if(t.timing){const a=t.source.getAnimations?.()[0];if(a)a.currentTime=t.offset+(c.pausedAt||now)-t.epoch;}
    }
    c.vector=vector;c.frame.dataset.atlasState=vector?'vector-reference':'webgl';
  }
  function gpuPause(c,root){
    return document.hidden||root.contains('ld-bench-pause-css-motion')||root.contains('ld-bench-no-overlay')||root.contains('ld-bench-minimal')||(c.festival?(root.contains('ld-bench-no-holiday')||root.contains('ld-bench-no-holiday-illustration')):(root.contains('ld-bench-no-illustration')||c.frame.classList.contains('at-warning')&&root.contains('ld-bench-no-hazard')));
  }
  function gpuTick(now){
    gpuFrame=0;const root=document.documentElement.classList;
    for(const c of gpuScenes.values()){
      if(!c.frame.isConnected||!c.host.contains(c.frame)){c.dispose();continue;}
      if(!document.hidden&&now-(c.lastEligibility||0)>=1000){c.lastEligibility=now;if(!gpuEligible(c.frame,c.host)){c.dispose();continue;}}
      if(c.vector||!c.animated||gpuPause(c,root)){if(!c.pausedAt)c.pausedAt=now;continue;}
      if(c.pausedAt){for(const t of c.tracks)t.epoch+=now-c.pausedAt;c.pausedAt=0;}
      if(now-c.last<1000/30-2)continue;c.last=now;
      try{c.draws=c.renderer.render(c.layers,now);}catch(error){c.fail(error);}
    }
    if(gpuScenes.size)gpuFrame=requestAnimationFrame(gpuTick);
  }
  function setIllustrationReferenceMode(enabled){
    gpuReference=!!enabled;
    for(const c of gpuScenes.values())try{const vector=gpuReference||(!gpuForced&&gpuChoices.get(c.key)==='vector');if(c.vector!==vector){gpuSetMode(c,vector);c.pausedAt=0;}}catch(error){c.fail(error);}
  }
  function setIllustrationGpuBenchmark(enabled){gpuBenchmarkLock=!!enabled;gpuForced=false;setIllustrationReferenceMode(false);}
  function setIllustrationComparisonStage(key){gpuForced=key==='webglArt';setIllustrationReferenceMode(key==='vectorArt');}
  function illustrationModeSnapshot(){return Array.from(gpuScenes.values(),c=>({kind:c.festival?'holiday':'atmosphere',key:c.key,mode:c.vector?'vector':'webgl'}));}
  function gpuMetrics(c){return c?{renderer:c.vector?'vector':'webgl',canvasPixels:c.width*c.height,texturePixels:c.pixels,textures:c.textureCount,draws:c.draws,selection:gpuChoices.get(c.key)||'pending',comparison:c.comparison||{}}:{};}
  let gpuComparing=false;
  async function selectGpuRenderer(c){
    if(gpuChoices.has(c.key)||gpuScenes.get(c.frame)!==c)return;
    if(gpuComparing||gpuReference||gpuBenchmarkLock||document.documentElement.classList.contains('ld-performance-benchmark-active')){setTimeout(()=>void selectGpuRenderer(c),5000);return;}
    gpuComparing=true;
    const valid=()=>gpuScenes.get(c.frame)===c&&!document.hidden&&!document.body.classList.contains('settings-open')&&!gpuBenchmarkLock&&!gpuReference&&!document.documentElement.classList.contains('ld-performance-benchmark-active')&&gpuEligible(c.frame,c.host);
    const sample=()=>new Promise(resolve=>{let start=0,last=0,count=0,stalls=0;function tick(now){if(!valid()){resolve(null);return;}if(!start){start=last=now;}else{count++;if(now-last>=80)stalls++;last=now;}if(now-start>=3500)resolve({fps:count*1000/(now-start),stalls});else requestAnimationFrame(tick);}requestAnimationFrame(tick);});
    try{
      if(!valid())return;
      gpuSetMode(c,false);await new Promise(r=>setTimeout(r,500));if(!valid())return;const gpu=await sample();if(!gpu||!valid())return;
      gpuSetMode(c,true);await new Promise(r=>setTimeout(r,500));if(!valid())return;
      const vector=await sample();if(!vector||!valid())return;
      c.pausedAt=0;gpuSetMode(c,false);await new Promise(r=>setTimeout(r,500));if(!valid())return;const repeat=await sample();if(!repeat||!valid())return;
      const referenceFps=Math.max(gpu.fps,repeat.fps),referenceStalls=Math.min(gpu.stalls,repeat.stalls);
      const preferVector=vector.fps>referenceFps*1.12&&vector.stalls<=referenceStalls||vector.stalls+2<referenceStalls&&vector.fps>=referenceFps*.95;
      c.comparison={webglFps:+((gpu.fps+repeat.fps)/2).toFixed(1),vectorFps:+vector.fps.toFixed(1),webglStalls:gpu.stalls+repeat.stalls,vectorStalls:vector.stalls};gpuChoices.set(c.key,preferVector?'vector':'webgl');while(gpuChoices.size>64)gpuChoices.delete(gpuChoices.keys().next().value);
    }catch(error){c.fail(error);}
    finally{gpuComparing=false;if(gpuScenes.get(c.frame)===c)try{c.pausedAt=0;gpuSetMode(c,gpuReference||(!gpuForced&&gpuChoices.get(c.key)==='vector'));if(!gpuChoices.has(c.key))setTimeout(()=>void selectGpuRenderer(c),5000);}catch(error){c.fail(error);}}
  }
  async function gpuIllustration(frame,host,festival=false){
    if(frame.dataset.atlasState||!gpuEligible(frame,host))return false;
    const scene=festival?frame:frame.querySelector('.at-scene');if(!scene)return false;
    const originals=illustrationLayers(scene,festival),stats=festival?festivalStats:atlasStats,prefix=festival?'festival':'atmosphere',start=performance.now();
    const canvas=document.createElement('canvas'),refs=document.createElement('span');let renderer=null,observer=null,disposed=false,c=null;
    const valid=()=>!disposed&&!gpuBenchmarkLock&&gpuEligible(frame,host)&&frame.dataset.atlasState==='loading-webgl';
    frame.dataset.atlasState='loading-webgl';
    function dispose(restore=true){
      if(disposed)return;disposed=true;observer?.disconnect();gpuScenes.delete(frame);refs.remove();
      if(restore&&c&&!c.vector)try{gpuSetMode(c,true);}catch{}
      scene.classList.remove('ld-gpu-ready');for(const svg of originals)svg.classList.remove('ld-gpu-vector');canvas.remove();renderer?.dispose();
      for(const key of ['atlasActors','atlasImages','atlasSourceNodes','atlasRasterImages','atlasRasterPixels'])delete frame.dataset[key];
      delete frame.dataset.atlasState;if(frame._ldAtlasDispose===dispose)delete frame._ldAtlasDispose;
    }
    function fail(error){dispose();frame.dataset.atlasState='fallback';stats.fallbacks++;stats.lastError=String(error?.message||error).slice(0,120);}
    frame._ldAtlasDispose=dispose;
    try{
      if(!await textureWorkTurn(prefix+'-gpu-plan',valid)||!valid()){dispose();return false;}
      textureActivity(prefix+'-gpu-plan','commit');const plan=atlasPlan(scene,festival),dpr=Math.max(1,Number(globalThis.devicePixelRatio)||1),cw=scene.clientWidth,ch=scene.clientHeight,width=Math.ceil(cw*dpr),height=Math.ceil(ch*dpr);
      if(!width||!height||originals.length!==plan.layers.length)throw new Error('Illustration size unavailable');
      if(gpuScenes.size>=3||Array.from(gpuScenes.values()).reduce((n,c)=>n+c.width*c.height,0)+width*height>12*1024*1024)throw new Error('Combined artwork canvas budget exceeded');
      const existingPixels=Array.from(gpuScenes.values()).reduce((n,c)=>n+c.pixels,0);
      canvas.className='ld-illustration-gpu';canvas.width=width;canvas.height=height;canvas.setAttribute('aria-hidden','true');renderer=gpuRenderer(canvas,width,height);
      refs.className='ld-gpu-motion-reference';scene.appendChild(refs);
      let pixels=0,textureCount=0,actorIndex=0;const cache=new Map(),tracks=[],sourceActors=originals.flatMap(svg=>Array.from(svg.querySelectorAll('g')).filter(actorClass));
      async function prepare(items,scale,referenceSvg){
        const out=[];
        for(const item of items){
          if(!valid())throw new Error('Illustration changed');
          if(item.kind==='image'){
            const size=rasterSpriteSize(item,scale);if(!size||size.w>renderer.limit||size.h>renderer.limit)throw new Error('Native artwork texture exceeds budget');
            const key=item.url+'|'+size.w+'x'+size.h;let tex=cache.get(key);
            if(!tex){
              if(pixels+size.pixels>12*1024*1024||existingPixels+pixels+size.pixels>18*1024*1024)throw new Error('Artwork texture memory budget exceeded');
              if(!await textureWorkTurn(prefix+'-gpu-texture',valid)||!valid())throw new Error('Illustration changed');
              const img=document.createElement('img');img.decoding='async';img.src=rasterSourceAtSize(item,size.w,size.h);await img.decode();await rasterIdle();if(!valid())throw new Error('Illustration changed');
              textureActivity(prefix+'-gpu-texture','commit');tex=renderer.texture(img,size.w,size.h);cache.set(key,tex);pixels+=size.pixels;textureCount++;
            }
            out.push({...item,texture:tex});continue;
          }
          let track=null;
          if(item.cls){
            const source=sourceActors[actorIndex++];if(!source||actorClass(source)!==item.cls)throw new Error('Artwork actor mismatch');
            const ref=document.createElementNS(vectorNS,'g');ref.setAttribute('class',item.cls);ref.style.cssText=item.style;referenceSvg.appendChild(ref);
            track=await gpuMotionTrack(item,source,ref,valid);ref.remove();tracks.push(track);
          }
          out.push({...item,track,children:await prepare(item.children,scale*matrixScale(item.matrix)*(track?.scale||1),referenceSvg)});
        }
        return out;
      }
      const layers=[];
      for(let i=0;i<plan.layers.length;i++){
        const layer=plan.layers[i],geometry=gpuLayerGeometry(originals[i],scene,layer,dpr),referenceSvg=document.createElementNS(vectorNS,'svg');
        referenceSvg.setAttribute('viewBox',layer.viewBox.join(' '));Object.assign(referenceSvg.style,{width:layer.viewBox[2]+'px',height:layer.viewBox[3]+'px'});refs.appendChild(referenceSvg);
        layers.push({...geometry,children:await prepare(layer.children,matrixScale(geometry.matrix),referenceSvg)});referenceSvg.remove();
      }
      if(actorIndex!==sourceActors.length||!valid()||scene.clientWidth!==cw||scene.clientHeight!==ch)throw new Error('Illustration changed during preparation');
      refs.remove();const key=prefix+':'+(festival?(frame.closest('.holiday-overlay')?.dataset.holiday||'')+':':'')+scene.className+':'+width+'x'+height;
      c={frame,host,scene,festival,renderer,layers,tracks,key,width,height,pixels,textureCount,animated:tracks.some(t=>!!t.timing),draws:0,last:0,vector:true,pausedAt:0,dispose,fail};
      if(!await textureWorkTurn(prefix+'-gpu-commit',valid)||disposed||!gpuEligible(frame,host))throw new Error('Illustration changed');
      textureActivity(prefix+'-gpu-commit','commit');gpuScenes.set(frame,c);for(const svg of originals)svg.classList.add('ld-gpu-vector');scene.insertBefore(canvas,originals[0]);
      gpuSetMode(c,gpuReference||(!gpuForced&&gpuChoices.get(key)==='vector'));
      if(c.vector)frame.dataset.atlasState='vector-reference';
      canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();if(!disposed)fail(new Error('Artwork graphics context lost'));},{once:true});
      observer=new ResizeObserver(()=>{if(!disposed&&(scene.clientWidth!==cw||scene.clientHeight!==ch||Math.max(1,Number(globalThis.devicePixelRatio)||1)!==dpr)){dispose();queueGpuIllustration(frame,host,festival);}});observer.observe(scene);
      Object.assign(frame.dataset,{atlasActors:String(plan.actors),atlasImages:String(plan.images),atlasSourceNodes:String(plan.nodes),atlasRasterImages:String(textureCount),atlasRasterPixels:String(pixels)});
      stats.builds++;stats.actors=plan.actors;stats.images=plan.images;stats.sourceNodes=plan.nodes;stats.lastBuildMs=+(performance.now()-start).toFixed(1);stats.lastError='';
      if(!gpuFrame)gpuFrame=requestAnimationFrame(gpuTick);
      setTimeout(()=>{if(gpuScenes.get(frame)===c&&!gpuChoices.has(key))void selectGpuRenderer(c);},2000);
      return true;
    }catch(error){if(!disposed){if(!valid())dispose();else fail(error);}return false;}
  }
  function queueGpuIllustration(frame,host,festival){
    if(!gpuEligible(frame,host)||frame.dataset.atlasState||frame._ldGpuQueued||document.documentElement.classList.contains('ld-performance-benchmark-active')||gpuBenchmarkLock)return;
    frame._ldGpuQueued=true;const job=gpuBuildQueue.then(async()=>{
      frame._ldGpuQueued=false;if(!gpuEligible(frame,host)||frame.dataset.atlasState||gpuBenchmarkLock)return;
      const ok=await gpuIllustration(frame,host,festival);
      if(!ok&&!festival&&gpuEligible(frame,host)&&frame.dataset.atlasState==='fallback'){delete frame.dataset.atlasState;await compositeIllustration(frame,host,false);}
    });gpuBuildQueue=job.catch(()=>{});
  }
  function illustrationTelemetry(){
    const frame=document.querySelector('#weather-effects-overlay .at-frame');
    return {...atlasStats,gpu:gpuMetrics(gpuScenes.get(frame)),state:frame?.dataset?.atlasState||'vector',cacheEntries:atlasCache.size,spriteCacheEntries:spriteCache.size,spriteCacheBytes,spriteReuses:atlasStats.spriteReuses||0,nativeTextureEntries:nativeTextureCache.size,nativeTextureBytes,activeActors:Number(frame?.dataset?.atlasActors||0),activeImages:Number(frame?.dataset?.atlasImages||0),activeRasterImages:Number(frame?.dataset?.atlasRasterImages||0),activeRasterPixels:Number(frame?.dataset?.atlasRasterPixels||0),activeTrimmedPixels:Number(frame?.dataset?.atlasTrimmedPixels||0)};
  }
  function scheduleFestivalCompositors(host){
    if(document.hidden||!LibreDisplayRuntime.getModule('performance')?.frontendCapabilities?.()?.pi4Class)return;
    for(const frame of host.querySelectorAll('.holiday-art .festival'))if(!frame.dataset.atlasState&&!frame._ldAtlasQueued){
      frame._ldAtlasQueued=true;requestAnimationFrame(()=>{frame._ldAtlasQueued=false;if(frame.isConnected)void queueGpuIllustration(frame,host,true);});
    }
  }
  function disposeFestivalCompositors(host,retained=new Set()){
    for(const overlay of host.querySelectorAll('.holiday-overlay'))if(!retained.has(overlay))for(const frame of overlay.querySelectorAll('.festival'))frame._ldAtlasDispose?.();
  }
  function festivalTelemetry(){
    const host=document.getElementById('weather-effects-overlay');
    return {...festivalStats,scenes:Array.from(host?.querySelectorAll('.holiday-overlay')||[]).map(overlay=>{
      const frame=overlay.querySelector('.festival'),d=frame?.dataset||{};
      return {key:overlay.dataset.holiday||'',gpu:gpuMetrics(gpuScenes.get(frame)),state:d.atlasState||(frame?'vector':'original'),actors:Number(d.atlasActors||0),images:Number(d.atlasImages||0),sourceNodes:Number(d.atlasSourceNodes||0),rasterImages:Number(d.atlasRasterImages||0),rasterPixels:Number(d.atlasRasterPixels||0)};
    }),hazard:!!host?.querySelector('.weather-fx-hazard,.at-frame.at-warning')};
  }
  function scheduleCompositedIllustration(frame,host){
    const caps=LibreDisplayRuntime.getModule('performance')?.frontendCapabilities?.();
    if(!caps?.pi4Class)return;
    requestAnimationFrame(()=>{if(frame.isConnected)queueGpuIllustration(frame,host,false);});
  }
  function appendIllustration(frag,host,condition,source,data,wind,world,lite,day,allowed,retained=null){
    host.classList.remove('at-branched','at-dry-heat');
    const first=world.hazards?.[0],hazard=first?.subtype||first?.key||'';
    host.classList.toggle('at-night',!day);
    host.classList.toggle('at-no-lightning',source.weatherEffectLightning===false||source.weatherLightningStreaks===false||Number(source.weatherLightningBolts)===0);
    if(!source.weatherAnimationsEnabled||!source.weatherFullscreenEffects||source.weatherIllustrations===false||(!hazard&&!allowed)){host.querySelector('.at-frame')?._ldAtlasDispose?.();return;}
    const {lunarPhaseDetails,moonIlluminatedPath}=LibreDisplayRuntime.getModule('weather');
    const moon=day||hazard||!['clear','partly'].includes(condition)?null:lunarPhaseDetails(data?.current?.time,data?.latitude??source.lat??0,data?.utc_offset_seconds);
    const moonPath=moon?moonIlluminatedPath(moon):'';
    const artwork=art({condition,day,moonPath,lit:moon?.illumination??0,dusk:day?0:twilight(data),warmth:day?sunlight(data):0,cover:data?.current?.cloud_cover,...weatherSurface(data?.current),code:Number(data?.current?.weather_code),source,hazard,lite,holiday:!!world.holidayKeys?.length,wind:{...wind,fast:weatherWindKmh(data)>=30}});
    if(!artwork){host.querySelector('.at-frame')?._ldAtlasDispose?.();return;}
    const old=retained?host.querySelector('.at-frame'):null;
    if(old?._ldArtwork===artwork&&old.classList.contains('at-warning')===!!hazard){retained.add(old);if(!old.dataset.atlasState)scheduleCompositedIllustration(old,host);}
    else{
      old?._ldAtlasDispose?.();
      const frame=document.createElement('span');frame.className='at-frame'+(hazard?' at-warning':'');frame._ldArtwork=artwork;
      frame.innerHTML=artwork;frag.appendChild(frame);scheduleCompositedIllustration(frame,host);
    }
    host.classList.toggle('at-branched',artwork.includes('at-arc'));
    host.classList.toggle('at-dry-heat',hazard==='heat');
    return source.weatherEffectClouds!==false&&Number(source.weatherCloudDensity??100)>0&&Number(source.weatherCloudOpacity??100)>0&&(artwork.includes('class="at-scud"')||artwork.includes('class="at-traverse"')||artwork.includes('url(#at-cell)'));
  }
  const flightPaths={
    bank:[[0,-12,2,0],[0.22,21,-3,-4],[0.41,45,-6,1],[0.52,50,-5,6],[0.61,57,3,10],[0.72,72,5,-4],[0.9,100,-3,-5],[1,119,-4,0]],
    bound:[[0,-10,2,-5],[0.12,6,-2,-4],[0.23,19,3,6],[0.35,34,-3,-6],[0.49,51,1,4],[0.6,68,-2,-6],[0.73,83,4,4],[0.91,107,0,-2],[1,119,-2,0]],
    sally:[[0,-10,3,0],[0.23,24,2,-2],[0.4,46,-6,-9],[0.49,52,-5,6],[0.59,58,1,10],[0.71,77,4,-1],[0.84,96,-2,-5],[1,120,1,1]],
    skim:[[0,-10,-3,3],[0.27,26,6,6],[0.52,58,7,0],[0.7,84,5,-3],[0.83,98,6,1],[1,118,-2,-5]],
    arc:[[0,-12,1,0],[0.17,12,0,-1],[0.46,51,-5,-2],[0.63,72,-4,2],[0.81,95,1,3],[1,120,0,0]],
    hunt:[[0,-10,-3,0],[0.31,32,-2,2],[0.48,49,3,10],[0.58,61,11,7],[0.65,70,12,-1],[0.79,88,4,-8],[1,120,-1,0]],
    float:[[0,-10,1,0],[0.32,33,-3,-1],[0.53,63,0,2],[0.75,89,2,0],[1,120,-2,-2]]
  };
  const speciesRoutes={
    'american-kestrel':'bank',
    'indigo-bunting':'bound',
    'carolina-wren':'bound',
    'rose-breasted-grosbeak':'arc',
    'vermilion-flycatcher':'sally',
    'saffron-finch':'bound',
    'european-bee-eater':'sally',
    'eurasian-jay':'arc',
    'half-collared-kingfisher':'skim',
    'southern-carmine-bee-eater':'sally',
    'black-naped-oriole':'arc',
    'asian-koel':'arc',
    'rainbow-bee-eater':'sally',
    'spotted-pardalote':'bound',
    'northern-saw-whet-owl':'hunt',
    'great-gray-owl':'float',
    'ferruginous-pygmy-owl':'hunt',
    'boreal-owl':'float',
    'african-wood-owl':'float',
    'brown-boobook':'hunt',
    'rufous-owl':'float',
    'morepork':'hunt'
  };
  function flightRoute(name,index,owl){
    if(speciesRoutes[name])return speciesRoutes[name];
    if(owl)return /burrowing|little-owl/.test(name)?'':/barn|short-eared|snowy/.test(name)?'hunt':'float';
    if(/swallow|swift|martin|flycatcher|nighthawk/.test(name))return 'sally';
    if(/kingfisher|tern|gull|pelican/.test(name))return 'skim';
    if(/finch|woodpecker|flicker|titmouse|chickadee|sparrow/.test(name))return 'bound';
    if(/hawk|falcon|kite|osprey/.test(name))return index%2?'arc':'bank';
    return '';
  }

function crystalMotionFrames(p,w,h){
  const margin=Math.max(32,p.size+4),span=w+2*margin,travel=h+2*margin,duration=travel/Math.max(1,p.vy),phase=Math.max(0,Math.min(1,(p.y+margin)/travel)),origin=p.x-p.vx*phase*duration,wrap=x=>((x+margin)%span+span)%span-margin,point=t=>origin+p.vx*t+1.25*(Math.cos(p.phase)-Math.cos(p.phase+1.6*t)),frames=[],steps=Math.max(8,Math.ceil(duration*2)),make=(f,x)=>({offset:f,transform:'translate3d('+x.toFixed(3)+'px,'+(-margin+f*travel).toFixed(3)+'px,0)'});
  let oldRaw=point(0),oldX=wrap(oldRaw);
  frames.push(make(0,oldX));
  for(let i=1;i<=steps;i++){
    const f=i/steps,raw=point(f*duration),x=wrap(raw),delta=raw-oldRaw;
    if(Math.abs(x-oldX)>span/2&&Math.abs(delta)>1e-6){
      const edge=delta>0?w+margin:-margin,cross=(i-1+Math.max(0,Math.min(1,(edge-oldX)/delta)))/steps;
      frames.push(make(cross,edge),make(cross,edge+(delta>0?-span:span)));
    }
    frames.push(make(f,x));oldRaw=raw;oldX=x;
  }
  return {frames,duration:duration*1000,delay:-phase*duration*1000};
}
const fogTextureCache=new Map();
function cachedFogTexture(key,build){
  if(fogTextureCache.has(key)){const value=fogTextureCache.get(key);fogTextureCache.delete(key);fogTextureCache.set(key,value);return value;}
  try{const value=build();if(!value)return '';fogTextureCache.set(key,value);while(fogTextureCache.size>8)fogTextureCache.delete(fogTextureCache.keys().next().value);return value;}catch(_e){return '';}
}
function fogBankTexture(even){
  return cachedFogTexture('bank-'+Number(even),()=>{
    const canvas=document.createElement('canvas'),w=512,h=192;canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)return '';
    const cx=even?.70:.28,cy=even?.48:.50,rx=Math.max(cx,1-cx)*Math.SQRT2,ry=Math.max(cy,1-cy)*Math.SQRT2;
    ctx.scale(w*rx,h*ry);ctx.translate(cx/rx,cy/ry);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    const stops=even?[[0,'rgba(239,246,248,.42)'],[.38,'rgba(204,218,224,.28)'],[.62,'rgba(177,194,201,.13)'],[.80,'transparent']]:[[0,'rgba(248,251,252,.46)'],[.34,'rgba(225,234,238,.30)'],[.58,'rgba(196,210,217,.16)'],[.76,'transparent']];
    for(const [at,color] of stops)g.addColorStop(at,color);
    g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(-cx/rx,-cy/ry,1/rx,1/ry);return canvas.toDataURL('image/png');
  });
}
function fogHorizonPixels(height,alpha){
  const h=Math.max(1,Math.round(height)),pad=72,n=h+pad*2,source=new Float32Array(h*4),out=new Uint8ClampedArray(n*4),stops=[[0,0,0,0,0],[.42,229,238,241,alpha],[.72,214,226,230,alpha*1.2],[1,0,0,0,0]];
  for(let y=0;y<h;y++){const t=(y+.5)/h;let i=0;while(i<stops.length-2&&t>stops[i+1][0])i++;const a=stops[i],b=stops[i+1],f=(t-a[0])/(b[0]-a[0]),opacity=a[4]+(b[4]-a[4])*f;for(let c=0;c<3;c++)source[y*4+c]=a[c+1]*a[4]*(1-f)+b[c+1]*b[4]*f;source[y*4+3]=opacity;}
  const weights=Array.from({length:pad*2+1},(_,i)=>Math.exp(-.5*((i-pad)/24)**2)),sum=weights.reduce((a,b)=>a+b,0);
  for(let y=0;y<n;y++){let r=0,g=0,b=0,a=0;for(let d=-pad;d<=pad;d++){const sy=y-pad+d;if(sy<0||sy>=h)continue;const k=weights[d+pad]/sum,i=sy*4;r+=source[i]*k;g+=source[i+1]*k;b+=source[i+2]*k;a+=source[i+3]*k;}const i=y*4;if(a>1e-6){out[i]=r/a;out[i+1]=g/a;out[i+2]=b/a;out[i+3]=a*255;}}
  return {pixels:out,height:n,pad};
}
function fogHorizonTexture(height,alpha){
  const h=Math.max(1,Math.min(2400,Math.round(height)));
  return cachedFogTexture('horizon-'+h+'-'+alpha.toFixed(4),()=>{
    const row=fogHorizonPixels(h,alpha),canvas=document.createElement('canvas');canvas.width=1;canvas.height=row.height;
    const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)return '';
    const image=ctx.createImageData(1,row.height);image.data.set(row.pixels);ctx.putImageData(image,0,0);return canvas.toDataURL('image/png');
  });
}
function retainMatchingWildlife(host,frag,retained){
  if(!LibreDisplayRuntime.getModule('performance')?.frontendCapabilities?.().pi4Class||!frag.querySelectorAll)return;
  const old=new Map(Array.from(host.querySelectorAll('[data-wildlife-actor]')).map(n=>[n.dataset.wildlifeActor,n]));
  for(const node of Array.from(frag.querySelectorAll('[data-wildlife-actor]'))){
    const previous=old.get(node.dataset.wildlifeActor);
    if(!previous||node.className!==previous.className||node.getAttribute('style')!==previous.getAttribute('style')||node.innerHTML!==previous.innerHTML)continue;
    const props=['species','flight','piSingleTimeline','piMotionDurationMs','piMotionScale','piMotionMorph','piMotionPhase','halloweenSource','batVariant'];
    if(props.some(k=>node.dataset[k]!==previous.dataset[k]))continue;
    if(previous.dataset.piSingleTimeline==='1'&&previous._ldPiSingleTimelineAnimation?.playState!=='running')continue;
    retained.add(previous);node.remove();
  }
}
function createCrystalLayer(particles,w,h){
  const layer=document.createElement('span');layer.className='weather-fx-sparse-crystals';layer.setAttribute('aria-hidden','true');
  const actors=[];
  try{
    for(const p of particles){
      const node=document.createElement('span'),r=p.size+1,diam=2*r;node.className='weather-fx-sparse-crystal';node.style.width=diam+'px';node.style.height=diam+'px';node.style.marginLeft=-r+'px';node.style.marginTop=-r+'px';node.style.opacity=String(p.alpha);
      node.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+[-r,-r,diam,diam].join(' ')+'" width="'+diam+'" height="'+diam+'"><path d="M'+(-p.size)+' 0H'+p.size+'M0 '+(-p.size)+'V'+p.size+'" fill="none" stroke="rgba(220,244,255,.88)" stroke-width=".8"/></svg>';
      layer.appendChild(node);const track=crystalMotionFrames(p,w,h);
      if(typeof node.animate!=='function')throw new Error('Animation unavailable');
      const animation=node.animate(track.frames,{duration:track.duration,delay:track.delay,iterations:Infinity,easing:'linear'});actors.push({node,p,animation});
    }
  }catch(_e){for(const a of actors)try{a.animation.cancel();}catch(_e){}return null;}
  return {layer,actors};
}
  return {flightPaths,flightRoute,art,setIllustrationReferenceMode,setIllustrationGpuBenchmark,setIllustrationComparisonStage,illustrationModeSnapshot,sunlight,twilight,weatherWindKmh,weatherSurface,appendIllustration,illustrationTelemetry,compositeIllustration,scheduleFestivalCompositors,disposeFestivalCompositors,festivalTelemetry,crystalMotionFrames,createCrystalLayer,fogBankTexture,fogHorizonTexture,fogHorizonPixels,retainMatchingWildlife};
}
LibreDisplayRuntime.exposeModule('atmosphere',createAtmosphere(),{},{globals:false});
