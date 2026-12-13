const fs=require("fs");const {clean,text,decode}=require("./clean.js");
function parse(file){
  const h=fs.readFileSync(file,"utf8");
  const cardStart=h.indexOf('<div class="card__header">');
  const titleSpan=(h.slice(cardStart).match(/<span data-copy="([^"]*)"/)||[])[1]||"";
  const t=decode(titleSpan);const name=t.split(" [")[0].trim();const en=(t.match(/\[([^\]]+)\]\s*$/)||[])[1]||"";
  const hdr=h.slice(cardStart,h.indexOf("</h2>",cardStart));
  const sources=[];hdr.replace(/class='source-plaque[^']*' title="([^"]*)"/g,(m,s)=>{sources.push(decode(s))});
  const ulStart=h.indexOf("<ul class='params",cardStart);
  const bodyEnd=h.indexOf('<div class="card__footer">',ulStart);
  const ul=h.slice(ulStart,bodyEnd);
  const params={};let desc="";const lis=[];
  // split top-level li
  const re=/<li class=['"]([^'"]*)['"]>([\s\S]*?)(?=<\/li>\s*<li class=|<\/li><\/ul>|<\/li>\s*<\/ul>)/g;let m;
  while(m=re.exec(ul)){
    const cls=m[1],inner=m[2];
    const km=inner.match(/^\s*<strong>([\s\S]*?)<\/strong>([\s\S]*)$/);
    if(km){const key=text(km[1]).replace(/:$/,"");params[key]={html:clean(km[2]),text:text(km[2]),raw:km[2],cls}}
    else lis.push({cls,html:clean(inner),raw:inner});
  }
  return {name,en,sources,source:sources[0]||"",params,lis,ul};
}
module.exports={parse};
