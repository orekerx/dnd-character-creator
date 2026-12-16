// Scraper: official creature stat blocks tied to character options (next.dnd.su, 2024).
// Usage: node scripts/parse_creatures.js  [--offline]
// Raw HTML is cached in data/raw_creatures/ (re-runs don't refetch). Output: data/creatures.json
// Never invents stats: anything absent on the page stays null and is listed in `missing`.
const fs=require("fs"),path=require("path");const {clean,text,decode}=require("./clean.js");
const BASE="https://next.dnd.su";
const RAW=path.join(__dirname,"../data/raw_creatures");
const OUT=path.join(__dirname,"../data/creatures.json");
const UA="Mozilla/5.0 (compatible; character-builder)";
const OFFLINE=process.argv.includes("--offline");
fs.mkdirSync(RAW,{recursive:true});

// ---------- fetching (polite, cached) ----------
let lastReq=0;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function cacheName(url){return url.replace(/^https?:\/\/[^/]+\//,"").replace(/[^a-z0-9\-]+/gi,"_").replace(/^_|_$/g,"")+".html"}
async function get(url){
  const f=path.join(RAW,cacheName(url));
  if(fs.existsSync(f))return fs.readFileSync(f,"utf8");
  if(OFFLINE)throw new Error("not cached: "+url);
  const wait=1200-(Date.now()-lastReq);if(wait>0)await sleep(wait);
  lastReq=Date.now();
  for(let a=0;a<3;a++){
    try{
      const r=await fetch(url,{headers:{"User-Agent":UA,"Accept-Language":"ru"}});
      if(r.status==404)throw Object.assign(new Error("404 "+url),{fatal:true});
      if(!r.ok)throw new Error(r.status+" "+url);
      const h=await r.text();fs.writeFileSync(f,h);process.stdout.write(".");return h;
    }catch(e){if(e.fatal||a==2)throw e;await sleep(3000*(a+1))}
  }
}

// ---------- bestiary list (window.LIST embedded in the list page; filtering is client-side) ----------
function parseList(h){
  const i=h.indexOf("window.LIST = ");if(i<0)throw new Error("window.LIST not found");
  const j=h.indexOf("</script>",i);return JSON.parse(h.slice(i+14,j).trim().replace(/;\s*$/,""));
}
// filter codes taken from the page's own filter widgets
const CH_CODES={"9":"0","10":"0","11":"1/8","12":"1/4","13":"1/2","14":"1","15":"2","16":"3","17":"4","18":"5","19":"6"}; // CR 2–6: Circle of the Moon only
const SRC={"301":"Player's Handbook 2024","302":"Dungeon Master's Guide 2024","303":"Monster Manual 2024","305":"Forgotten Realms: Adventures in Faerun","306":"Eberron: Forge of the Artificer","307":"Netheril's Fall","308":"Astarion's Book of Hungers","309":"Lorwyn: First Light","313":"Ravenloft: The Horrors Within","315":"Arcana Unleashed","317":"Arcana Unleashed: Deadfall","318":"World of Warcraft"};
const SRC_SHORT={"Player's Handbook 2024":"PH24","Dungeon Master's Guide 2024":"DMG24","Monster Manual 2024":"MM24","Eberron: Forge of the Artificer":"EFA","Ravenloft: The Horrors Within":"RTW","Arcana Unleashed":"AU","Forgotten Realms: Heroes of Faerûn":"FRHoF","Astarion's Book of Hungers":"ABH","Lorwyn: First Light":"LFL"};
const EXCLUDED_SOURCES=new Set(["318"]); // World of Warcraft — excluded project-wide

// ---------- stat block parsing ----------
const ABIL={"СИЛ":"str","ЛОВ":"dex","ТЕЛ":"con","ИНТ":"int","МДР":"wis","ХАР":"cha"};
const SIZES={"крошечный":"Tiny","маленький":"Small","средний":"Medium","большой":"Large","огромный":"Huge","громадный":"Gargantuan"};
function stripLinks(html){return html.replace(/<sup>\s*(<a[^>]*>)?\s*\?\s*(<\/a>)?\s*<\/sup>/g,"").replace(/<\/?a\b[^>]*>/g,"")}
function cleanBlock(raw){return stripLinks(clean(raw.replace(/<span class='article-body__monster-[a-z\-]+__name'[^>]*>([\s\S]*?)<\/span>/g,"<b>$1</b>").replace(/<sup><span[^>]*tooltip-for[^>]*>\?<\/span><\/sup>/g,"").replace(/<sup><a[^>]*>\?<\/a><\/sup>/g,"")))}
function crNum(s){if(s==null)return null;if(/^\d+\/\d+$/.test(s)){const [a,b]=s.split("/");return +a/+b}return isNaN(+s)?null:+s}
function sgnNum(s){if(s==null)return null;const m=String(s).replace(/−/g,"-").match(/[+\-]?\d+/);return m?+m[0]:null}

function parseCreature(h,url){
  const miss=[];
  const cs=h.indexOf('<div class="card__header">');if(cs<0)throw new Error("no card: "+url);
  const t=decode((h.slice(cs).match(/<span data-copy="([^"]*)"/)||[])[1]||"");
  const name=t.split(" [")[0].trim();const en=(t.match(/\[([^\]]+)\]\s*$/)||[])[1]||null;
  const hdr=h.slice(cs,h.indexOf("</h2>",cs));
  const sources=[];hdr.replace(/class='source-plaque[^']*' title="([^"]*)"/g,(m,s)=>{s=decode(s);if(!/2014|^Monster Manual$|^Player's Handbook$/.test(s))sources.push(s)});
  const ulS=h.indexOf("<ul class='params",cs);const ulE=h.indexOf('<div class="card__footer">',ulS);
  const ul=h.slice(ulS,ulE).replace(/<\/ul>\s*$/,"");
  // top-level <li> of the params list (section bodies contain <p>, not <li>)
  const lis=[];const re=/<li class=['"]([^'"]*)['"]\s*>/g;let m;const starts=[];
  while(m=re.exec(ul)){starts.push({cls:m[1],i:m.index,b:re.lastIndex})}
  for(let k=0;k<starts.length;k++){const e=k+1<starts.length?starts[k+1].i:ul.length;let raw=ul.slice(starts[k].b,e);
    if(/monster__section/.test(starts[k].cls)){const d=raw.indexOf("article-body__monster__section-body");const c=raw.indexOf("</div>",d);if(d>=0&&c>0)raw=raw.slice(0,c+6)} // drop lore text that follows the last section
    lis.push({cls:starts[k].cls,raw:raw.replace(/<\/li>\s*(<\/ul>)?\s*$/,"")})}
  const blockHtml=lis.map(l=>`<li class='${l.cls}'>${l.raw}</li>`).join("");
  const noSup=x=>x.replace(/<sup>[\s\S]*?<\/sup>/g,"");
  const P={};const sections=[];let sta=null,acIni=null,abil=null,intro=[];
  for(const li of lis){
    if(li.cls=="size-type-alignment"){sta=text(noSup(li.raw));continue}
    if(/armor-class-and-initiative/.test(li.cls)){acIni=li.raw;continue}
    if(li.cls=="abilities"){abil=li.raw;continue}
    if(/monster__section/.test(li.cls)){
      const title=text((li.raw.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)||[])[1]||"");
      const body=li.raw.replace(/^[\s\S]*?<\/h3>/,"").replace(/<div class="article-body__monster__section-body">/,"").replace(/<\/div>\s*$/,"");
      sections.push({title,body});continue}
    const km=li.raw.match(/^\s*<strong>([\s\S]*?)<\/strong>([\s\S]*)$/);
    if(km){P[text(km[1]).replace(/:$/,"")]={raw:km[2],text:text(noSup(km[2])).replace(/\s+([,;])/g,"$1")}}
    else intro.push(li);
  }
  // size / type / alignment: "Средний Зверь, без мировоззрения"
  let size=null,type=null,alignment=null,swarm=false;
  if(sta){const c=sta.lastIndexOf(",");alignment=c>=0?sta.slice(c+1).trim():null;const st=c>=0?sta.slice(0,c).trim():sta;
    const sm=st.match(/^((?:Крошечн|Маленьк|Средн|Больш|Огромн|Громадн)[а-яё]*(?:\s+(?:или|рой)\s+[а-яё]+)*)\s+(.*)$/i);
    if(sm){size=sm[1];type=sm[2]}else{type=st;miss.push("size")}
    if(size&&/\sрой\s/i.test(size)){swarm=true;if(/^Звер/i.test(type))type="Зверь"}}
  else miss.push("size","type","alignment");
  let sizeEn=null;if(size){const st=size.split(/\s+(?:или|рой)\s+/i)[0].toLowerCase().slice(0,5);for(const k in SIZES)if(k.startsWith(st))sizeEn=SIZES[k]}
  // AC + initiative
  let ac=null,acNote=null,acText=null,initiative=null,initText=null;
  if(acIni){
    const a=acIni.match(/subsection-ac">\s*<strong>[^<]*<\/strong>([\s\S]*?)<\/span>\s*<span class="subsection-initiative/)||acIni.match(/subsection-ac">\s*<strong>[^<]*<\/strong>([\s\S]*?)<\/span>/);
    acText=a?text(a[1]):null;
    const i=acIni.match(/subsection-initiative">\s*<strong>[^<]*<\/strong>([\s\S]*)/);
    initText=i?text(i[1].replace(/<span class="svg[\s\S]*?<\/span>/g,"")):null;
  }else if(P["Класс Защиты"]){acText=P["Класс Защиты"].text}
  if(acText){const am=acText.match(/^(\d+)\s*(?:\((.*)\))?\s*$/);if(am){ac=+am[1];acNote=am[2]||null}else{acNote=acText}}
  if(initText){const im=initText.match(/^([+\-−]\d+)/);initiative=im?sgnNum(im[1]):null}
  // HP: "11 (2к8 + 2)" → hp 11, hpFormula "2к8 + 2"; formula-only text stays in hpText
  let hp=null,hpFormula=null,hpText=P["Хиты"]?P["Хиты"].text:null;
  if(hpText){const hm=hpText.match(/^(\d+)\s*(?:\(([^)]*)\))?\s*$/);if(hm){hp=+hm[1];hpFormula=hm[2]?hm[2].replace(/\s+/g," ").trim():null}}
  // speed
  const speed={walk:null,fly:null,swim:null,climb:null,burrow:null,hover:false};const speedText=P["Скорость"]?P["Скорость"].text:null;let speedNote=null;
  if(speedText){
    for(const part of speedText.split(/,\s*/)){
      const n=(part.match(/(\d+)\s*фут/)||[])[1];const v=n!=null?+n:null;
      const note=(part.match(/\(([^)]*)\)/)||[])[1];
      if(/полёт|полет/i.test(part)){speed.fly=v;if(/парит|парение/i.test(part))speed.hover=true;else if(note)speedNote=Object.assign(speedNote||{},{fly:note})}
      else if(/плава/i.test(part))speed.swim=v;else if(/лаза/i.test(part))speed.climb=v;else if(/копа/i.test(part))speed.burrow=v;
      else if(speed.walk==null&&/^\s*\d+\s*фут/.test(part))speed.walk=v;
    }
  }
  // abilities (+ saves: the site's table lists mod and save; save != mod => proficient save)
  const abilities={str:null,dex:null,con:null,int:null,wis:null,cha:null};const saveTbl={};
  if(abil){const r=/<div class='title'>([^<]+)<\/div><div class='value'>([^<]*)<\/div>\s*<div class='mod'>([^<]*)<\/div><div class='save'>([^<]*)<\/div>/g;let a;
    while(a=r.exec(abil)){const k=ABIL[a[1].trim()];if(!k)continue;const v=a[2].trim();abilities[k]=/^\d+$/.test(v)?+v:null;saveTbl[k]={mod:sgnNum(a[3]),save:sgnNum(a[4])}}}
  let saves=null;for(const k in saveTbl){if(saveTbl[k].save!=null&&saveTbl[k].mod!=null&&saveTbl[k].save!==saveTbl[k].mod){(saves=saves||{})[k]=saveTbl[k].save}}
  // skills
  let skills=null;if(P["Навыки"]){const r=/([А-ЯЁа-яё][А-ЯЁа-яё \-]*?)\s*([+\-−]\d+)/g;let s;while(s=r.exec(P["Навыки"].text)){(skills=skills||{})[s[1].trim()]=sgnNum(s[2])}}
  const tx=k=>P[k]?P[k].text:null;
  const byPre=re=>{const k=Object.keys(P).find(k=>re.test(k));return k?P[k]:null};
  const resist=(byPre(/^Сопротивлени/)||{}).text||null;
  const vuln=(byPre(/^Уязвимост/)||{}).text||null;
  // 2024 format: "Иммунитеты Яд; <strong>Отравленный</strong>, …" — damage types plain, conditions in <strong>
  let immune=null,condImm=null;const im=byPre(/^Иммунитет/);
  if(im){for(const part of im.raw.split(";")){const t=text(noSup(part)).replace(/\s+,/g,",");if(!t)continue;
    if(/<strong>/.test(part))condImm=condImm?condImm+", "+t:t;else immune=immune?immune+", "+t:t}}
  const senses=tx("Чувства");let passive=null;if(senses){const pm=senses.match(/пассивное Восприятие\s*(\d+)/i);passive=pm?+pm[1]:null}
  const languages=tx("Языки");
  let cr=null,xp=null,pb=null;const crText=tx("Опасность");
  if(crText){const cm=crText.match(/^(\d+(?:\/\d+)?)/);cr=cm?cm[1]:null;const xm=crText.match(/\(([\d\s]+)\s*опыта/i);xp=xm?+xm[1].replace(/\s/g,""):null;const bm=crText.match(/БВ\s*([+\-−]\d+)/);pb=bm?sgnNum(bm[1]):null}
  // sections → named entries
  const secKey=t=>/^Особенност/i.test(t)?"traits":/^Бонусн/i.test(t)?"bonus":/^Реакц/i.test(t)?"reactions":/^Действ/i.test(t)?"actions":"other";
  const out={traits:[],actions:[],bonus:[],reactions:[]};const extraSections=[];
  for(const s of sections){
    const key=secKey(s.title);const items=[];
    const pr=/<p class="article-body__(?:feature|monster-[a-z\-]+)[^"]*">([\s\S]*?)<\/p>/g;let p;let introHtml=s.body;
    while(p=pr.exec(s.body)){
      const nm=p[1].match(/<span class='article-body__(?:feature-name|monster-[a-z\-]+__name)'[^>]*>([\s\S]*?)<\/span>\.?/);
      const nmText=nm?text(nm[1]):null;const rest=nm?p[1].replace(nm[0],""):p[1];
      items.push({name:nmText,text:text(noSup(rest)).replace(/^\.\s*/,""),html:cleanBlock(rest).replace(/^\s*\.\s*/,"")});
      introHtml=introHtml.replace(p[0],"");
    }
    const introT=text(introHtml);
    if(key=="other"){extraSections.push({title:s.title,intro:introT||null,items});continue}
    if(introT)items.unshift({name:null,text:introT,html:cleanBlock(introHtml)});
    out[key].push(...items);
  }
  // cleaned html of the stat block (links stripped to text, ability table simplified)
  const html=cleanBlock(blockHtml.replace(/<li class='abilities'>[\s\S]*?<\/li>/,()=>{
    const r=Object.values(abilities).map(v=>`<td>${v??"—"}</td>`).join("");
    return `<li><table><tr><th>СИЛ</th><th>ЛОВ</th><th>ТЕЛ</th><th>ИНТ</th><th>МДР</th><th>ХАР</th></tr><tr>${r}</tr></table></li>`}));
  const id=(url.match(/bestiary\/([^/?#]+)/)||[])[1]||null;
  const known=/^(Класс Защиты|Хиты|Скорость|Навыки|Сопротивлени|Уязвимост|Иммунитет|Чувства|Языки|Опасность|Снаряжение|Среда обитания|Сокровища)/;
  const extraParams={};for(const k in P)if(!known.test(k))extraParams[k]=P[k].text;
  const o={id,name,en,url:url.replace(/\/?$/,"/"),source:sources[0]||null,sources,size,sizeEn,type,alignment,swarm,sizeTypeText:sta,
    ac,acNote,acText,initiative,initText,hp,hpFormula,hpText,speed,speedText,speedNote,abilities,saves,skills,
    resist,vuln,immune,condImm,gear:tx("Снаряжение"),senses,passive,languages,
    cr,crNum:crNum(cr),xp,pb,crText,habitat:tx("Среда обитания"),treasure:tx("Сокровища"),
    traits:out.traits,actions:out.actions,bonus:out.bonus,reactions:out.reactions};
  if(extraSections.length)o.extraSections=extraSections;
  if(Object.keys(extraParams).length)o.extraParams=extraParams;
  {const il=intro.map(l=>text(l.raw)).filter(Boolean);if(il.length)o.introLines=il}
  o.html=html;
  // record missing values (never filled in)
  for(const k of ["size","type","ac","hp","cr","senses","languages"])if(o[k]==null&&!miss.includes(k))miss.push(k);
  for(const k in abilities)if(abilities[k]==null)miss.push("abilities."+k);
  if(speedText==null)miss.push("speed");
  o.missing=miss;
  return o;
}
module.exports={parseCreature,parseList};

// ---------- formulas for companion / summoned stat blocks ----------
// Hand-encoded from the verbatim page text. Each encoding is guarded by `must` substrings taken from the
// page: if the page text changes and no longer contains them, the formula is NOT attached and an error is reported.
// Variables: rangerLevel, artificerLevel, spellLevel (slot level), pb (owner's proficiency bonus),
// wisMod / intMod (owner's modifiers), spellAttack (owner's spell attack modifier), spellSaveDC (owner's spell save DC).
const COMPANION_COMMON={
  ac:{base:13,plus:["wisMod"]},
  pb:{value:"pb",note:"БВ равен вашему Бонусу владения"},
  checksAndSaves:{plus:["pb"],from:"Первичная связь"},
};
const FORMULAS={
  "20072-beast-of-the-land":{owner:"ranger",must:{acText:"13 + ваш модификатор Мудрости",hpText:"5 + ваш уровень Следопыта, умноженный на 5",crText:"БВ равен вашему Бонусу владения","actions.Удар зверя":"1к8 + 2 + ваш модификатор Мудрости","traits.Первичная связь":"Добавляйте ваш Бонус владения ко всем проверкам характеристик и спасброскам"},
    f:{...COMPANION_COMMON,hp:{base:5,perLevel:5,level:"rangerLevel",hitDie:8,hitDiceCount:"rangerLevel"},
      attacks:[{name:"Удар зверя",kind:"melee",reach:5,hit:"spellAttack",damage:[{dice:1,die:8,flat:2,plus:["wisMod"],type:["Дробящий","Колющий","Рубящий"],typeChoice:"при вызове зверя"}],
        extra:[{when:"движется по прямой к цели не меньше 20 футов перед попаданием",dice:1,die:6,type:"тот же",condition:"Опрокинутый, если цель Большая или меньше"}]}]}},
  "20073-beast-of-the-land":{owner:"ranger",must:{acText:"13 + ваш модификатор Мудрости",hpText:"5 + ваш уровень Следопыта, умноженный на 5",crText:"БВ равен вашему Бонусу владения","actions.Удар зверя":"1к6 + 2 + ваш модификатор Мудрости","traits.Первичная связь":"Добавляйте ваш Бонус владения"},
    f:{...COMPANION_COMMON,hp:{base:5,perLevel:5,level:"rangerLevel",hitDie:8,hitDiceCount:"rangerLevel"},
      attacks:[{name:"Удар зверя",kind:"melee",reach:5,hit:"spellAttack",damage:[{dice:1,die:6,flat:2,plus:["wisMod"],type:["Дробящий","Колющий"],typeChoice:"при вызове зверя"}],
        onHit:{condition:"Схваченный",escapeDC:"spellSaveDC"}}]}},
  "20074-beast-of-the-land":{owner:"ranger",must:{acText:"13 + ваш модификатор Мудрости",hpText:"4 + ваш уровень Следопыта, умноженный на 4",crText:"БВ равен вашему Бонусу владения","actions.Удар зверя":"1к4 + 3 + ваш модификатор Мудрости","traits.Первичная связь":"Добавляйте ваш Бонус владения"},
    f:{...COMPANION_COMMON,hp:{base:4,perLevel:4,level:"rangerLevel",hitDie:6,hitDiceCount:"rangerLevel"},
      attacks:[{name:"Удар зверя",kind:"melee",reach:5,hit:"spellAttack",damage:[{dice:1,die:4,flat:3,plus:["wisMod"],type:["Рубящий"]}]}]}},
  "20906-otherwordly-steed":{owner:"spell",must:{acText:"10 + 1 за каждый уровень заклинания",hpText:"5 + 10 за каждый уровень заклинания",speedText:"Полёта 60 футов (если уровень заклинания 4 и выше)","actions.Потусторонний наскок":"1к8 + уровень заклинания","bonus.*Взгляд падшего":"Сл равна вашей Сл спасброска заклинаний","bonus.*Исцеляющее прикосновение":"2к8 + уровень заклинания"},
    f:{ac:{base:10,perSpellLevel:1},hp:{base:5,perSpellLevel:10,hitDie:10,hitDiceCount:"spellLevel"},
      speed:{fly:{value:60,minSpellLevel:4}},
      creatureTypeChoice:["Исчадие","Небожитель","Фея"],
      attacks:[{name:"Потусторонний наскок",kind:"melee",reach:5,hit:"spellAttack",damage:[{dice:1,die:8,plus:["spellLevel"],typeByCreatureType:{"Небожитель":"Излучение","Фея":"Психический","Исчадие":"Некротический"}}]}],
      effects:[{name:"Взгляд падшего",onlyType:"Исчадие",recharge:"Долгий отдых",action:"bonus",save:"wis",dc:"spellSaveDC",range:60,fail:"Испуганный до конца вашего следующего хода"},
        {name:"Исцеляющее прикосновение",onlyType:"Небожитель",recharge:"Долгий отдых",action:"bonus",range:5,heal:{dice:2,die:8,plus:["spellLevel"]}},
        {name:"Шаг феи",onlyType:"Фея",recharge:"Долгий отдых",action:"bonus",teleport:60}]}},
  "27372-steel-defender":{owner:"artificer",must:{acText:"12 + ваш модификатор Интеллекта",hpText:"5 + ваш уровень Артефактора, умноженный на 5","actions.Силовой разрыв":"1к8 + 2 + ваш модификатор Интеллекта","actions.Ремонт (3/день)":"2к8 + ваш модификатор Интеллекта","traits.Стальная связь":"Добавляйте ваш Бонус владения ко всем проверкам характеристик и спасброскам"},
    f:{ac:{base:12,plus:["intMod"]},hp:{base:5,perLevel:5,level:"artificerLevel",hitDie:8,hitDiceCount:"artificerLevel"},
      checksAndSaves:{plus:["pb"],from:"Стальная связь"},
      attacks:[{name:"Силовой разрыв",kind:"melee",reach:5,hit:"spellAttack",damage:[{dice:1,die:8,flat:2,plus:["intMod"],type:["Силовой"]}]}],
      effects:[{name:"Ремонт",uses:"3/день",range:5,heal:{dice:2,die:8,plus:["intMod"]}},{name:"Отражение атаки",action:"reaction",range:5,effect:"атака с Помехой"}]}},
  "27369-eldritch-cannon":{owner:"artificer",must:{acText:"18",hpText:"5 × ваш уровень Артефактора","actions.Огнемёт":"2к8 урона Огнём","actions.Силовая баллиста":"2к8 Силового урона","actions.Защитник":"1к8 + ваш модификатор Интеллекта (минимум 1)"},
    f:{hp:{base:0,perLevel:5,level:"artificerLevel",repair:"Починка восстанавливает 2к8 Хитов"},
      attacks:[{name:"Силовая баллиста",kind:"ranged spell",range:120,hit:"spellAttack",damage:[{dice:2,die:8,type:["Силовой"]}],onHit:{push:5}}],
      effects:[{name:"Огнемёт",area:"Конус 15 футов",save:"dex",dc:"spellSaveDC",damage:{dice:2,die:8,type:"Огонь"},success:"половина"},
        {name:"Защитник",area:"10 футов",tempHp:{dice:1,die:8,plus:["intMod"],min:1}}]}},
  "31225-reanimated-companion":{owner:"artificer",must:{acText:"10 + ваш модификатор Интеллекта",hpText:"5 + ваш уровень Артефактора, умноженный на 5","actions.Ужасающий замах":"1к4 плюс ваш модификатор Интеллекта","traits.*Взрыв смерти":"Сл равна вашей Сл спасброска заклинаний"},
    f:{ac:{base:10,plus:["intMod"]},hp:{base:5,perLevel:5,level:"artificerLevel",hitDie:8,hitDiceCount:"artificerLevel"},
      attacks:[{name:"Ужасающий замах",kind:"melee",reach:5,hit:"spellAttack",damage:[{dice:1,die:4,plus:["intMod"],type:["Некротический"]}],onHit:{effect:"цель не может совершать Провоцированные атаки до начала её следующего хода"}}],
      effects:[{name:"Взрыв смерти",trigger:"смерть спутника",area:"Эманация 10 футов",save:"dex",dc:"spellSaveDC",damage:{dice:2,die:4,type:"Некротический"},success:"половина"}]}},
  "27366-homunculus-servant":{owner:"spell",must:{acText:"13",hpText:"5 + 5 за каждый уровень заклинания","actions.Силовой удар":"1к6 + уровень заклинания","traits.Магическая связь":"Вы добавляете уровень заклинания ко всем проверкам характеристик и спасброскам"},
    f:{hp:{base:5,perSpellLevel:5,hitDie:4,hitDiceCount:"spellLevel"},checksAndSaves:{plus:["spellLevel"],from:"Магическая связь"},
      attacks:[{name:"Силовой удар",kind:"melee or ranged",reach:5,range:30,hit:"spellAttack",damage:[{dice:1,die:6,plus:["spellLevel"],type:["Силовой"]}]}]}},
};
function findText(o,key){
  if(!key.includes("."))return o[key]||"";
  const [sec,nm]=key.split(/\.(.*)/s);
  // "*Name" = entry whose name starts with Name
  const it=nm.startsWith("*")?o[sec].find(x=>(x.name||x.text||"").startsWith(nm.slice(1))):o[sec].find(x=>x.name==nm);
  return it?it.text:"";
}
function attachFormulas(o,errors){
  const spec=FORMULAS[o.id];if(!spec){errors.push(o.id+": no formula spec");return}
  const bad=Object.entries(spec.must).filter(([k,v])=>!findText(o,k).includes(v));
  if(bad.length){errors.push(o.id+": page text changed, formulas not attached: "+bad.map(b=>b[0]).join(", "));o.formulas=null;return}
  const f=JSON.parse(JSON.stringify(spec.f));
  // keep verbatim texts next to the machine form
  if(f.ac)f.ac.text=o.acText;if(f.hp)f.hp.text=o.hpText;if(f.pb)f.pb.text=o.crText;
  if(f.speed)f.speed.text=o.speedText;
  for(const a of f.attacks||[]){const it=[...o.actions,...o.bonus].find(x=>x.name==a.name);a.text=it?it.text:null}
  for(const e of f.effects||[]){const it=[...o.traits,...o.actions,...o.bonus,...o.reactions].find(x=>x.name==e.name||(x.name==null&&(x.text||"").startsWith(e.name))||(x.name||"").startsWith(e.name));e.text=it?it.text:null}
  if(f.checksAndSaves){const it=o.traits.find(x=>x.name==f.checksAndSaves.from);f.checksAndSaves.text=it?it.text:null}
  o.formulas=f;
}

// ---------- main ----------
async function main(){
  const listUrl=BASE+"/bestiary/?type=22&challenge=0+0125+025+05+1";
  const L=parseList(await get(listUrl));
  const errors=[];const src=c=>c.filter_source.filter(s=>!EXCLUDED_SOURCES.has(s)).map(s=>SRC[s]||s);
  const beastCards=L.cards.filter(c=>c.filter_type.includes("22")&&c.filter_challenge.some(x=>CH_CODES[x])&&!c.filter_source.every(s=>EXCLUDED_SOURCES.has(s)));
  const excluded=L.cards.filter(c=>c.filter_type.includes("22")&&c.filter_challenge.some(x=>CH_CODES[x])&&c.filter_source.every(s=>EXCLUDED_SOURCES.has(s))).map(c=>c.title+" ("+c.link+", "+c.filter_source.map(s=>SRC[s]).join(",")+")");
  const byLink=Object.fromEntries(L.cards.map(c=>[c.link.replace(/\/$/,""),c]));
  const cache={};
  async function load(link,extra){
    link=link.replace(/^https?:\/\/next\.dnd\.su/,"").replace(/[#?].*$/,"").replace(/\/$/,"");
    if(cache[link])return Object.assign(cache[link],extra||{});
    try{
      const o=parseCreature(await get(BASE+link+"/"),BASE+link+"/");
      const c=byLink[link];if(c){o.listSources=src(c);o.noFly=c.filter_speed.includes("-3");}
      if(o.source)o.sourceShort=SRC_SHORT[o.source]||null;
      Object.assign(o,extra||{});cache[link]=o;return o;
    }catch(e){errors.push(link+": "+e.message);return null}
  }
  // 1. Wild Shape beasts
  const beasts=[];
  for(const c of beastCards){const o=await load(c.link);if(o){o.wildShape={maxCr:o.crNum,fly:o.speed.fly!=null};if(o.crNum>1)o.wildShape.moonOnly=true;beasts.push(o)}}
  // read app_data for links (familiar forms, pact of chain, steed, companions, artificer)
  const A=JSON.parse(fs.readFileSync(path.join(__dirname,"../data/app_data.json"),"utf8"));
  const links=h=>[...new Set(((h||"").match(/\/bestiary\/\d+-[a-z\-]+/g)||[]))];
  // 3. familiars
  const ff=A.spells.find(s=>s.en=="Find Familiar");const familiars=[];
  for(const l of links(ff&&ff.html)){const o=await load(l);if(o){o.via=[...(o.via||[]),"find-familiar"];if(!familiars.includes(o))familiars.push(o)}}
  const chain=((A.special&&A.special["warlock/invocations"])||[]).find(i=>/Договор цепи/.test(i.name));
  for(const l of links(chain&&chain.html)){const o=await load(l);if(o){o.via=[...new Set([...(o.via||[]),"pact-of-chain"])];if(!familiars.includes(o))familiars.push(o)}}
  // 2. Beast Master companions
  const ranger=A.classes.find(c=>c.id=="ranger");const bm=ranger.subclasses.find(s=>s.id=="beastmaster");
  const companions=[];
  for(const ft of bm.features)for(const l of links(ft.html)){const o=await load(l,{owner:"ranger/beastmaster",feature:ft.title});if(o&&!companions.includes(o))companions.push(o)}
  // 4. Find Steed
  const fs_=A.spells.find(s=>s.en=="Find Steed");const steeds=[];
  for(const l of links(fs_&&fs_.html)){const o=await load(l,{owner:"spell/find-steed",spellLevel:fs_.level});if(o)steeds.push(o)}
  // 5. Artificer subclass creatures (+ artificer spell Homunculus Servant)
  const other=[];const art=A.classes.find(c=>c.id=="artificer");
  for(const sc of art.subclasses)for(const ft of sc.features)for(const l of links(ft.html)){const o=await load(l,{owner:"artificer/"+sc.id,feature:ft.title});if(o&&!other.includes(o))other.push(o)}
  for(const s of A.spells.filter(s=>s.source=="EFA"))for(const l of links(s.html)){const o=await load(l,{owner:"spell/"+s.en});if(o&&!other.includes(o)&&!beasts.includes(o)&&!familiars.includes(o))other.push(o)}
  for(const o of [...companions,...steeds,...other])attachFormulas(o,errors);
  const beastIds=new Set(beasts.map(b=>b.id));
  const res={generated:new Date().toISOString(),source:BASE,
    notes:{beasts:"Звери ПО 0–6 из бестиария next.dnd.su (книги 2024). ПО 2–6 — только Круг луны (wildShape.moonOnly=true). wildShape.fly=false — нет скорости полёта.",
      familiars:"Формы фамильяра из текста «Обретение фамильяра» (via find-familiar) и «Договор цепи» (via pact-of-chain). По тексту заклинания допускается также любой Зверь с ПО 0 — см. familiarAlsoAny.",
      missing:"Поля, отсутствующие на странице, = null и перечислены в missing; значения не додумываются."},
    familiarAlsoAny:{spell:"Find Familiar",type:"Зверь",cr:"0",ids:beasts.filter(b=>b.cr=="0").map(b=>b.id)},
    beasts,companions,familiars,steeds,other,excluded,errors};
  fs.writeFileSync(OUT,JSON.stringify(res));
  console.log("\nbeasts",beasts.length,"companions",companions.length,"familiars",familiars.length,"steeds",steeds.length,"other",other.length,"errors",errors.length,"size",(fs.statSync(OUT).size/1024|0)+"KB");
  if(errors.length)console.log(errors.join("\n"));
}
if(require.main===module)main().catch(e=>{console.error(e);process.exit(1)});
