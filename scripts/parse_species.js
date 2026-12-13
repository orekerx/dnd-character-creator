const fs=require("fs");const {clean,text,decode}=require("./clean.js");
const P="/tmp/dndsu/next/pages/";
const files=fs.readdirSync(P).filter(f=>f.startsWith("species__"));
const out=[];
function srcOf(s){const m=decode(s||"").match(/title="([^"]*)"/);return m?m[1]:""}
for(const f of files){
  const h=fs.readFileSync(P+f,"utf8");
  const id=f.replace("species__","").replace(".html","");
  const tm=text((h.match(/itemprop='url' class='item-link'>([\s\S]*?)<\/a>/)||[])[1]||"");
  const name=tm.split(" [")[0].trim(),en=(tm.match(/\[([^\]]+)\]/)||[])[1];
  const hdr=h.slice(h.indexOf('class="card__header"'));
  const source=srcOf((hdr.match(/<span class='source-plaque[^>]*title="([^"]*)"/)||[])[0]);
  const bodyStart=h.indexOf('species__body');
  let body=h.slice(h.indexOf(">",bodyStart)+1,h.indexOf('<section class="comments-block'));
  const params={};
  const pl=(body.match(/<ul class="species__param-list">([\s\S]*?)<\/ul>/)||[])[1]||"";
  pl.replace(/<li><b>([^<]*)<\/b>:\s*([\s\S]*?)<\/li>/g,(m,k,v)=>{params[text(k)]=text(v)});
  // variants
  const variants=[];
  const holderIdx=body.indexOf("multiforo-holder");
  let traitsHtml="",loreHtml="";
  const hrIdx=body.indexOf("<hr>");
  if(holderIdx>=0){
    const re=/<div class='multiforo'\s+caption="([^"]*)" data-svg="([^"]*)"[^>]*data-page="([^"]*)"[^>]*>([\s\S]*?)(?=<\/div><div class='multiforo'|<\/div><\/div>)/g;let m;
    const seg=body.slice(holderIdx,hrIdx>0?hrIdx:undefined);
    while(m=re.exec(seg)){variants.push({id:m[3],name:decode(m[1]),source:srcOf(m[2]),html:clean(m[4])})}
    // text before holder (intro "Вы обладаете...")
  }else{
    const st=body.indexOf("</ul>")+5;traitsHtml=clean(body.slice(st,hrIdx>0?hrIdx:undefined));
  }
  if(hrIdx>0)loreHtml=clean(body.slice(hrIdx+4));
  // trait names list
  out.push({id,name,en,source,params,traitsHtml,variants,loreHtml});
  console.log(id,name,en,source,JSON.stringify(params),"variants:",variants.map(v=>v.name+"/"+v.source.slice(0,6)).join(", "),traitsHtml.length,loreHtml.length);
}
fs.writeFileSync(__dirname+"/../data/species_raw.json",JSON.stringify(out,null,1));
