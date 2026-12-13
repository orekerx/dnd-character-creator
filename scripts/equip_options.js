const {text,decode}=require("./clean.js");
const NUM={"один":1,"одну":1,"два":2,"две":2,"три":3,"четыре":4,"пять":5,"шесть":6,"десять":10};
// raw html -> [{letter, items:[{id,name,qty,note}], gold}]
function parseOptions(raw,EQ){
  let s=String(raw).replace(/<span class=.class__traits__equipment__letter.>([А-ЯЁ])<\/span>/g,"$1");
  s=s.replace(/<a [^>]*href=["'](?:https?:\/\/next\.dnd\.su)?\/equipment\/(\d+)-[^"']*["'][^>]*>([\s\S]*?)<\/a>/g,(m,id,t)=>`[[${id}|${text(t)}]]`);
  s=s.replace(/<br\s*\/?>/g," ");
  s=decode(s.replace(/<[^>]+>/g,"")).replace(/\s+/g," ").trim();
  const parts=s.split(/\(([А-Г])\)\s*/);
  const opts=[];
  if(parts.length<3){ // single option
    opts.push(parseList("",s,EQ));return opts;
  }
  for(let i=1;i<parts.length;i+=2){opts.push(parseList(parts[i],parts[i+1],EQ))}
  return opts;
}
function splitTop(str){
  const segs=[];let depth=0,cur="";
  for(let i=0;i<str.length;i++){const c=str[i];
    if(c=="("||c=="[")depth++;if(c==")"||c=="]")depth--;
    if(depth==0&&c==","){segs.push(cur);cur="";continue}
    if(depth==0&&str.slice(i,i+3)==" и "){segs.push(cur);cur="";i+=2;continue}
    cur+=c}
  segs.push(cur);return segs.map(x=>x.trim()).filter(Boolean);
}
function parseList(letter,str,EQ){
  str=str.replace(/[;.]?\s*(или)?\s*$/,"").replace(/^:\s*/,"").trim();
  const items=[];let gold=0;
  for(let seg of splitTop(str)){
    seg=seg.replace(/^или\s+/,"").trim();
    if(/^[а-яё]/.test(seg)&&!/\[\[/.test(seg)&&!/^\d/.test(seg)&&items.length&&!/^(один|одну|два|две|три|четыре|пять)\s/.test(seg)){const p=items[items.length-1];p.note=(p.note?p.note+", ":"")+seg.replace(/[()]/g,"");continue}
    const gm=seg.match(/^(\d+)\s*ЗМ$/);if(gm){gold+=+gm[1];continue}
    const sm=seg.match(/^(\d+)\s*СМ$/);if(sm){gold+=+sm[1]/10;continue}
    let qty=1;const qm=seg.match(/^(\d+)\s+/);if(qm){qty=+qm[1];seg=seg.slice(qm[0].length)}
    else{const w=seg.match(/^([а-яё]+)\s+/i);if(w&&NUM[w[1].toLowerCase()]){qty=NUM[w[1].toLowerCase()];}}
    const links=[...seg.matchAll(/\[\[(\d+)\|([^\]]*)\]\]/g)].map(m=>({id:+m[1],t:m[2]}));
    const paren=(seg.match(/\(([^)]*)\)\s*$/)||[])[1];
    let id=links[0]?links[0].id:null;let note="";
    let shown=seg.replace(/\[\[\d+\|([^\]]*)\]\]/g,"$1");
    if(paren){
      const inner=[...paren.matchAll(/\[\[(\d+)\|([^\]]*)\]\]/g)];
      if(inner.length&&EQ[inner[0][1]]&&/weapon/.test(EQ[inner[0][1]].group)){note=links[0]&&EQ[links[0].id]?"магическая фокусировка":"";id=+inner[0][1];}
      else note=paren.replace(/\[\[\d+\|([^\]]*)\]\]/g,"$1");
    }
    let name=id&&EQ[id]?EQ[id].name:shown.replace(/\s*\([^)]*\)\s*$/,"");
    if(!id)name=shown.replace(/\s*\([^)]*\)\s*$/,"");
    items.push({id,name,qty,note,label:shown});
  }
  return {letter,items,gold};
}
module.exports={parseOptions};
