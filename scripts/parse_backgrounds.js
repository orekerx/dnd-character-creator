const fs=require("fs");const {parse}=require("./parampage.js");const {clean,text,decode}=require("./clean.js");
const P="/tmp/dndsu/next/pages/";
const AB={"Сила":"str","Ловкость":"dex","Телосложение":"con","Интеллект":"int","Мудрость":"wis","Харизма":"cha"};
const files=fs.readdirSync(P).filter(f=>f.startsWith("backgrounds__"));
const out=[];
for(const f of files){
  const r=parse(P+f);const id=+f.match(/__(\d+)-/)[1];const slug=f.replace(/^backgrounds__\d+-/,"").replace(".html","");
  const p=r.params;
  const abil=(p["Характеристики"]?.text||"").split(/,\s*|\s+и\s+/).map(s=>AB[s.trim()]).filter(Boolean);
  const featRaw=p["Черта"]?.raw||"";const fm=featRaw.match(/\/feats\/(\d+)-/);
  const feat={id:fm?+fm[1]:null,name:p["Черта"]?.text||"",html:p["Черта"]?.html||""};
  const skills=[];(p["Навыки"]?.raw||"").replace(/skill\.([a-zA-Z]+)/g,(m,s)=>{if(!skills.includes(s))skills.push(s)});
  const tools={text:p["Инструменты"]?.text||"",html:p["Инструменты"]?.html||""};
  const eq={text:p["Снаряжение"]?.text||"",html:p["Снаряжение"]?.html||"",raw:p["Снаряжение"]?.raw||""};
  const desc=r.lis.map(l=>l.html).join("");
  const other={};for(const k in p)if(!["Характеристики","Черта","Навыки","Инструменты","Снаряжение"].includes(k))other[k]=p[k].html;
  out.push({id,slug,name:r.name,en:r.en,source:r.source,abilities:abil,feat,skills,tools,equipment:eq,desc,other});
  if(abil.length!=3||skills.length!=2||!feat.id)console.log("CHECK",id,r.name,abil,skills,feat.name,Object.keys(p));
}
out.sort((a,b)=>a.name.localeCompare(b.name,"ru"));
fs.writeFileSync(__dirname+"/../data/backgrounds_raw.json",JSON.stringify(out,null,1));
console.log(out.length,"backgrounds");
const s={};out.forEach(b=>s[b.source]=(s[b.source]||0)+1);console.log(s);
console.log(out.filter(b=>b.source.includes("2024")).map(b=>b.name+": "+b.tools.text+" | "+b.feat.name).join("\n"));
