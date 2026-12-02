// Prayer times engine (offline). Astronomical algorithm (NOAA/Meeus low-precision, accuracy ~ <10 s).
(function(root){
var D=Math.PI/180;
function sin(d){return Math.sin(d*D)} function cos(d){return Math.cos(d*D)} function tan(d){return Math.tan(d*D)}
function asin(x){return Math.asin(x)/D} function acos(x){return Math.acos(x)/D} function atan2(y,x){return Math.atan2(y,x)/D}
function fix(a,b){a=a-b*Math.floor(a/b);return a<0?a+b:a}
function julian(y,m,d){ if(m<=2){y-=1;m+=12} var A=Math.floor(y/100),B=2-A+Math.floor(A/4);
  return Math.floor(365.25*(y+4716))+Math.floor(30.6001*(m+1))+d+B-1524.5; }
// sun declination and equation of time at Julian day jd (UT)
function sunPos(jd){
  var T=(jd-2451545.0)/36525;
  var L0=fix(280.46646+36000.76983*T+0.0003032*T*T,360);
  var M=fix(357.52911+35999.05029*T-0.0001537*T*T,360);
  var e=0.016708634-0.000042037*T;
  var C=(1.914602-0.004817*T-0.000014*T*T)*sin(M)+(0.019993-0.000101*T)*sin(2*M)+0.000289*sin(3*M);
  var tl=L0+C;
  var om=125.04-1934.136*T;
  var lam=tl-0.00569-0.00478*sin(om);
  var eps0=23+(26+((21.448-T*(46.815+T*(0.00059-T*0.001813))))/60)/60;
  var eps=eps0+0.00256*cos(om);
  var decl=asin(sin(eps)*sin(lam));
  var y=Math.pow(tan(eps/2),2);
  var Eq=4*(y*sin(2*L0)-2*e*sin(M)+4*e*y*sin(M)*cos(2*L0)-0.5*y*y*sin(4*L0)-1.25*e*e*sin(2*M))/D; // minutes
  return {decl:decl,eq:Eq};
}
var METHODS={
  egypt:{name:'الهيئة المصرية العامة للمساحة',fajr:19.5,isha:17.5},
  mwl:{name:'رابطة العالم الإسلامي',fajr:18,isha:17},
  makkah:{name:'أم القرى (مكة المكرمة)',fajr:18.5,ishaMin:90},
  karachi:{name:'جامعة العلوم الإسلامية بكراتشي',fajr:18,isha:18},
  isna:{name:'أمريكا الشمالية (ISNA)',fajr:15,isha:15},
  dubai:{name:'دبي',fajr:18.2,isha:18.2},
  kuwait:{name:'الكويت',fajr:18,isha:17.5},
  qatar:{name:'قطر',fajr:18,ishaMin:90}
};
// returns times as decimal hours (local clock) for date y,m,d at lat,lng with utc offset tz (hours)
function compute(y,m,d,lat,lng,tz,opt){
  opt=opt||{}; var M=METHODS[opt.method||'egypt'];
  var asrF=opt.asr===2?2:1; var adj=opt.adjust||{};
  var jd0=julian(y,m,d); // 0h UT
  function pos(h){return sunPos(jd0+(h-tz)/24)}
  function noonAt(){ var t=12; for(var i=0;i<3;i++){var p=pos(t); t=12-lng/15-p.eq/60+tz;} return t; }
  var noon=noonAt();
  function angleTime(angle,ccw,guess){ // time when sun is `angle` degrees below horizon (positive angle=below)
    var t=guess;
    for(var i=0;i<4;i++){
      var p=pos(t), cosH=(-sin(angle)-sin(lat)*sin(p.decl))/(cos(lat)*cos(p.decl));
      if(cosH>1||cosH<-1) return NaN;
      var H=acos(cosH)/15; var nn=12-lng/15-p.eq/60+tz; t=ccw?nn-H:nn+H;
    } return t;
  }
  function asrTime(){
    var t=noon+3;
    for(var i=0;i<4;i++){ var p=pos(t); var a=-atan2(1,asrF+tan(Math.abs(lat-p.decl)));
      var cosH=(sin(-a)*-1-sin(lat)*sin(p.decl)); // placeholder replaced below
      var ang=-atan2(1,asrF+tan(Math.abs(lat-p.decl))); // altitude angle negative of acot
      var alt=atan2(1,asrF+tan(Math.abs(lat-p.decl))); // altitude in degrees
      var c=(sin(alt)-sin(lat)*sin(p.decl))/(cos(lat)*cos(p.decl));
      if(c>1||c<-1) return NaN; t=12-lng/15-p.eq/60+tz+acos(c)/15; }
    return t;
  }
  var elev=opt.elevation||0; var horiz=0.833+0.0347*Math.sqrt(Math.max(0,elev));
  var r={};
  r.fajr=angleTime(M.fajr,true,noon-6);
  r.sunrise=angleTime(horiz,true,noon-6);
  r.dhuhr=noon;
  r.asr=asrTime();
  r.sunset=angleTime(horiz,false,noon+6);
  r.maghrib=r.sunset;
  r.isha=M.ishaMin? r.sunset+M.ishaMin/60 : angleTime(M.isha,false,noon+6);
  // high latitude fallback: night-fraction (1/7) if undefined
  var night=(isNaN(r.sunrise)||isNaN(r.sunset))?NaN:24-(r.sunset-r.sunrise);
  if(isNaN(r.fajr)&&!isNaN(night)) r.fajr=r.sunrise-night/7;
  if(isNaN(r.isha)&&!isNaN(night)) r.isha=r.sunset+night/7;
  // user-minute adjustments + standard safety margin on dhuhr (+1 min is NOT added; shown raw)
  r.dhuhr+= (opt.dhuhrMargin||0)/60;
  ['fajr','sunrise','dhuhr','asr','maghrib','isha'].forEach(function(k){ r[k]+=(adj[k]||0)/60; });
  r.midnight=r.sunset+((24-(r.sunset-r.sunrise)))/2;
  r.lastThird=r.sunset+((24-(r.sunset-r.sunrise)))*2/3;
  return r;
}
function fmt(h){ if(isNaN(h)) return '--:--'; h=fix(h+0.5/60,24); var hh=Math.floor(h),mm=Math.floor((h-hh)*60); return (hh<10?'0':'')+hh+':'+(mm<10?'0':'')+mm; }
// Qibla bearing from true north (Kaaba 21.422487N, 39.826206E)
function qibla(lat,lng){ var kl=21.422487,kg=39.826206; var dl=kg-lng;
  return fix(atan2(sin(dl)*cos(kl),cos(lat)*sin(kl)-sin(lat)*cos(kl)*cos(dl)),360); }
function distKaaba(lat,lng){ var R=6371,kl=21.422487,kg=39.826206,dp=(kl-lat)*D,dl=(kg-lng)*D;
  var a=Math.sin(dp/2)*Math.sin(dp/2)+Math.cos(lat*D)*Math.cos(kl*D)*Math.sin(dl/2)*Math.sin(dl/2); return 2*R*Math.asin(Math.sqrt(a)); }
root.Prayer={compute:compute,fmt:fmt,qibla:qibla,distKaaba:distKaaba,METHODS:METHODS,julian:julian};
if(typeof module!=='undefined') module.exports=root.Prayer;
})(typeof window!=='undefined'?window:globalThis);
