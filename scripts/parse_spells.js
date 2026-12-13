const fs=require("fs");const {parse}=require("./parampage.js");const {clean,text}=require("./clean.js");
const P="/tmp/dndsu/next/pages/";
const list=require("/tmp/dndsu/next/list_spells.json").cards.filter(c=>!c.filter_source.includes(318));
const CLS={"Артефактор":"artificer","Бард":"bard","Варвар":"barbarian","Воин":"fighter","Волшебник":"wizard","Друид":"druid","Жрец":"cleric","Колдун":"warlock","Монах":"monk","Паладин":"paladin","Плут":"rogue","Следопыт":"ranger","Чародей":"sorcerer"};
const SRC={301:"Player's Handbook 2024",304:"Forgotten Realms: Heroes of Faerun",306:"Eberron: Forge of the Artificer",315:"Arcana Unleashed",308:"Astarion's Book of Hungers",309:"Lorwyn: First Light",313:"Ravenloft: The Horrors Within"};
const out=[];let missing=0;
for(const c of list){
  const slug=c.link.replace(/^\/spells\//,"").replace(/\/$/,"");const f=P+"spells__"+slug+".html";
  const id=+slug.match(/^(\d+)/)[1];
  const base={id,name:c.title,en:c.title_en,level:c.level,school:c.school,source:SRC[c.filter_source[0]]||String(c.filter_source[0]),
    ritual:(c.filter_ritual||[]).includes("2")||!!(c.item_tags&&c.item_tags.ritual),concentration:!!(c.item_tags&&c.item_tags.concentration),comp:c.item_suffix,cast:c.filter_casttime};
  if(!fs.existsSync(f)){missing++;out.push(base);continue}
  const r=parse(f);const p=r.params;
  const classes=[];(p["Классы"]?.raw||"").replace(/\/class\/([a-z\-]+)['"]/g,(m,k)=>{if(!classes.includes(k)&&Object.values(CLS).includes(k))classes.push(k)});
  const subclasses=p["Подклассы"]?.text||"";
  const descLi=r.lis.find(l=>/desc/.test(l.cls));
  let desc=descLi?descLi.html:"";
  Object.assign(base,{castTime:p["Время сотворения"]?.text||"",range:p["Дистанция"]?.text||"",components:p["Компоненты"]?.text||"",duration:p["Длительность"]?.text||"",classes,subclasses,html:desc});
  out.push(base);
}
fs.writeFileSync(__dirname+"/../data/spells_raw.json",JSON.stringify(out,null,1));
console.log(out.length,"missing pages:",missing);
const ex=out.find(s=>s.id==10195);console.log(JSON.stringify(ex,null,1).slice(0,1500));
