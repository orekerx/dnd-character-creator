// Combine raw parsed data into compact app data
const fs=require("fs");const path=require("path");
const {text,decode,clean}=require("./clean.js");const {parseOptions}=require("./equip_options.js");
const D=p=>JSON.parse(fs.readFileSync(path.join(__dirname,"../data",p),"utf8"));
const OFFICIAL={"Player's Handbook 2024":"PH24","Eberron: Forge of the Artificer":"EFA","Forgotten Realms: Heroes of Faerun":"FRHoF","Ravenloft: The Horrors Within":"RTW","Arcana Unleashed":"AU","Astarion's Book of Hungers":"ABH","Lorwyn: First Light":"LFL"};
const SRC_NAMES={PH24:"Книга игрока 2024",EFA:"Eberron: Forge of the Artificer",FRHoF:"Forgotten Realms: Heroes of Faerûn",RTW:"Ravenloft: The Horrors Within",AU:"Arcana Unleashed",ABH:"Astarion's Book of Hungers",LFL:"Lorwyn: First Light"};
const src=s=>OFFICIAL[s]||null;
const AB={"Сила":"str","Ловкость":"dex","Телосложение":"con","Интеллект":"int","Мудрость":"wis","Харизма":"cha"};
const NUMW={"один":1,"одним":1,"одно":1,"два":2,"двумя":2,"три":3,"тремя":3,"четыре":4,"пять":5};
const EQ=D("equipment_raw.json");
// ---------- classes
const classesRaw=D("classes_raw.json");
const classes=classesRaw.map(c=>{
  const T=k=>c.traits[k]||"";const tt=k=>text(T(k));
  const primary=Object.keys(AB).filter(a=>tt("Основная характеристика").includes(a)).map(a=>AB[a]);
  const hd=+(tt("Кость хитов").match(/К(\d+)/)||[])[1];
  const saves=Object.keys(AB).filter(a=>tt("Владение спасбросками").includes(a)).map(a=>AB[a]);
  const skT=tt("Владение навыками");const nW=((skT.match(/Выберите\s+([а-яё]+)/i)||[])[1]||"два").toLowerCase();
  const n={"два":2,"три":3,"четыре":4,"любые":3}[nW]||2;
  const skills=[];T("Владение навыками").replace(/skill\.([a-zA-Z]+)/g,(m,s)=>{if(!skills.includes(s))skills.push(s)});
  // equipment raw: re-read from page
  const h=fs.readFileSync(`/tmp/dndsu/next/pages/class__${c.id}.html`,"utf8");
  const i=h.indexOf("Начальное снаряжение</div>");const st=h.indexOf(">",h.indexOf("class__core_traits__text",i))+1;
  const raw=h.slice(st,h.indexOf("</div>",st));
  const equipment=parseOptions(raw,EQ);
  const subclasses=c.subclasses.filter(s=>src(s.source)).map(s=>({...s,source:src(s.source)}));
  return {id:c.id,name:c.name,en:c.en,tagline:c.tagline,source:c.id=="artificer"?"EFA":"PH24",hd,primary,saves,
    skills:{n,from:skills.length?skills:"any"},traits:c.traits,becoming:c.becoming,equipment,equipmentHtml:T("Начальное снаряжение"),
    table:c.table,features:c.features,subclasses};
});
// ---------- species
const speciesRaw=D("species_raw.json");
const species=speciesRaw.filter(s=>src(s.source)).map(s=>{
  const sizeT=s.params["Размер"]||"";const sizes=[];if(/Средний/.test(sizeT))sizes.push("M");if(/Маленький/.test(sizeT))sizes.push("S");
  const speed=+((s.params["Скорость"]||"").match(/(\d+)/)||[0,30])[1];
  const variants=s.variants.filter(v=>src(v.source)).map(v=>({...v,source:src(v.source)}));
  return {id:s.id,name:s.name,en:s.en,source:src(s.source),type:s.params["Тип существа"]||"",sizeText:sizeT,sizes,speed,traitsHtml:s.traitsHtml,variants,loreHtml:s.loreHtml};
});
// ---------- backgrounds
const bgs=D("backgrounds_raw.json").filter(b=>src(b.source)).map(b=>({id:b.id,name:b.name,en:b.en,source:src(b.source),abilities:b.abilities,feat:b.feat,skills:b.skills,tools:b.tools,equipment:parseOptions(b.equipment.raw,EQ),equipmentHtml:b.equipment.html,desc:b.desc,other:b.other}));
// ---------- feats
const feats=D("feats_raw.json").filter(f=>src(f.source)).map(f=>({...f,source:src(f.source)}));
// ---------- spells
const spells=D("spells_raw.json").filter(s=>src(s.source)).map(s=>({id:s.id,name:s.name,en:s.en,level:s.level,school:s.school,source:src(s.source),ritual:s.ritual,conc:s.concentration,castTime:s.castTime,range:s.range,components:s.components,duration:s.duration,classes:s.classes||[],subclasses:s.subclasses||"",html:s.html||""}));
// ---------- equipment
const equipment={};for(const id in EQ){const e=EQ[id];equipment[id]={name:e.name,en:e.en,group:e.group,cost:e.cost,weight:e.weight,dmg:e.dmg,dmgType:e.dmgType,props:e.props,mastery:e.masteryName,versatile:e.versatile,range:e.range,ac:e.ac,dexMax:e.dexMax,strReq:e.strReq,stealthDis:e.stealthDis,html:e.html}}
// ---------- special
const special=D("special_raw.json");
const out={generated:new Date().toISOString(),sources:SRC_NAMES,classes,species,backgrounds:bgs,feats,spells,equipment,special};
fs.writeFileSync(path.join(__dirname,"../data/app_data.json"),JSON.stringify(out));
console.log("classes",classes.length,"species",species.length,"bgs",bgs.length,"feats",feats.length,"spells",spells.length,"equip",Object.keys(equipment).length,"size",(JSON.stringify(out).length/1024|0)+"KB");
for(const c of classes)console.log(c.id,c.hd,c.primary,c.saves,c.skills.n,Array.isArray(c.skills.from)?c.skills.from.length:"any",c.equipment.map(o=>o.letter+":"+o.items.length+"+"+o.gold).join(" "),"subs:",c.subclasses.length);
