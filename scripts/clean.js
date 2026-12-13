// Minimal whitelist HTML sanitizer / normalizer for dnd.su content
const ENT={nbsp:" ",laquo:"«",raquo:"»",mdash:"—",ndash:"–",quot:'"',amp:"&",lt:"<",gt:">",hellip:"…",times:"×",minus:"−",rsquo:"’",lsquo:"‘",rdquo:"”",ldquo:"“",bdquo:"„",apos:"'",shy:"",deg:"°",frac12:"½",frac14:"¼",frac34:"¾",plusmn:"±"};
function decode(s){return String(s).replace(/&(#x?[0-9a-f]+|[a-z0-9]+);/gi,(m,e)=>{if(e[0]=="#"){const n=e[1]=="x"||e[1]=="X"?parseInt(e.slice(2),16):parseInt(e.slice(1),10);try{return String.fromCodePoint(n)}catch(_){return ""}}const v=ENT[e.toLowerCase()];return v!==undefined?v:m})}
function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}
function text(html){return decode(String(html).replace(/<br\s*\/?>/gi," ").replace(/<[^>]+>/g,"")).replace(/\s+/g," ").trim()}
const KEEP={p:1,br:1,b:1,strong:1,i:1,em:1,ul:1,ol:1,li:1,table:1,thead:1,tbody:1,tr:1,td:1,th:1,a:1,h3:1,h4:1,h5:1,sup:1,sub:1,blockquote:1,caption:1};
function tag(m,close,name,attrs){
  name=name.toLowerCase();
  if(!KEEP[name])return (name=="div")?" ":"";
  if(close)return `</${name}>`;
  if(name=="a"){
    const hm=attrs.match(/href=['"]([^'"]*)['"]/i);let href=hm?decode(hm[1]):"";
    let sm=href.match(/^(?:https?:\/\/next\.dnd\.su)?\/spells\/(\d+)-/);
    if(sm)return `<a data-spell="${sm[1]}">`;
    let fm=href.match(/^(?:https?:\/\/next\.dnd\.su)?\/feats\/(\d+)-/);
    if(fm)return `<a data-feat="${fm[1]}">`;
    if(href.startsWith("/"))href="https://next.dnd.su"+href;
    if(!/^https?:\/\//.test(href))return "<a>";
    href=href.replace(/["'<>\s]/g,"");return `<a href="${href.replace(/&/g,"&amp;")}" target="_blank" rel="noopener">`;
  }
  if(name=="td"||name=="th"){const c=attrs.match(/colspan=['"]?(\d+)/i);const r=attrs.match(/rowspan=['"]?(\d+)/i);return `<${name}${c?` colspan="${c[1]}"`:""}${r?` rowspan="${r[1]}"`:""}>`}
  return `<${name}>`;
}
function clean(html){
  let s=String(html);
  s=s.replace(/<!--[\s\S]*?-->/g,"").replace(/<(script|style|svg|noscript|button|form|select|textarea)\b[\s\S]*?<\/\1>/gi,"");
  s=s.replace(/<span[^>]*class=['"]article-body__feature-name['"][^>]*>([\s\S]*?)<\/span>/gi,"<b>$1</b>");
  s=s.replace(/<span[^>]*class=['"]spell__higher-levels__head['"][^>]*>([\s\S]*?)<\/span>/gi,"<b>$1</b>");
  // tokenize
  let out="";const re=/<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*)>|<[^>]*>/g;let last=0,m;
  while(m=re.exec(s)){
    out+=esc(decode(s.slice(last,m.index)));
    out+=m[2]?tag(m[0],m[1],m[2],m[3]||""):"";
    last=re.lastIndex;
  }
  out+=esc(decode(s.slice(last)));
  out=out.replace(/&quot;/g,'"').replace(/[\t\r\n]+/g," ").replace(/ {2,}/g," ")
    .replace(/<p>\s*<\/p>/g,"").replace(/\s*(<\/?(p|li|ul|ol|table|tr|td|th|h3|h4|br)\b[^>]*>)\s*/g,"$1")
    .replace(/(<br>){3,}/g,"<br><br>").replace(/<p>(\s|<br>)*<\/p>/g,"").trim();
  // fix attr quotes broken by &quot; restore inside tags only (we generated with "), fine.
  return out;
}
module.exports={clean,text,decode,esc};
