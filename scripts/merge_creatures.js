// Merge data/creatures.json into data/app_data.json under the `creatures` key (only that key is touched).
// Block-level `html` is dropped for beasts and familiars to save size (all fields are structured);
// companions / steeds / other keep it. Written compact, like scripts/build_data.js.
const fs=require("fs"),path=require("path");
const APP=path.join(__dirname,"../data/app_data.json"),CR=path.join(__dirname,"../data/creatures.json");
const app=JSON.parse(fs.readFileSync(APP,"utf8"));const c=JSON.parse(fs.readFileSync(CR,"utf8"));
const noHtml=o=>{const {html,...r}=o;return r};
const {errors,...rest}=c;
app.creatures={...rest,beasts:c.beasts.map(noHtml),familiars:c.familiars.map(noHtml)};
fs.writeFileSync(APP,JSON.stringify(app));
const kb=x=>(JSON.stringify(x).length/1024|0)+"KB";
console.log("creatures merged:",kb(app.creatures),"app_data total:",kb(app),
  "beasts",c.beasts.length,"companions",c.companions.length,"familiars",c.familiars.length,"steeds",c.steeds.length,"other",c.other.length);
