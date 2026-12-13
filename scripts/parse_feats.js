const fs=require("fs");const {parse}=require("./parampage.js");const {clean,text}=require("./clean.js");
const P="/tmp/dndsu/next/pages/";
const list=require("/tmp/dndsu/next/list_feats.json").cards.filter(c=>!c.filter_source.includes(318));
const CAT={"Черта происхождения":"origin","Универсальная черта":"general","Боевой стиль":"fighting","Эпический дар":"epic","Тёмный дар":"dark","Драконья метка":"dragonmark"};
const GEN={"Силы":"str","Ловкости":"dex","Телосложения":"con","Интеллекта":"int","Мудрости":"wis","Харизмы":"cha"};
const out=[];
for(const c of list){
  const slug=c.link.replace(/^\/feats\//,"").replace(/\/$/,"");const f=P+"feats__"+slug+".html";
  if(!fs.existsSync(f)){console.log("MISSING",f);continue}
  const r=parse(f);const id=+slug.match(/^(\d+)/)[1];
  const sub=(r.lis.find(l=>l.cls=="feat__subtitle")||{}).html||"";
  const desc=(r.lis.find(l=>l.cls=="feat__description")||{}).html||r.lis.map(l=>l.html).join("");
  const subT=text(sub);
  const cat=CAT[c.type_order]||"other";
  const req=(subT.match(/\(Требовани[ея]:\s*([^)]*)\)/)||[])[1]||"";
  const minLevel=+((req.match(/(\d+)\s*уровень/)||[])[1]||0);
  // ability increase
  let asi=null;const pm=desc.match(/<b>Повышение характеристик[иа]?<\/b>\.?\s*([\s\S]*?)<\/p>/);
  if(pm){const t=text(pm[1]);const ab=[];for(const g in GEN)if(new RegExp(g).test(t))ab.push(GEN[g]);
    if(/одной характеристики на ваш выбор|любой характеристики|одну характеристику на ваш выбор/i.test(t)||ab.length==0)asi={any:true,text:t};else asi={from:ab,text:t};
    if(/на 2/.test(t)||/двух характеристик/.test(t))asi.special=true;
  }
  const repeatable=/<b>Повторяемость<\/b>|можете взять эту черту более одного раза|можете получить эту черту более одного раза/i.test(desc);
  out.push({id,name:r.name,en:r.en,source:r.source,cat,catName:c.type_order,sub:subT,req,minLevel,asi,repeatable,html:desc});
}
fs.writeFileSync(__dirname+"/../data/feats_raw.json",JSON.stringify(out,null,1));
console.log(out.length);const s={};out.forEach(x=>{const k=x.cat+"|"+x.source;s[k]=(s[k]||0)+1});console.log(s);
console.log(out.filter(x=>x.source.includes("2024")).map(x=>`${x.cat} ${x.name} [${x.req}] asi=${x.asi?(x.asi.any?"any":x.asi.from.join("/"))+(x.asi.special?"!":""):"-"} ${x.repeatable?"R":""}`).join("\n"));
