const fs=require("fs");const {clean,text,decode}=require("./clean.js");
const P="/tmp/dndsu/next/pages/";
const list=require("/tmp/dndsu/next/list_equipment.json");
const h0=fs.readFileSync("/tmp/dndsu/next/idx_equipment.html","utf8");
const fi=h0.indexOf("window.filterItems =");let j=fi+"window.filterItems =".length;let depth=0,k=j,st=false,inS=false,esc=false;
for(;k<h0.length;k++){const c=h0[k];if(inS){if(esc)esc=false;else if(c=="\\")esc=true;else if(c=='"')inS=false;continue}if(c=='"'){inS=true;continue}if(c=="{"){depth++;st=true}else if(c=="}"){depth--;if(st&&!depth){k++;break}}}
const FI=JSON.parse(h0.slice(j,k));
const out={};
for(const it of list){
  const slug=it.link.replace(/^\/equipment\//,"").replace(/\/$/,"");const f=P+"equipment__"+slug+".html";
  const e={id:it.id,name:it.title,group:it.group};const fx=FI[it.id]||{};
  if(fx.weapon_property)e.props=fx.weapon_property;if(fx.weapon_mastery&&fx.weapon_mastery.length)e.mastery=fx.weapon_mastery[0];
  if(!fs.existsSync(f)){out[it.id]=e;console.log("missing",slug);continue}
  const h=fs.readFileSync(f,"utf8");
  const t=decode((h.match(/<span data-copy="([^"]*)"/)||[])[1]||"");e.en=(t.match(/\[([^\]]+)\]\s*$/)||[])[1]||"";
  const ulS=h.indexOf("<ul class='params");const ul=h.slice(ulS,h.indexOf("</ul>",ulS));
  const lis=ul.split(/<li\b[^>]*>/).slice(1).map(x=>x.replace(/<\/li>\s*$/,""));
  const details=[];
  for(const li of lis){
    const km=li.match(/^\s*<strong>([\s\S]*?)<\/strong>([\s\S]*)$/);
    if(km){const key=text(km[1]).replace(/:$/,"");const val=text(km[2]);
      if(key=="Стоимость")e.cost=val;else if(key=="Вес")e.weight=val;
      else if(key=="Урон"){const m=val.match(/^(\d+к\d+|\d+)\s*,?\s*(.*)$/);if(m){e.dmg=m[1];e.dmgType=m[2].trim()}else e.dmgText=val}
      else if(key=="Класс защиты"){e.acText=val;}
      else details.push(`<p><b>${key}:</b> ${clean(km[2])}</p>`);
    }else if(/card-img/.test(li)||!text(li))continue;
    else if(text(li)==text(it.group)||/^(Простое|Воинское|Лёгкий|Средний|Тяжёлый|Щит)/.test(text(li))&&text(li).length<40){e.typeText=text(li)}
    else details.push(`<p>${clean(li)}</p>`);
  }
  // description outside params
  const d=h.slice(h.indexOf("</ul>",ulS),h.indexOf('<div class="card__footer">',ulS));
  const dd=clean(d);if(text(dd))details.push(dd);
  e.html=details.join("");
  // weapon extras
  if(/weapon/.test(it.group)){
    const ver=e.html.match(/наносите им не \d+к\d+, а (\d+к\d+)/);if(ver)e.versatile=ver[1];
    const rng=text(e.html).match(/дис\.?\s*(\d+)\/(\d+)/)||text(e.html).match(/(\d+)\/(\d+)/);if(rng)e.range=rng[1]+"/"+rng[2];
    const mm=text(e.html).match(/Мастерство:\s*([А-ЯЁа-яё]+)/);if(mm)e.masteryName=mm[1];
  }
  if(/armor|shield/.test(it.group)){
    const m=(e.acText||"").match(/^(\+?\d+)/);if(m)e.ac=m[1].startsWith("+")?+m[1]:+m[1];
    if(it.group=="shield")e.ac=2;
    e.dexMax=it.group=="light_armor"?99:it.group=="medium_armor"?2:it.group=="heavy_armor"?0:null;
    e.stealthDis=/Скрытность\)? с/.test(text(e.html))||/Скрытность<\/b>/.test(e.html);
    const s=text(e.html).match(/значение Силы меньше (\d+)/);if(s)e.strReq=+s[1];
  }
  out[it.id]=e;
}
fs.writeFileSync(__dirname+"/../data/equipment_raw.json",JSON.stringify(out,null,1));
const arr=Object.values(out);
console.log(arr.length);
arr.filter(e=>/weapon|armor|shield/.test(e.group)&&e.cost).forEach(e=>console.log(e.id,e.name,e.group,e.dmg||"",e.dmgType||"",(e.props||[]).join(","),e.mastery||"",e.masteryName||"",e.versatile||"",e.range||"",e.ac||"",e.dexMax??"",e.strReq||"",e.stealthDis?"stealthDis":""));
