const fs=require("fs"),path=require("path"),zlib=require("zlib");
const R=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const data=R("data/app_data.json");
const gz=zlib.gzipSync(Buffer.from(data,"utf8"),{level:9});
const b64=gz.toString("base64").replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const js=["meta","engine","rules","species_rules","abilities", "abilities_sub_a", "abilities_sub_b", "abilities_sub_c","creatures","ui","ui2","sheet","pdf","auto","main"].map(f=>`// ---- ${f}.js\n`+R("src/"+f+".js")).join("\n");
// html2canvas (MIT) — для кнопки «Скачать PDF», хранится сжатой и распаковывается только по нажатию
const h2c=zlib.gzipSync(Buffer.from(R("vendor/html2canvas.min.js"),"utf8"),{level:9}).toString("base64").replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
let html=R("src/index.html");
html=html.replace("/*STYLE*/",()=>R("src/style.css")).replace("/*DATA*/",()=>b64).replace("/*H2C*/",()=>h2c).replace("/*APP*/",()=>js.replace(/<\/script/gi,"<\\/script"));
const out=process.argv[2]||"/workspace/dnd-character-creator.html";
fs.writeFileSync(out,html);
// копия для GitHub Pages
if(!process.argv[2]){fs.mkdirSync(path.join(__dirname,"..","docs"),{recursive:true});fs.writeFileSync(path.join(__dirname,"..","docs","index.html"),html);}
console.log("written",out,(html.length/1024|0)+"KB; data json",(data.length/1024|0)+"KB gz",(gz.length/1024|0)+"KB");
