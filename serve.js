// Tiny static server for local testing: node serve.js [port]
const http=require("http"),fs=require("fs"),path=require("path");
const root=path.join(__dirname,"app"),port=+process.argv[2]||5177;
const T={".html":"text/html",".js":"text/javascript",".css":"text/css",".png":"image/png",".svg":"image/svg+xml",".json":"application/json",".webmanifest":"application/manifest+json"};
http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split("?")[0]);if(p.endsWith("/"))p+="index.html";
 const f=path.join(root,path.normalize(p));if(!f.startsWith(root)){r.writeHead(403);return r.end()}
 fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end("not found")}r.writeHead(200,{"Content-Type":T[path.extname(f)]||"application/octet-stream"});r.end(d)})
}).listen(port,()=>console.log("Slither on http://localhost:"+port));
