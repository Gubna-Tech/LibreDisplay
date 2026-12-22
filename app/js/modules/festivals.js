function createFestivalScenes(){
  const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
  function paint(color){
    return /^#[0-9a-f]{8}$/i.test(color)?`fill="${color.slice(0,7)}" fill-opacity="${(parseInt(color.slice(7),16)/255).toFixed(3)}"`:`fill="${color}"`;
  }
  const p=(d,f,s='none',w=1)=>`<path d="${d}" ${paint(f)} stroke="${s}" stroke-width="${w}"/>`;
  const line=(d,s,w=2)=>p(d,'none',s,w);
  const oval=(x,y,rx,ry,f)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" ${paint(f)}/>`;
  const dot=(x,y,r,f)=>oval(x,y,r,r,f);
  const box=(x,y,w,h,f,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" ${paint(f)} rx="${r}"/>`;
  const g=(x,y,art,scale=1,angle=0)=>`<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${art}</g>`;
  const anim=(name,art,delay=0)=>`<g class="fe-${name}" style="animation-delay:-${delay}s">${art}</g>`;
  const svg=(name,w,h,art)=>`<svg class="fe-${name}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${art}</svg>`;
  const ivory='#fff2cd',gold='#f8bc55',ink='#142337',red='#c63446',blue='#244776',leaf='#215650';
  function star(x,y,r,color=ivory,n=5,inner=.45){
   return g(x,y,p('M'+repeat(2*n,i=>{const a=i*Math.PI/n,k=i%2?inner:1;return [+(Math.sin(a)*k).toFixed(3),+(-Math.cos(a)*k).toFixed(3)].join(',')+' ';})+'Z',color),r);
  }
  function glow(x,y,r,color){
   return repeat(4,i=>`<g opacity="${[.07,.1,.15,.24][i]}">${dot(x,y,r*(1-i*.235),color)}</g>`);
  }
  function bloom(x,y,size,color,core=gold,n=9){
   const petals=(rx,ry,offset,f)=>p(repeat(n,i=>{
    const t=i*2*Math.PI/n,u=Math.sin(t),v=-Math.cos(t),arc='a'+rx+' '+ry+' '+(360*i/n)+' 1 1 ';
    return 'M'+(u*(offset-ry)).toFixed(2)+' '+(v*(offset-ry)).toFixed(2)+arc+(2*ry*u).toFixed(2)+' '+(2*ry*v).toFixed(2)+arc+(-2*ry*u).toFixed(2)+' '+(-2*ry*v).toFixed(2)+'Z';}),f);
   return g(x,y,petals(5,8,9,color)+petals(2,5,6,'#ffffff48')+dot(0,0,6,core)+dot(-2,-2,2,ivory),size);
  }
  function clouds(color){
   return repeat(5,i=>g(100+i*346,150+(i*57)%95,p('M-125 0Q-104 -21 -70 -18Q-50 -52 -17 -42C4 -105 74 -69 78 -24Q110 -32 140 0Z',color),.6+(i%3)*.25));
  }
  function hills(a,b,c){
   return p('M0 120Q150 60 390 180T820 184T1260 150T1600 166V360H0Z',a)+p('M0 210Q220 280 530 190T1080 203T1600 182V360H0Z',b)+p('M0 247Q320 204 715 273T1290 229T1600 252V360H0Z',c);
  }
  function tree(x,y,k,a,b){
   return g(x,y,p('M-10 0L-5 -115H6L12 0Z','#603635')+oval(0,-98,53,60,a)+oval(-32,-89,36,37,a)+oval(26,-80,35,31,a)+oval(-13,-124,36,34,b)+oval(24,-111,26,28,b)+oval(-40,-99,26,21,b)+line('M0 -1V-115M0 -46L-37 -93M0 -72L33 -105','#512f31',5),k);
  }
  function rows(x,y,n,m,dx,dy,art){
   return repeat(n*m,i=>g(x+i%n*dx,y+Math.floor(i/n)*dy,art(i)));
  }
  function water(base,accent){
   return box(0,230,1600,130,base)+repeat(4,j=>anim('current',repeat(16,i=>{
    const k=i*4+j;
    return box(k*137%1599,234+k*37%121,12+k*29%85,2+k%3,j?accent:'#fff4bc99',3);
   }),j*1.7));
  }
  function spray(a,b){
   return repeat(2,j=>`<g transform="translate(${1600*j} 0) scale(${j?-1:1} 1)">${line('M-20 10Q90 90 365 -3',leaf,7)}${repeat(11,i=>g(14+30*i,33+12*Math.sin(i*.46)-i*2,oval(17,9,24,8,i%2?leaf:'#528774')+oval(10,-8,14,9,'#71a16b')+(i%2?'':bloom(0,12,i%3?1.24:1.8,i%4?a:b)),1,30-i*4))}</g>`);
  }
  function pennants(colors,cut=false){
   return repeat(4,j=>g(j*400,0,line('M0 0Q200 93 400 0','#483047',4)+repeat(8,i=>{
    const t=(i+.5)/8;
    return g(400*t,186*t*(1-t),cut?p('M-21 0H21V39Q16 50 10 42Q0 55 -10 42Q-16 50 -21 39Z',colors[i%colors.length])+star(0,20,13,'#fff3cfbe',8,.6)+dot(-15,7,3,ivory)+dot(15,7,3,ivory):p('M-22 0H22L0 47Z',colors[i%colors.length])+line('M-18 6L0 39L18 6','#ffffff62'),1,25-50*t);
   })));
  }
  function fireworks(x,y,k,color,delay){
   return g(x,y,anim('burst',glow(0,0,50,color)+repeat(24,i=>g(0,0,line('M0 -14Q6 -52 0 -80',color,3)+dot(0,-88,4,ivory)+dot(0,-101,2,color),i%2?.72:1,i*15)),delay),k);
  }
  function bird(x,y,k,color=ivory){
   return g(x,y,anim('wing',p('M0 0Q-8 -29 -45 -27Q-18 -20 -14 -8L-21 -9Q-12 -2 0 5Q14 -1 20 -10L14 -8Q22 -24 46 -27Q14 -32 0 0',color),x%11*.22),k);
  }
  function candle(x,y,k,color){
   return g(x,y,box(-11,-63,22,63,color,3)+box(-7,-61,4,49,'#ffffff77',2)+oval(0,-62,11,4,ivory)+line('M0 -63V-73',ink,2)+anim('flame',glow(0,-79,37,gold)+p('M0 -68Q-12 -71 3 -94Q2 -84 7 -78Q10 -70 0 -68',gold)+oval(0,-74,3,6,'#fffde0'),x%4),k);
  }
  function flag(x,y,half=false,freedom=false){
   const stripes=box(0,0,152,78,ivory)+repeat(7,i=>box(0,i*12,152,6,red))+box(0,0,61,42,blue)+repeat(9,i=>repeat(i%2?5:6,j=>star(5+(i%2)*5+j*10,4+i*4.25,2.1,'white')));
   const june=box(0,0,152,78,'#154790')+p('M0 50Q76 22 152 50V78H0Z','#e73640')+star(76,38,31,'white',12,.71)+star(76,38,26,'#164484',12,.71)+star(76,38,17,'white');
   return g(x,y,box(-3,-284,6,284,'#cab479')+dot(0,-285,7,gold)+g(2,half?-183:-269,anim('flag',freedom?june:stripes))+box(-14,-10,28,10,ink));
  }
  function clock(x,y,r){
   return g(x,y,dot(0,0,73,ink)+dot(0,0,68,gold)+dot(0,0,63,'#593b44')+dot(0,0,58,ivory)+repeat(12,i=>g(0,0,box(-2,-54,4,11,ink),1,i*30))+line('M-4 -32L0 0L-14 -40',ink,5)+anim('hand',line('M0 8V-51',red,2))+dot(0,0,5,gold),r/73);
  }
  function newYear(){
   const city=repeat(31,i=>{
    const h=40+(i*67)%135;
    const windows=lit=>p(repeat(4*Math.floor(h/18),j=>Boolean((j+i)%3)===lit?'M'+(5+j%4*11)+' '+(9-h+Math.floor(j/4)*17)+'h5v8h-5Z':''),lit?gold:'#66588b');
    return g(i*53,233,box(-4,-h,55,h,i%3?'#243355':'#392e56')+box(2,-h-10,42,10,ink)+windows(true)+windows(false));
   });
   const tower=g(300,241,box(-58,-178,116,178,ink)+box(-45,-229,90,59,'#604269')+p('M-68 -177L0 -300L68 -177Z',ink)+repeat(5,i=>box(-47+22*i,-145,6,145,gold))+line('M0 -264V-329',gold,4)+anim('pulse',star(0,-328,21,gold,8))+clock(0,-172,66));
   const wheel=g(1320,126,p('M-65 121L0 0L65 121H50L0 29L-50 121Z',ink)+anim('spin',repeat(18,i=>g(0,0,line('M0 0V-109','#f6b488',2)+dot(0,-109,10,i%2?gold:'#f18498')+dot(0,-109,5,ivory),1,i*20))+'<circle r="109" stroke="#f4cf81" fill="none" stroke-width="4"/>'+star(0,0,30,ivory,9)));
   return [city+tower+wheel+water('#18274d','#7764af')+repeat(17,i=>box(255+i*13%85,241+i*19%115,49-i*2,3,gold,2)),repeat(32,i=>g(25+50*i,16+i*61%54,line('M0 -90V0','#dbbc84',1)+star(0,2,i%2?7:14,i%2?ivory:gold,4))),fireworks(225,168,1.2,gold,1)+fireworks(1280,215,1.6,'#ff80a1',3)+fireworks(1470,92,.82,'#84e1ff',.25)+fireworks(512,96,.8,'#fff0b6',4.6)];
  }
  function heart(x,y,k,f){
   return g(x,y,p('M0 -16C-40 -61 -77 -4 0 44C77 -4 40 -61 0 -16Z',f)+line('M-28 -7Q-24 -23 -13 -19','#ffffff96',4),k);
  }
  function valentines(){
   const houses=repeat(16,i=>g(i*108,229,box(0,-120,102,120,['#9d4b64','#c4746c','#654169'][i%3])+p('M-8 -120L51 -170L110 -120Z','#502441')+rows(12,-104,3,2,30,50,j=>p('M0 27V8A9 9 0 0 1 18 8V27Z',j%3?ivory:gold)+line('M-2 29H20M9 0V28','#64304d',3)),.65+(i*7%6)/10));
   const bridge=g(790,260,p('M-467 0Q0 -270 467 0H340Q0 -188 -340 0Z','#923857','#ffb1a2',5)+line('M-467 -40Q0 -310 467 -40','#703153',7)+repeat(19,i=>g(-450+i*50,-48-133*(1-((i-9)/9)**2),box(-3,0,6,43,'#602441')+heart(0,0,.34,'#ff6b8c'))));
   const boat=g(800,302,anim('bob',p('M-165 -48Q-106 -2 95 -31L139 -56Q106 17 -108 0Z','#351c3b',gold,3)+line('M-122 -45L-36 -92H31L89 -40','#e97384',6)+heart(0,-62,.68,red)+heart(29,-63,.5,'#f78492')));
   const balloon=heart(0,0,1.7,'#d93160')+line('M-18 58L-10 92M18 58L10 92',gold,3)+box(-15,90,30,21,'#ac6240',4)+box(-18,87,36,6,gold);
   return [houses+water('#643454','#d18692')+bridge+anim('canal',boat)+repeat(19,i=>bloom(i%2?i*19:1600-i*17,319+i*43%27,1+i%3*.5,i%3?'#ef426c':'#f5ab9e','#841937')),spray(red,'#ff95aa'),g(315,185,anim('float',balloon))+g(1330,206,anim('float',balloon,3),.72)+g(1200,100,anim('float',balloon,1),.44)];
  }
  function patrick(){
   const stone=(x,y,k)=>g(x,y,box(-54,-130,108,135,'#625b5b')+rows(-53,-121,4,6,27,21,i=>box(0,0,25,19,['#927d65','#aa9678','#938970'][i%3],2))+repeat(4,i=>box(-59+32*i,-156,21,28,'#a39777'))+p('M-8 -72V-105Q0 -129 8 -105V-72Z',ink),k);
   const castle=g(310,253,box(-130,-133,260,130,'#776c5e')+stone(0,-87,1)+stone(-110,0,1.24)+stone(110,0,1.24)+p('M-41 0V-56Q0 -127 41 -56V0Z',ink)+line('M-110 -193V-262',ink,4)+g(-110,-260,anim('flag',box(0,0,25,41,'#119d67')+box(25,0,25,41,'white')+box(50,0,25,41,'#fe9443'))));
   const coins=repeat(27,i=>oval(i*47%141-70,-101-i*7%29,14,7,i%2?gold:ivory));
   const pot=g(1300,307,p('M-73 -103Q-134 -33 -54 0H54Q134 -33 73 -103Z',ink)+oval(-48,-49,17,28,'#3a5255')+coins+box(-87,-106,174,15,'#304146',6)+anim('pulse',star(-29,-146,28,ivory,4)+star(50,-131,12,ivory,4)));
   const clover=repeat(3,i=>g(0,0,heart(0,-20,.56,'#3aab5e'),1,120*i))+line('M0 0Q-4 25 15 40','#307544',5);
   const sheep=g(0,0,line('M-17 0V22M15 0V22',ink,6)+oval(0,-8,32,23,ivory)+repeat(5,i=>dot(i*10-20,-24,10,'#fff9e8'))+anim('nod',oval(27,-9,14,18,ink)+oval(14,-16,9,5,ink)+dot(30,-12,2,ivory)));
   return [repeat(6,i=>line('M600 250Q931 '+(-250+i*26)+' 1307 194',['#ec6358','#fca94c','#ffdc72','#73c878','#68b8ea','#b894d8'][i],14))+hills('#49797a','#49945c','#23684e')+castle+pot+repeat(4,i=>g(558+i*116,278+i%2*28,sheep,.82+i%3*.22))+repeat(31,i=>g(i*53,339+i%3*11,clover,.4+i%4*.13,i%3*20-20)),spray('#e9c04d','#93cf78'),clouds('#b7efe944')];
  }
  function easter(){
   const rabbit=(x,y,k,f)=>g(x,y,dot(-51,-37,22,ivory)+oval(0,-47,57,54,f)+oval(4,-39,32,36,ivory)+oval(29,-9,32,14,f)+oval(-31,-8,25,12,f)+anim('nod',g(0,-116,repeat(2,i=>g(i?22:-22,-18,oval(0,-44,17,61,f)+oval(0,-45,9,47,'#ec9898'),1,i?16:-20))+oval(0,0,52,46,f)+repeat(2,i=>g(i?21:-21,0,oval(0,-6,6,9,ink)+dot(-1,-9,2,'white')+oval(8,12,11,6,'#efa39d')))+oval(0,17,21,14,ivory)+heart(0,9,.16,'#ae5764')+line('M0 15Q-4 26 -11 19M0 15Q4 26 11 19','#65373b',2)))+p('M0 -63L-22 -77V-49L0 -63L22 -77V-49Z',red)+dot(0,-63,7,gold),k);
   const mill=g(1310,242,p('M-85 0L-51 -150H51L85 0Z',ivory)+p('M-74 -138Q0 -267 74 -138Z','#bc605d')+box(-17,-58,34,58,blue,7)+g(0,-137,anim('spin',repeat(4,i=>g(0,0,line('M0 0V-112','#5e4940',5)+box(3,-112,28,79,'#fae6bd')+repeat(5,j=>line('M0 '+(-108+j*18)+'h30','#c98155',3)),1,90*i))+dot(0,0,13,'#733942'))));
   const egg=i=>p('M0 0C-64 0 -26 -90 0 -90C26 -90 64 0 0 0',['#e689ab','#8a91dc','#eeb14d','#5ab7aa'][i%4])+line('M-30 -36L-15 -50L0 -36L15 -50L30 -36M-25 -18H25',ivory,6)+repeat(3,j=>dot(-12+12*j,-62,4,ivory));
   const butterfly=anim('wing',p('M0 0Q-65 -54 -35 -1Q-39 29 0 4Q39 29 35 -1Q65 -54 0 0','#ffbd6e','#854967',3)+dot(-21,-7,5,ivory)+dot(21,-7,5,ivory))+oval(0,1,3,12,ink);
   return [clouds('#ffe6cf88')+hills('#99b6a5','#8fbf70','#5a9560')+mill+rabbit(257,334,1.32,'#e9c59e')+rabbit(408,332,.9,'#faf2e4')+repeat(10,i=>g((i*263+69)%1600,320+i%3*14,egg(i),.54+i%4*.17,21-i%3*21))+repeat(51,i=>bloom(i*31,350-i*31%40,.6+i%4*.22,i%3?'#fff7dd':'#ffabb6')),spray('#ffc8d5','#fff8d5'),repeat(5,i=>g(180+295*i,136+i*73%180,anim('float',butterfly,i*1.7),.57+i%3*.3))];
  }
  function memorial(){
   const markers=repeat(3,j=>repeat(14,i=>g(75+i*117+j*37,190+j*51+Math.sin(i*.52)*22,p('M-22 0V-59A22 22 0 0 1 22 -59V0Z','#e6e1cf')+p('M22 0V-58L29 -49V0Z','#a7a699')+star(0,-58,7,'#a9a38c')+line('M-11 -36H11M-9 -29H9','#b8b6ac',2),.54+j*.28)));
   const flame=anim('flame',glow(0,-46,100,gold)+p('M0 0Q-62 -18 -33 -81Q-30 -44 -12 -53Q-19 -82 11 -128Q6 -91 31 -65Q58 -26 0 0','#f07638')+p('M0 -3Q-35 -31 1 -72Q22 -31 0 -3',ivory));
   const plinth=g(1300,304,box(-94,-24,188,24,'#605463')+box(-65,-84,130,62,'#988377')+g(0,-105,flame)+p('M-87 -126H87Q0 -35 -87 -126','#4d3b42')+line('M-86 -126H86',gold,6)+star(0,-56,19,ivory));
   return [hills('#546663','#455048','#293b3b')+markers+flag(188,290,true)+plinth+repeat(37,i=>g(i*47,375,line('M0 0Q-12 -26 0 -54',leaf,4)+bloom(0,-52,1.15,'#cc3438',ink,5),.58+i%5*.22,-22+i%4*14)),repeat(2,i=>g(i?1420:180,20,repeat(5,j=>star(j*58-116,24-j%2*14,9+j%2*5,ivory)))),repeat(5,i=>bird(880+i*95,110+Math.abs(i-2)*32,.65+i*.11))];
  }
  function juneteenth(){
   const pavilion=g(1209,305,box(-173,-21,346,24,'#632b34')+repeat(6,i=>box(-146+56*i,-155,10,139,ivory)+box(-149+56*i,-150,16,14,gold))+p('M-192 -148L0 -261L192 -148Z','#bd373c')+p('M-122 -148L0 -261L81 -148Z','#e65e46')+line('M-187 -147H187',ivory,9)+star(0,-262,24,ivory)+repeat(15,i=>dot(-142+i*20,-134+Math.sin(i*.45)*7,5,gold)));
   const drum=box(-37,-72,74,69,'#ac382b')+line('M-36 -71L-24 -4L-12 -71L0 -4L12 -71L24 -4L36 -71',gold,4)+oval(0,-71,39,10,ivory)+oval(0,-2,38,6,'#762827')+anim('nod',line('M-8 -68L37 -113M10 -74L-39 -100','#703424',5));
   const note=line('M0 0V-43L31 -51V-10',gold,6)+oval(-8,0,12,8,gold)+oval(22,-9,12,8,gold);
   return [hills('#4e7370','#326256','#23484b')+tree(37,273,1.8,leaf,'#487e54')+tree(1510,275,1.68,leaf,'#487e54')+flag(232,282,false,true)+pavilion+g(1170,282,drum)+g(1255,281,drum,.76)+repeat(35,i=>bloom(i*49,339-i*13%28,1.05+i%4*.18,i%3?gold:'#ff6b42','#67333c',12)),pennants(['#174b89','#f4e8ca','#ba2942']),repeat(6,i=>g(860+i*97,258-i*28,anim('float',note,i*.8),.53+i%3*.22,-15+i*6))];
  }
  function independence(){
   const beacon=g(254,291,p('M-67 0L-34 -218H34L67 0Z',ivory)+p('M-59 -54L-51 -108H51L59 -54ZM-43 -162L-34 -218H34L43 -162Z',red)+box(-16,-49,32,49,ink,6)+box(-52,-222,104,12,ink)+box(-32,-273,64,51,ink)+box(-23,-266,46,37,gold)+p('M-52 -271L0 -310L52 -271Z',ink)+anim('pulse',glow(0,-246,69,gold))+g(0,-246,anim('beam',p('M0 0L546 56L526 184Z','#ffeda44a'))));
   const ship=g(1220,285,anim('bob',p('M-205 -37L179 -37L132 5H-157Z',blue)+line('M-175 -17H145',red,8)+line('M0 -34V-256M-120 -37V-179M95 -36V-185',ink,6)+repeat(3,i=>g([-114,6,100][i],-44,p('M0 0V-170Q37 -83 98 -10Z',i===1?red:ivory)+star(24,-47,17,blue),i===1?1.1:.8))+p('M3 -255L65 -238L3 -223Z',red)));
   return [water('#162e56','#467098')+beacon+p('M0 320L75 248L141 270L189 249L340 274L444 352H0Z',ink)+anim('sail',ship)+repeat(12,i=>g(i*148,332+i%2*18,line('M0 0Q40 -16 76 0T150 0','#92c9de',3))),pennants([red,ivory,blue]),fireworks(490,163,1.5,red,1.6)+fireworks(1180,115,1,'#79bcff',4)+fireworks(960,220,1.4,ivory,2.2)+fireworks(178,114,.86,ivory,.6)];
  }
  function labor(){
   const girder=(n)=>box(0,0,37*n,28,'#dda049')+repeat(n,i=>g(i*37,0,p('M4 3H33L18 24Z',ink)));
   const crane=g(309,283,g(0,0,girder(7),1,-90)+g(-120,-245,girder(13))+line('M-117 -245L15 -283L350 -245M15 -283V-235',ink,4)+box(-122,-219,51,48,'#484654')+box(29,-215,56,36,gold)+box(38,-211,42,22,blue)+g(239,-218,anim('lift',line('M0 -2V106M-38 134L0 106L40 134',ink,3)+box(-59,134,118,19,'#ad492c')+box(-60,133,120,5,'#ff9660'))));
   const gear=(x,y,k,f)=>g(x,y,anim('spin',repeat(13,i=>g(0,0,box(-12,-97,24,35,f,2),1,i*360/13))+dot(0,0,79,f)+dot(0,0,56,ink)+repeat(6,i=>g(0,0,box(-7,-63,14,63,f),1,i*60))+dot(0,0,26,f)+dot(0,0,13,ink)),k);
   const factory=g(982,270,repeat(3,i=>box(200+74*i,-213+i*24,39,210,'#873839')+box(195+74*i,-218+i*24,49,12,ink))+repeat(5,i=>g(i*98,0,p('M0 0V-107L99 -154V0Z',i%2?'#943e31':'#b25135')+rows(12,-97,4,3,20,25,j=>box(0,0,14,19,j%3?gold:ivory)))));
   const train=repeat(6,i=>g(i*173,0,box(0,0,166,56,i%2?'#be4c2c':blue,8)+repeat(7,j=>box(10+j*21,10,17,22,ivory,3))+box(0,38,165,5,gold)+dot(25,55,9,ink)+dot(138,55,9,ink)))+g(1037,0,p('M0 0H36Q77 1 97 47L90 56H0Z','#b93729')+p('M38 8Q61 10 74 32H38Z','#acdef2')+box(1,38,81,6,gold)+dot(21,55,9,ink)+dot(67,55,9,ink)+dot(89,41,6,ivory));
   return [hills('#536979','#355470','#20324b')+repeat(3,i=>g(1201+i*74,51+i*24,anim('steam',dot(0,0,20,'#f4ebcf99')+dot(-23,-21,24,'#e3dacc88'),i*1.6)))+factory+crane+box(0,300,1600,17,ink)+g(0,240,anim('train',train,9))+gear(1310,278,.85,gold)+gear(1446,275,.65,'#cc6832'),repeat(2,i=>g(i?1390:0,0,girder(6))),clouds('#ffe0ae55')];
  }
  function halloween(){
   const pane=p('M-10 0V-30Q0 -50 10 -30V0Z','#ffb245')+line('M0 0V-36M-10 -15H10','#632944',3);
   const spire=(x,y,k,a)=>g(x,y,box(-43,-144,86,153,'#30213e')+p('M-59 -134L0 -247L59 -134Z','#170f29')+line('M-57 -132H57M0 -246V-265','#af6080',4)+repeat(4,i=>g(i%2?18:-18,-29-55*(i>>1),i%2?anim('pulse',pane,i):pane)),k,a);
   const manor=g(1271,306,spire(-119,-5,.94,-7)+spire(118,-2,1.11,6)+spire(0,0,1.23,-3)+box(-109,-122,218,124,'#34233f')+p('M-130 -105L8 -199L132 -105Z','#1d142c')+clock(0,-137,27)+p('M-26 0V-65Q0 -104 26 -65V0Z','#ed7843')+line('M0 -79V0',ink,3)+repeat(4,i=>g(i<2?-88+i*31:56+(i-2)*31,-40,pane)));
   const bare=p('M-47 0Q10 -61 -27 -140L-70 -195L-101 -211L-137 -205L-107 -224L-74 -215L-83 -270L-57 -212L-14 -175L-8 -232L-43 -293L5 -249L36 -323L25 -235L84 -269L126 -261L84 -250L17 -207L21 -129L89 -175L100 -210L104 -172L154 -179L103 -159L26 -91L53 0Z','#1a1329');
   const stones=repeat(10,i=>g(i*153+80,332,p('M-25 0V-51Q0 -86 25 -51V0Z','#50445c')+line('M0 -51V-20M-11 -40H11',ink,5),.7+i%3*.22,i%2?-9:12));
   return [hills('#573a68','#372952','#1d1a32')+manor+g(170,322,bare)+g(1539,329,bare,.76)+stones+p('M0 292Q300 364 560 312T1100 320T1600 297V360H0Z','#14142b'),'',glow(350,189,168,'#ec9e6f')+dot(350,189,102,'#ffdb99')+dot(401,204,24,'#efbf84')+dot(320,150,15,'#f1c786')+clouds('#59456a73')];
  }
  function departed(){
   const flower='<use href="#fe-marigold"/>';
   const petals=bloom(0,0,2,'#ef7928','#a73a2b',14)+bloom(0,0,1.42,'#ffb121','#ba4823',12)+bloom(0,0,.83,'#ed7218',gold);
   const skull=g(0,0,p('M-42 0L-43 -36C-127 -97 -64 -179 0 -169C87 -172 99 -75 44 -36L42 0Q0 18 -42 0Z','#fff1ce','#dba25f',5)+repeat(2,i=>g(i?34:-34,-80,bloom(0,0,1.68,i?'#ce2663':'#008c94',ink,12)+dot(0,0,17,'#381d43')+bloom(0,0,.7,gold,red,6)))+heart(0,-130,.57,'#c62d59')+g(0,-50,heart(0,0,.31,ink),1,180)+line('M-33 -24Q0 -12 33 -24',ink,4)+repeat(7,i=>line('M'+(i*10-30)+' -28v16','#66314e',2))+repeat(5,i=>g(-68+i*34,-150-24*Math.sin(i*.78),flower,.66)));
   const altar=g(324,334,repeat(3,i=>g(0,-i*58,box(-267+i*57,-61,534-i*114,69,['#ab2763','#57348b','#137779'][i])+box(-267+i*57,-61,534-i*114,9,gold)+repeat(12-3*i,j=>g(-244+i*61+j*44,-32,star(0,0,12,ivory,8,.62)))))+g(0,-175,skull,.83)+repeat(6,i=>candle((i%2?1:-1)*(121+49*(i>>1)),-176+57*(i>>1),1.25,ivory)));
   const frame=g(1282,269,box(-116,-190,232,200,'#97394f',8)+box(-102,-177,204,177,gold,9)+box(-89,-164,178,158,'#301d53',5)+g(0,-45,skull,.55)+repeat(9,i=>g(i*30-120,-186+18*Math.sin(i*.83),flower,.7)));
   const monarch=anim('wing',p('M0 0C-83 -62 -78 3 -32 7Q-53 52 0 15Q54 52 32 7C78 3 83 -62 0 0','#ff902b',ink,6)+line('M-54 -21L0 12L55 -21M-39 5L0 9L39 5M0 24V-9',ink,4)+dot(-44,-12,4,ivory)+dot(44,-12,4,ivory));
   return ['<defs><g id="fe-marigold">'+petals+'</g></defs>'+box(0,286,1600,75,'#351a49')+altar+frame+repeat(8,i=>candle(1008+i*76,316,.9+i%3*.25,i%2?'#ff9c4d':ivory))+repeat(37,i=>g(i*45,350-i%3*12,flower,.7+(i%3)*.27)),pennants(['#ab216c','#f07823','#168d93','#8239b0'],true),repeat(4,i=>g(260+i*355,142+i%2*78,anim('float',monarch,i*.7),i%2?.9:.63))];
  }
  function veterans(){
   const eagle=g(1242,256,p('M-45 -1Q-99 -33 -157 -104L-243 -129L-263 -156L-74 -113L0 -66L76 -110L254 -155L221 -119L134 -93L75 -30L25 -6L45 60L-45 60Z','#6e4535')+repeat(2,j=>`<g transform="scale(${j?-1:1} 1)">${repeat(8,i=>g(-46,-57,p('M0 21Q-93 7 -220 -34Q-189 -4 -107 14L0 35Z',i%2?'#8b563c':'#633e35','#483138',2),1-i*.068,25-i*7))}</g>`)+oval(0,-11,47,76,'#522f28')+p('M-43 -49Q-67 -140 29 -115L50 -89L30 -74L34 -42L15 -53L12 -32L-6 -50L-27 -34L-24 -55Z',ivory)+p('M24 -94Q68 -101 63 -68L28 -79Z',gold)+dot(18,-97,6,ink)+p('M-23 55L-44 94L43 94L23 55Z',ivory));
   const jet=p('M-54 -4L-68 -24H-55L-37 -9H-12L-34 -41L-20 -41L21 -10Q70 -7 75 0Q55 10 21 10L-20 41H-34L-12 9H-38L-56 24H-68L-54 4Z','#c6d8e4',ink,2)+oval(33,0,16,5,blue)+star(-11,0,6,blue);
   const medal=g(800,283,p('M-65 -106H65L22 -9H-22Z',blue)+p('M-34 -106H34L12 -9H-12Z',ivory)+p('M-17 -106H17L6 -9H-6Z',red)+dot(0,0,54,gold)+dot(0,0,46,'#8d5429')+star(0,0,42,ivory));
   return [hills('#657791','#475371','#243147')+flag(199,320)+eagle+medal+repeat(12,i=>star(i*57+(i<6?379:568),311,13,gold)),repeat(2,i=>g(i?1381:0,0,p('M0 0H219Q105 150 0 0',red)+p('M0 0H219Q105 114 0 0',ivory)+p('M0 0H219Q105 80 0 0',blue)+star(110,17,15,ivory))),g(0,120,anim('fly',repeat(3,i=>g(i===1?163:62,i*72,line('M-699 0H-43',[red,ivory,'#6296c8'][i],7)+jet)),9))];
  }
  function thanks(){
   const barn=g(1252,283,box(-160,-147,320,149,'#b3432f')+repeat(18,i=>box(-156+18*i,-145,4,143,'#903827'))+p('M-168 -141L-136 -201L0 -248L136 -201L168 -141Z','#b3432f')+line('M-179 -131L-136 -201L0 -248L136 -201L179 -131','#55333a',19)+line('M-175 -128L-130 -193L0 -239L130 -193L175 -128',ivory,6)+box(-50,-108,100,111,'#792a32')+line('M-51 0V-108H51V0M-51 -108L51 0M51 -108L-51 0',ivory,6)+box(-23,-192,46,44,ivory)+box(-17,-186,34,32,'#542831')+line('M0 -186V-154M-17 -170H17',ivory,4));
   const turkey=g(303,304,repeat(13,i=>g(0,-62,oval(0,-111,26,95,i%2?'#823b32':'#693238')+oval(0,-164,21,39,'#c4692f')+oval(0,-178,17,20,gold)+oval(0,-157,12,11,'#56323b')+line('M0 -27V-136','#d69840',3),1,i*13-78))+line('M-22 -30V10H-45M20 -30V10H42',gold,8)+oval(0,-58,85,69,'#62332d')+oval(-36,-56,60,47,'#90442e')+repeat(4,i=>line('M-81 '+(-80+i*13)+'q47 26 80 -4','#c16b33',6))+g(40,-71,anim('nod',oval(0,-43,22,56,'#cb3433')+dot(0,-83,30,'#66a6a3')+dot(11,-88,7,ink)+dot(13,-89,2,ivory)+p('M23 -86L61 -75L24 -65Z',gold)+oval(27,-60,8,22,red))));
   const squash=g(0,0,line('M0 -8Q-9 -49 15 -61',leaf,8)+repeat(5,i=>oval((i-2)*14,0,21,31+6*(2-Math.abs(i-2)),['#bf4623','#e85a1e','#f79027','#e76e23','#b54c2e'][i])));
   return [hills('#bc7136','#d39940','#914636')+repeat(9,i=>tree(434+i*80,231,.62+i%3*.22,'#a03927',i%2?'#e8782d':'#f3ab3d'))+barn+turkey+tree(1540,291,1.6,'#9e3524','#d7722b')+repeat(12,i=>g(i*149,337-i%2*17,squash,.54+i%3*.27)),spray('#ce5825',gold),repeat(6,i=>bird(564+i*100,102+24*Math.abs(i-3),.77,'#57353b'))];
  }
  function hanukkah(shared=false){
   const city=repeat(23,i=>g(i*71,323,box(0,-130,80,137,i%2?'#39578b':'#213863')+p('M0 -126Q39 -197 80 -126Z','#648bc2')+rows(9,-116,3,4,24,28,j=>box(0,0,10,16,(i+j)%3?gold:'#6284ae',5)),.56+(i*7%8)*.11));
   const lamp=g(382,339,repeat(4,i=>{const r=48*(i+1);return line('M-'+r+' -175Q-'+r+' '+(-74+i*17)+' 0 '+(-74+i*17)+'T'+r+' -175','#945722',17)+line('M-'+r+' -175Q-'+r+' '+(-74+i*17)+' 0 '+(-74+i*17)+'T'+r+' -175',gold,10);})+box(-9,-224,18,220,gold)+box(-100,-16,200,16,gold,7)+oval(0,-19,54,13,'#b67937')+repeat(9,i=>g((i-4)*48,i===4?-224:-175,box(-15,-8,30,14,gold,4)+candle(0,-7,.84,ivory))));
   if(shared)return [g(567,131,lamp,.61),'',''];
   const dreidel=g(1293,223,anim('turn',p('M-73 -81L0 -109L73 -81V8L0 79L-73 8Z',gold)+p('M-66 -72L-3 -49V63L-66 4Z','#284397')+p('M3 -49L66 -72V4L3 63Z','#518bc2')+box(-12,-150,24,58,gold,6)+line('M-50 -43L-25 -35L-22 5L-50 -3M20 -30L47 -39L47 -9L55 -6M45 -11L21 12',ivory,8)));
   const star6=p('M0 -29L25 14H-25ZM0 29L-25 -14H25Z','none',gold,4);
   return [box(0,288,1600,72,'#15234a')+city+lamp+dreidel+repeat(14,i=>g(913+i*48,333-i*11%28,oval(0,0,30,11,'#96592b')+oval(0,-5,30,11,gold)+oval(0,-5,23,8,'#f7da81'))),repeat(14,i=>g(54+i*115,30+(i%3)*18,line('M0 -105V-26',ivory,1)+star6,.76+i%2*.3)),repeat(8,i=>g(115+i*192,76+(i*79)%160,anim('pulse',star(0,0,12,ivory,4),i)))];
  }
  const scenes={
   'new-year':[newYear,'#302657','#edb45f','confetti'],
   valentines:[valentines,'#97294b','#ff8ca6','hearts'],
   'st-patrick':[patrick,'#125450','#98e264','clovers'],
   easter:[easter,'#99639c','#ffe5a8','petals'],
   memorial:[memorial,'#593843','#ed5e46','poppies'],
   juneteenth:[juneteenth,'#8e3543','#ffc95a','glints'],
   independence:[independence,'#173875','#f76a54','glints'],
   labor:[labor,'#885442','#ffd074','sparks'],
   halloween:[halloween,'#46305c','#ffaa56','sparks'],
   'day-of-dead':[departed,'#632450','#f19731','petals'],
   veterans:[veterans,'#273a5b','#e7ae52','glints'],
   thanksgiving:[thanks,'#8f4024','#ff9b30','leaves'],
   hanukkah:[hanukkah,'#143471','#f1dc94','glints']
  };
  function sceneArtwork(key,compact=false,intensity=1,shared=false){
   const [build,shade,accent,kind]=scenes[key], [ground,trim,sky]=build(shared);
   if(shared&&key==='hanukkah')return `<span class="festival fe-shared" aria-hidden="true">${svg('ground',1600,360,ground)}</span>`;
   const motif={hearts:heart(0,0,.21,accent),clovers:repeat(3,i=>g(0,0,heart(0,-5,.125,accent),1,i*120)),leaves:p('M0 -18L4 -10L9 -13L7 -3L15 -8L14 -3L19 -2L10 6L12 10L1 8L-10 11L-9 6L-18 -2L-13 -4L-14 -8L-6 -3L-8 -13L-4 -10Z',accent)+line('M0 -7L2 18','#9d4825',1.5),petals:oval(0,0,9,5,accent),poppies:oval(0,0,8,5,accent),glints:star(0,0,8,accent,4),sparks:dot(0,0,4,accent)}[kind];
   const bits=repeat(Math.round((compact?5:kind==='poppies'?9:18)*intensity),i=>`<svg class="fe-bit fe-${kind}" viewBox="-20 -20 40 40" style="left:${(i*43+7)%98}%;--rest:${(i*37+4)%89}%;--dur:${13+i%8}s;animation-delay:-${i*31%19}s" xmlns="http://www.w3.org/2000/svg">${kind==='confetti'?box(-3,-8,6,16,[accent,ivory,'#f8739c','#6dd7d9'][i%4]):motif}</svg>`);
   return `<span class="festival${compact?' fe-light':''}" aria-hidden="true" style="--fe-tint:${shade}">${svg('sky',1600,360,sky)}${svg('ground',1600,360,ground)}${trim?svg('trim',1600,110,trim):''}${bits}</span>`;
  }
  return {sceneArtwork};
}
LibreDisplayRuntime.exposeModule('festivals',createFestivalScenes(),{},{globals:false});
