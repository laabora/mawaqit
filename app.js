(function(){
var $=function(i){return document.getElementById(i)};
var NAMES={fajr:'الفجر',sunrise:'الشروق',dhuhr:'الظهر',asr:'العصر',maghrib:'المغرب',isha:'العشاء'};
var KEYS=['fajr','sunrise','dhuhr','asr','maghrib','isha'];
var HAS_NATIVE=typeof window.Native!=='undefined';
var DEF={theme:'auto',cityIdx:0,gps:null,method:'auto',asr:1,adj:{fajr:0,sunrise:0,dhuhr:0,asr:0,maghrib:0,isha:0},hijri:0,pre:10,alarms:{fajr:1,sunrise:0,dhuhr:1,asr:1,maghrib:1,isha:1}};
var S;
try{S=JSON.parse(localStorage.getItem('mq')||'null')}catch(e){}
S=Object.assign({},DEF,S||{}); S.adj=Object.assign({},DEF.adj,S.adj||{}); S.alarms=Object.assign({},DEF.alarms,S.alarms||{});
function save(){localStorage.setItem('mq',JSON.stringify(S))}
function toast(t){var e=$('toast');e.textContent=t;e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(function(){e.style.display='none'},3200)}
function ar(n){return String(n).replace(/\d/g,function(d){return '٠١٢٣٤٥٦٧٨٩'[d]})}
// ---- theme ----
function sysNight(){try{if(HAS_NATIVE&&Native.isNight)return !!Native.isNight()}catch(e){}return !!(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches)}
function isDark(){return S.theme==='dark'||(S.theme!=='light'&&sysNight())}
function applyTheme(){var d=isDark();document.documentElement.classList.toggle('light',!d);$('themeBtn').textContent=d?'☀️':'🌙';$('themeBtn').setAttribute('aria-label',d?'التبديل إلى الوضع النهاري':'التبديل إلى الوضع الليلي');var m=document.querySelector('meta[name=theme-color]');if(m)m.content=d?'#0b3d2e':'#f4efe0';var sel=$('themeSel');if(sel)sel.value=S.theme}
$('themeBtn').onclick=function(){S.theme=isDark()?'light':'dark';save();applyTheme();toast(S.theme==='dark'?'تم تفعيل الوضع الليلي':'تم تفعيل الوضع النهاري')};
$('themeSel').onchange=function(){S.theme=this.value;save();applyTheme()};
if(window.matchMedia){try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyTheme)}catch(e){}}
(function(){var m=(location.hash||'').match(/(dark|light)/);if(m)S.theme=m[1]})();
applyTheme();
// ---- place ----
function place(){
  if(S.gps) return {name:S.gps.name||'موقعي الحالي',lat:S.gps.lat,lng:S.gps.lng,zone:null,method:S.gps.method||'egypt',gps:true};
  var c=CITIES[S.cityIdx]||CITIES[0]; return {name:c[0],lat:c[1],lng:c[2],zone:c[3],method:c[4]};
}
function methodKey(p){return S.method==='auto'?p.method:S.method}
function offsetHours(zone,ms){
  if(!zone) return -new Date(ms).getTimezoneOffset()/60;
  try{var s=new Intl.DateTimeFormat('en-US',{timeZone:zone,timeZoneName:'shortOffset'}).formatToParts(new Date(ms)).filter(function(x){return x.type==='timeZoneName'})[0].value;
    var m=s.match(/GMT([+-])(\d+)(?::(\d+))?/); if(!m) return 0; return (m[1]==='-'?-1:1)*(parseInt(m[2])+(m[3]?parseInt(m[3])/60:0));}catch(e){return -new Date(ms).getTimezoneOffset()/60}
}
// local calendar date at place for epoch ms
function localDate(p,ms){var o=offsetHours(p.zone,ms);var d=new Date(ms+o*3600000);return {y:d.getUTCFullYear(),m:d.getUTCMonth()+1,d:d.getUTCDate()}}
function dayTimes(p,y,m,d){
  var noonMs=Date.UTC(y,m-1,d,12); var tz=offsetHours(p.zone,noonMs-offsetHours(p.zone,noonMs)*3600000);
  var r=Prayer.compute(y,m,d,p.lat,p.lng,tz,{method:methodKey(p),asr:S.asr,adjust:S.adj});
  var out={};KEYS.forEach(function(k){out[k]={h:r[k],ms:Date.UTC(y,m-1,d)+(r[k]-tz)*3600000}});out.tz=tz;out.date={y:y,m:m,d:d};return out;
}
function addDays(dt,n){var x=new Date(Date.UTC(dt.y,dt.m-1,dt.d+n));return {y:x.getUTCFullYear(),m:x.getUTCMonth()+1,d:x.getUTCDate()}}
function fmtMs(p,ms){return Prayer.fmt(((ms/3600000+offsetHours(p.zone,ms))%24+24)%24)}
function f12(h){if(isNaN(h))return '--:--';var t=Prayer.fmt(h).split(':');var hh=+t[0],ap=hh>=12?'م':'ص';hh=hh%12||12;return hh+':'+t[1]+' '+ap}
// ---- hijri ----
function hijri(p,dt){
  try{var d=new Date(Date.UTC(dt.y,dt.m-1,dt.d+(+S.hijri),12));
   return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(d).replace(/\s*هـ$/,'')+' هـ';}catch(e){return ''}
}
function gregorian(dt){var d=new Date(Date.UTC(dt.y,dt.m-1,dt.d,12));return new Intl.DateTimeFormat('ar-EG-u-nu-latn',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(d)}
// ---- home ----
var cur=null;
function render(){
  var p=place(),now=Date.now(),dt=localDate(p,now);
  var t=dayTimes(p,dt.y,dt.m,dt.d);
  var seq=[];KEYS.forEach(function(k){seq.push({k:k,ms:t[k].ms,h:t[k].h})});
  var next=null;for(var i=0;i<seq.length;i++){if(seq[i].ms>now&&seq[i].k!=='sunrise'||(seq[i].ms>now&&seq[i].k==='sunrise')){next=seq[i];break}}
  var tomorrow=null;
  if(!next){tomorrow=dayTimes(p,addDays(dt,1).y,addDays(dt,1).m,addDays(dt,1).d);next={k:'fajr',ms:tomorrow.fajr.ms,h:tomorrow.fajr.h,tm:true}}
  cur={p:p,t:t,next:next};
  $('cityName').textContent=p.name; $('dateLine').textContent=gregorian(dt)+'  |  '+hijri(p,dt);
  $('nextName').textContent=(next.k==='sunrise'?'القادم: ':'الصلاة القادمة: ')+NAMES[next.k]; $('nextTime').textContent=(next.tm?'غدًا ':'')+f12(next.h);
  var h='';seq.forEach(function(s){
    var cls='row'+(s.k===next.k&&!next.tm?' next':'')+(s.ms<=now?' past':'');
    h+='<div class="'+cls+'"><span class="n">'+NAMES[s.k]+'</span><span class="t">'+f12(s.h)+'</span>'+(HAS_NATIVE?'<button class="bell'+(S.alarms[s.k]?'':' off')+'" data-k="'+s.k+'">'+(S.alarms[s.k]?'🔔':'🔕')+'</button>':'')+'</div>';});
  $('list').innerHTML=h;
  var M=Prayer.METHODS[methodKey(p)];$('methodNote').textContent='طريقة الحساب: '+M.name+(S.asr==2?' | عصر حنفي':'');
  tick();
}
function tick(){
  if(!cur)return;var d=cur.next.ms-Date.now();
  if(d<=0){render();return}
  var s=Math.floor(d/1000),h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;
  $('count').textContent=(h<10?'0':'')+h+':'+(m<10?'0':'')+m+':'+(x<10?'0':'')+x;
}
setInterval(tick,1000);
document.addEventListener('visibilitychange',function(){if(!document.hidden)render()});
$('list').addEventListener('click',function(e){var b=e.target.closest('.bell');if(!b)return;var k=b.dataset.k;S.alarms[k]=S.alarms[k]?0:1;save();render();scheduleNative();toast(S.alarms[k]?'تم تفعيل تنبيه '+NAMES[k]:'تم إيقاف تنبيه '+NAMES[k])});
// ---- month ----
var mon=null;
function renderMonth(){
  var p=place();if(!mon){var d=localDate(p,Date.now());mon={y:d.y,m:d.m}}
  var n=new Date(Date.UTC(mon.y,mon.m,0)).getUTCDate();var today=localDate(p,Date.now());
  $('mTitle').textContent=new Intl.DateTimeFormat('ar-EG-u-nu-latn',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(mon.y,mon.m-1,1,12)))+' - '+p.name;
  var h='<table><tr><th>اليوم</th>'+KEYS.map(function(k){return '<th>'+NAMES[k]+'</th>'}).join('')+'</tr>';
  for(var d=1;d<=n;d++){var t=dayTimes(p,mon.y,mon.m,d);var isT=today.y===mon.y&&today.m===mon.m&&today.d===d;
    h+='<tr'+(isT?' class="today"':'')+'><td>'+d+'</td>'+KEYS.map(function(k){return '<td class="t">'+Prayer.fmt(t[k].h)+'</td>'}).join('')+'</tr>';}
  $('mTable').innerHTML=h+'</table>';
}
$('mPrev').onclick=function(){mon.m--;if(mon.m<1){mon.m=12;mon.y--}renderMonth()};
$('mNext').onclick=function(){mon.m++;if(mon.m>12){mon.m=1;mon.y++}renderMonth()};
// ---- settings ----
(function(){
  $('citySel').innerHTML=CITIES.map(function(c,i){return '<option value="'+i+'">'+c[0]+'</option>'}).join('')+'<option value="gps">موقعي الحالي (GPS)</option>';
  var mo='<option value="auto">تلقائي حسب المدينة</option>';for(var k in Prayer.METHODS)mo+='<option value="'+k+'">'+Prayer.METHODS[k].name+'</option>';$('methodSel').innerHTML=mo;
  $('adjBox').innerHTML=KEYS.map(function(k){return '<div><label>'+NAMES[k]+'</label><input type="number" data-k="'+k+'" min="-30" max="30"></div>'}).join('');
  syncSettings();
})();
function syncSettings(){
  $('citySel').value=S.gps?'gps':String(S.cityIdx);$('methodSel').value=S.method;$('asrSel').value=String(S.asr);$('hijriAdj').value=String(S.hijri);$('preMin').value=S.pre;$('swSunrise').checked=!!S.alarms.sunrise;
  KEYS.forEach(function(k){document.querySelector('#adjBox input[data-k="'+k+'"]').value=S.adj[k]});
  $('gpsInfo').textContent=S.gps?'الموقع: '+S.gps.lat.toFixed(4)+', '+S.gps.lng.toFixed(4):'';
  $('nativeOnly').style.display=HAS_NATIVE?'block':'none';$('webAlarmNote').style.display=HAS_NATIVE?'none':'block';
}
function changed(){save();syncSettings();render();if(mon)renderMonth();updateQibla();scheduleNative()}
$('citySel').onchange=function(){var v=this.value;if(v==='gps'){useGps();return}S.gps=null;S.cityIdx=+v;mon=null;changed()};
$('methodSel').onchange=function(){S.method=this.value;changed()};
$('asrSel').onchange=function(){S.asr=+this.value;changed()};
$('hijriAdj').onchange=function(){S.hijri=+this.value;changed()};
$('preMin').onchange=function(){S.pre=Math.max(0,Math.min(60,parseInt(this.value)||0));changed()};
$('swSunrise').onchange=function(){S.alarms.sunrise=this.checked?1:0;changed()};
$('adjBox').addEventListener('change',function(e){var k=e.target.dataset.k;if(!k)return;S.adj[k]=Math.max(-30,Math.min(30,parseInt(e.target.value)||0));changed()});
// ---- gps ----
function setGps(lat,lng){
  var near=null,bd=1e9;CITIES.forEach(function(c,i){var d=Prayer.distKaaba?0:0;var dd=Math.hypot(c[1]-lat,(c[2]-lng)*Math.cos(lat*Math.PI/180));if(dd<bd){bd=dd;near=c}});
  var eg=near&&near[4]==='egypt'&&bd<4;
  S.gps={lat:lat,lng:lng,name:'موقعي الحالي',method:eg?'egypt':(near&&bd<8?near[4]:'mwl')};mon=null;changed();toast('تم تحديد موقعك');
}
window.onNativeLocation=function(lat,lng){setGps(lat,lng)};
window.onNativeLocationError=function(msg){toast(msg||'تعذر تحديد الموقع')};
function useGps(){
  $('gpsInfo').textContent='جاري تحديد الموقع...';
  if(HAS_NATIVE){Native.requestLocation();return}
  if(!navigator.geolocation){toast('الموقع غير مدعوم');syncSettings();return}
  navigator.geolocation.getCurrentPosition(function(r){setGps(r.coords.latitude,r.coords.longitude)},function(){toast('تعذر تحديد الموقع، اختر مدينتك');syncSettings()},{timeout:15000});
}
$('gpsBtn').onclick=useGps;
// ---- qibla ----
var heading=null,qb=0,sensorOn=false;
function updateQibla(){
  var p=place();qb=Prayer.qibla(p.lat,p.lng);$('qCity').textContent=p.name;$('qDeg').textContent=ar(Math.round(qb))+'° من الشمال';
  $('qDist').textContent='المسافة إلى الكعبة: '+ar(Math.round(Prayer.distKaaba(p.lat,p.lng)))+' كم';drawDial();
}
function drawDial(){
  var h=heading==null?0:heading;
  $('dial').style.transform='rotate('+(-h)+'deg)';
  $('kaaba').style.transform='rotate('+(qb-h)+'deg)';
  var diff=heading==null?null:Math.abs(((qb-heading+540)%360)-180);
  $('qHelp').textContent=heading==null?'لا توجد بوصلة متاحة. اتجاه القبلة '+ar(Math.round(qb))+'° من الشمال الحقيقي (الشمال في أعلى الدائرة). استخدم بوصلة أخرى أو ضع الشمال أمامك ثم انظر إلى الزاوية.':(diff<4?'أنت في اتجاه القبلة ✅':'أدر الهاتف حتى تصبح 🕋 في أعلى الشاشة. ضع الهاتف أفقيًا وبعيدًا عن المعادن والمغناطيس.');
}
if(!$('dial').dataset.d){$('dial').dataset.d=1;[['ش',0],['ق',90],['ج',180],['غ',270]].forEach(function(a){var e=document.createElement('i');e.textContent=a[0];e.style.transform='rotate('+a[1]+'deg)';$('dial').appendChild(e)})}
window.onHeading=function(h){heading=h;drawDial()};
function startCompass(){
  if(HAS_NATIVE){var pl=place();Native.setPlace(pl.lat,pl.lng);if(Native.hasCompass()){Native.startCompass()}else{heading=null;drawDial()}return}
  var ev=function(e){var h=null;if(e.webkitCompassHeading!=null)h=e.webkitCompassHeading;else if(e.absolute&&e.alpha!=null)h=(360-e.alpha)%360;if(h!=null){heading=h;drawDial()}};
  if(typeof DeviceOrientationEvent!=='undefined'&&DeviceOrientationEvent.requestPermission){DeviceOrientationEvent.requestPermission().then(function(r){if(r==='granted')window.addEventListener('deviceorientation',ev)}).catch(function(){})}
  else if(window.DeviceOrientationEvent){window.addEventListener('deviceorientationabsolute',ev,true);window.addEventListener('deviceorientation',ev,true)}
}
function stopCompass(){if(HAS_NATIVE)Native.stopCompass()}
$('qCalib').onclick=function(){toast('حرّك الهاتف في الهواء على شكل رقم 8 عدة مرات')};
// ---- alarms ----
function scheduleNative(){
  if(!HAS_NATIVE)return;
  var p=place(),now=Date.now(),dt=localDate(p,now),list=[],id=1;
  for(var i=0;i<10;i++){var d=addDays(dt,i),t=dayTimes(p,d.y,d.m,d.d);
    KEYS.forEach(function(k){
      if(!S.alarms[k])return;var ms=t[k].ms;
      if(S.pre>0&&k!=='sunrise'&&ms-S.pre*60000>now)list.push({id:id++,at:ms-S.pre*60000,title:'اقترب موعد صلاة '+NAMES[k],body:'بعد '+ar(S.pre)+' دقيقة | '+p.name,adhan:0});
      if(ms>now)list.push({id:id++,at:ms,title:'حان الآن موعد صلاة '+NAMES[k],body:p.name+' | '+f12(t[k].h),adhan:k==='sunrise'?0:1});
    });}
  try{Native.schedule(JSON.stringify(list));$('alarmInfo').textContent='تم جدولة '+ar(list.length)+' تنبيهًا للأيام العشرة القادمة. افتح التطبيق مرة كل أسبوع لتجديدها.'}catch(e){}
}
$('permBtn').onclick=function(){if(HAS_NATIVE){Native.requestPermissions();setTimeout(scheduleNative,1500)}};
// ---- nav ----
var navb=document.querySelectorAll('nav button');
navb.forEach(function(b){b.onclick=function(){
  navb.forEach(function(x){x.classList.remove('on')});b.classList.add('on');
  document.querySelectorAll('.screen').forEach(function(s){s.classList.remove('on')});$('s-'+b.dataset.s).classList.add('on');
  stopCompass();
  if(b.dataset.s==='qibla'){updateQibla();startCompass()}
  if(b.dataset.s==='month')renderMonth();
  if(b.dataset.s==='home')render();
}});
window.onNativeResume=function(){applyTheme();if($('s-qibla').classList.contains('on'))startCompass()};
render();updateQibla();scheduleNative();
})();
(function(){var h=(location.hash||'').slice(1).split('&')[0];if(h){var b=document.querySelector('nav button[data-s="'+h+'"]');if(b)b.click()}})();
