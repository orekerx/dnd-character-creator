const fs=require("fs");const {clean,text,decode}=require("./clean.js");
const P="/tmp/dndsu/next/pages/";
const SPECIAL={"warlock/invocations":"class__warlock__invocations.html","fighter/maneuvers":"class__fighter__maneuvers.html","fighter/arcane-shots":"class__fighter__arcane-shots.html","sorcerer/metamagic":"class__sorcerer__metamagic.html","artificer/replicaes":"class__artificer__replicaes.html"};
const OFFICIAL=["PH24","EFA","FRHOF","AU","RTW","RTHW","ABH","LFL"];
const out={};
for(const key in SPECIAL){
  const h=fs.readFileSync(P+SPECIAL[key],"utf8");
  const items=[];const re=/<div data-sort="element" class="([^"]*)"([^>]*)>/g;let m;
  while(m=re.exec(h)){
    let depth=1,i=re.lastIndex;const tr=/<(\/?)div\b[^>]*>/g;tr.lastIndex=i;let t;
    while(t=tr.exec(h)){if(t[1])depth--;else depth++;if(depth==0)break}
    const inner=h.slice(i,t.index);const a=m[2];
    const at=n=>{const x=a.match(new RegExp(n+'="([^"]*)"'));return x?decode(x[1]):null};
    const hm=inner.match(/<h4([^>]*)>([\s\S]*?)<\/h4>/);
    const en=hm?((hm[1].match(/title="([^"]*)"/)||[])[1]||""):"";
    const name=hm?text(hm[2]):"";
    const reqm=inner.match(/<p class='[^']*requirements'>([\s\S]*?)<\/p>/);
    const body=inner.replace(/<h4[\s\S]*?<\/h4>/,"").replace(/<p class='[^']*requirements'>[\s\S]*?<\/p>/,"");
    items.push({name,en,source:at("data-source"),level:+(at("data-level")||0),group:at("data-group"),tags:at("data-tags"),req:reqm?text(reqm[1]):"",html:clean(body)});
  }
  out[key]=items.filter(x=>OFFICIAL.includes((x.source||"").toUpperCase()));
  const src={};items.forEach(x=>src[x.source]=(src[x.source]||0)+1);
  console.log(key,items.length,"official",out[key].length,src, items.slice(0,2).map(x=>x.name+"|"+x.req+"|"+x.level).join(" ;; "));
}
fs.writeFileSync(__dirname+"/../data/special_raw.json",JSON.stringify(out,null,1));
// metamagic
{
  const h=fs.readFileSync(P+"class__sorcerer__metamagic.html","utf8");const items=[];
  const re=/<div class="class__sorcerer__metamagic-option">([\s\S]*?)<\/div>/g;let m;
  while(m=re.exec(h)){const inner=m[1];const hm=inner.match(/<h4 title="([^"]*)"[^>]*>([\s\S]*?)<\/h4>/);const cost=text((inner.match(/__cost">([\s\S]*?)<\/p>/)||[])[1]||"");
    items.push({name:text(hm[2]),en:hm[1],source:"PH24",req:cost,html:clean(inner.replace(/<h4[\s\S]*?<\/h4>/,"").replace(/<p class="class__sorcerer__metamagic-option__cost">[\s\S]*?<\/p>/,""))})}
  out["sorcerer/metamagic"]=items;console.log("metamagic",items.length,items.map(i=>i.name+"("+i.req+")").join(", "));
  delete out["fighter/arcane-shots"];delete out["artificer/replicaes"];
  fs.writeFileSync(__dirname+"/../data/special_raw.json",JSON.stringify(out,null,1));
}
