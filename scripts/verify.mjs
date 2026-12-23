// Sandbox-only check for Stage 1 (no Vite available). Not the production build.
import fs from "node:fs"; import path from "node:path"; import http from "node:http";
import { createRequire } from "node:module";
const G="/opt/npm-tools/node_modules/", req=createRequire(G);
const esbuild=req("esbuild"), { compile }=req("tailwindcss"), { chromium }=req("playwright");
const out="/tmp/bwy-preview"; fs.rmSync(out,{recursive:true,force:true}); fs.cpSync("public",out,{recursive:true});
fs.writeFileSync("/tmp/icons-shim.js",'export {LuMenu as Menu,LuX as X,LuHeart as Heart,LuStar as Star} from "react-icons/lu";');
await esbuild.build({entryPoints:["scripts/preview-entry.tsx"],bundle:true,outfile:out+"/app.js",jsx:"automatic",
  nodePaths:[G],alias:{"lucide-react":"/tmp/icons-shim.js"},define:{"process.env.NODE_ENV":'"production"'},logLevel:"warning"});
const files=fs.readdirSync("src",{recursive:true}).filter(f=>f.endsWith(".tsx"));
const words=files.flatMap(f=>fs.readFileSync("src/"+f,"utf8").split(/[\s"'`{}]+/));
const tw=await compile(fs.readFileSync("src/styles/index.css","utf8"),{base:process.cwd(),
  loadStylesheet:async()=>({base:G+"tailwindcss",content:fs.readFileSync(G+"tailwindcss/index.css","utf8")})});
fs.writeFileSync(out+"/app.css",tw.build(words));
fs.writeFileSync(out+"/index.html",'<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><link rel=stylesheet href=/app.css><div id=root></div><script src=/app.js></script>');
const types={".js":"text/javascript",".css":"text/css",".html":"text/html",".png":"image/png",".ttf":"font/ttf"};
const srv=http.createServer((q,r)=>{const f=path.join(out,q.url==="/"?"index.html":q.url);
  if(!fs.existsSync(f)){r.statusCode=404;return r.end();} r.setHeader("content-type",types[path.extname(f)]??"");r.end(fs.readFileSync(f));}).listen(4173);
let failed=0; const ok=(n,c)=>{console.log((c?"PASS ":"FAIL ")+n); if(!c)failed++;};
const b=await chromium.launch();
for (const [w,h] of [[360,740],[768,1024],[1280,800]]) {
  const p=await b.newPage({viewport:{width:w,height:h}}); const errs=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>m.type()==="error"&&errs.push(m.text()));
  await p.goto("http://localhost:4173/");
  ok(`${w}: English by default`,await p.getByRole("heading",{level:1}).innerText()==="A quiet place to read");
  ok(`${w}: no horizontal scroll (EN)`,await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.screenshot({path:`/tmp/shot-${w}.png`,fullPage:true});
  if(w<768){await p.getByRole("button",{name:"Menu"}).click(); ok(`${w}: mobile menu opens`,await p.locator("#mobile-nav").isVisible());}
  await p.getByRole("combobox").selectOption("ru"); await p.reload();
  ok(`${w}: Russian persists after reload`,(await p.getByRole("heading",{level:1}).innerText()).startsWith("Спокойное"));
  ok(`${w}: no horizontal scroll (RU)`,await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  ok(`${w}: no console errors`,errs.length===0); if(errs.length)console.log(errs);
  await p.close();
}
const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];};
const cr=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((m,n)=>n-m);return (x+.05)/(y+.05);};
for (const [n,f,bg,min] of [["ink on paper","#292D28","#F4F0E8",4.5],["green on paper","#536B58","#F4F0E8",4.5],["white on green","#FFFFFF","#536B58",4.5],["muted token on paper","#5F6158","#F4F0E8",4.5],["control border on paper","#77796F","#F4F0E8",3]]) ok(`contrast ${n} ${cr(f,bg).toFixed(2)}`,cr(f,bg)>=min);
console.log("spec muted #77796F on paper:",cr("#77796F","#F4F0E8").toFixed(2));
await b.close(); srv.close(); process.exit(failed?1:0);
