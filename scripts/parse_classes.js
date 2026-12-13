const fs=require("fs");const {clean,text,decode}=require("./clean.js");
const PAGES="/tmp/dndsu/next/pages/";
const CLASSES=["artificer","barbarian","bard","cleric","druid","fighter","monk","paladin","ranger","rogue","sorcerer","warlock","wizard"];
function between(h,a,b,from=0){const i=h.indexOf(a,from);if(i<0)return null;const j=h.indexOf(b,i+a.length);return h.slice(i+a.length,j<0?undefined:j)}
// split html into top-level divs with given class, returns array of {attrs, inner}
function divBlocks(h,cls){
  const res=[];const re=new RegExp(`<div class="${cls}"([^>]*)>`,"g");let m;
  while(m=re.exec(h)){
    // find matching </div>
    let depth=1,i=re.lastIndex;const tagRe=/<(\/?)div\b[^>]*>/g;tagRe.lastIndex=i;let t;
    while(t=tagRe.exec(h)){if(t[1])depth--;else depth++;if(depth==0)break}
    res.push({attrs:m[1],inner:h.slice(i,t?t.index:h.length),start:m.index,end:t?tagRe.lastIndex:h.length});
  }
  return res;
}
function attr(a,n){const m=a.match(new RegExp(n+`=["']([^"']*)["']`));return m?decode(m[1]):null}
function parseTable(h){
  const i=h.indexOf("<table class='class-table");if(i<0)return null;const j=h.indexOf("</table>",i);const t=h.slice(i,j);
  const trs=t.split(/<tr[^>]*>/).slice(1);
  const cellTxt=c=>{const l=c.match(/<span class='long'>([\s\S]*?)<\/span>/);return text(l?l[1]:c)};
  const cells=r=>{const out=[];const re=/<td([^>]*)>([\s\S]*?)<\/td>/g;let m;while(m=re.exec(r)){const cs=m[1].match(/colspan='(\d+)'/);const rs=m[1].match(/rowspan='(\d+)'/);out.push({t:cellTxt(m[2]),colspan:cs?+cs[1]:1,rowspan:rs?+rs[1]:1})}return out};
  const hdr1=cells(trs[0]);let hdr2=null,body=trs.slice(1);
  if(/spell-slots-row|table_header/.test(t.split(/<tr/)[2]||"") && trs[1] && !/^\s*<td>1<\/td>\s*<td>\+2/.test(trs[1])){hdr2=cells(trs[1]);body=trs.slice(2)}
  const cols=[];let k=0;
  for(const c of hdr1){
    if(c.colspan>1){for(let s=0;s<c.colspan;s++){cols.push(c.t+" "+(hdr2?hdr2[k++].t:s+1))}}
    else cols.push(c.t);
  }
  const rows=body.map(r=>cells(r).map(c=>c.t)).filter(r=>r.length);
  return {cols,rows};
}
const out=[];
for(const cls of CLASSES){
  const h=fs.readFileSync(PAGES+"class__"+cls+".html","utf8");
  const title=text(between(h,'<h2 class="card-title"','</h2>')||"");
  const tm=text(between(h,"itemprop='url' class='item-link'>","</a>")||"");
  const name=tm.split(" [")[0].trim();const en=(tm.match(/\[([^\]]+)\]/)||[])[1];
  const table=parseTable(h);
  // tagline: after title, before table
  const traits={};
  for(const b of divBlocks(h,"class__core_traits__trait")){
    const cap=text(between(b.inner,'<div class="class__core_traits__caption">',"</div>"));
    const txt=between(b.inner,'<div class="class__core_traits__text">',"</div>");
    traits[cap]=clean(txt);
  }
  const becoming={main:clean(between(h,'<div class="class__becoming__mainclass">','</div>')||""),multi:clean(between(h,'<div class="class__becoming__multiclass">','</div>')||"")};
  const features=[];
  for(const b of divBlocks(h,"class__feature").concat(divBlocks(h,"class__feature class__feature_subclass_place"))){
    const lvl=+attr(b.attrs,"data-level");const t=attr(b.attrs,"data-title");const code=attr(b.attrs,"data-code");
    let inner=b.inner.replace(/<h3[\s\S]*?<\/h3>/,"");
    const en=(b.inner.match(/<h3 title="([^"]*)"/)||[])[1];
    features.push({level:lvl,title:t,en,code,subclassPlace:b.attrs.includes("data-")&&/subclass/.test(code||"")&&b.inner.length<2000&&false,html:clean(inner),_pos:b.start});
  }
  features.sort((a,b)=>a._pos-b._pos);features.forEach(f=>delete f._pos);
  // mark subclass placeholders
  for(const b of divBlocks(h,"class__feature class__feature_subclass_place")){const code=attr(b.attrs,"data-code");const f=features.find(x=>x.code==code);if(f)f.subclassPlace=true}
  // subclasses
  const srcm=h.match(/document\.subclassSources = (\{[\s\S]*?\});\n/);const srcs=srcm?JSON.parse(srcm[1]):{};
  const subclasses=[];
  for(const b of divBlocks(h,"class__subclass__holder")){
    const st=attr(b.attrs,"data-title"),code=attr(b.attrs,"data-code");
    const feats=[];let desc="";
    for(const f of divBlocks(b.inner,"class__subclass__feature")){
      const lvl=+attr(f.attrs,"data-level");const ft=attr(f.attrs,"data-title");
      const en=(f.inner.match(/<h3 title="([^"]*)"/)||[])[1];
      const html=clean(f.inner.replace(/<h3[\s\S]*?<\/h3>/,""));
      if(lvl==0)desc=html;else feats.push({level:lvl,title:ft,en,html});
    }
    const srcHtml=srcs[code]||"";const source=(srcHtml.match(/title=\"([^"]*)\"/)||srcHtml.match(/title="([^"]*)"/)||[])[1]||"";
    subclasses.push({id:code.replace("subclass.","").replace(/с/g,"c"),name:st,source,desc,features:feats});
  }
  // tagline
  const tag=text((h.match(/<span class="class__subtitle">([\s\S]*?)<\/span>/)||[])[1]||"");
  out.push({id:cls,name,en,tagline:tag,table,traits,becoming,features,subclasses});
  console.log(cls,name,en,"| cols:",table&&table.cols.join("/"),"| feats",features.length,"| subs",subclasses.map(s=>s.name+"("+s.source.replace(/[^A-Z0-9]/g,"")+")").join(", "));
}
fs.writeFileSync(__dirname+"/../data/classes_raw.json",JSON.stringify(out,null,1));
