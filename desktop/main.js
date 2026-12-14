const {app,BrowserWindow,Menu,ipcMain,shell,dialog}=require("electron");
const path=require("path"),fs=require("fs");
if(process.platform==="win32")app.setAppUserModelId("uz.majoris.lordoktorm");
if(!app.requestSingleInstanceLock()){app.quit();process.exit(0)}
const cfgFile=()=>path.join(app.getPath("userData"),"config.json");
const readCfg=()=>{try{return JSON.parse(fs.readFileSync(cfgFile(),"utf8"))}catch(e){return{}}};
const writeCfg=c=>{try{fs.writeFileSync(cfgFile(),JSON.stringify(c))}catch(e){}};
let win;
function normUrl(u){u=String(u||"").trim();if(!u)return"";if(!/^https?:\/\//i.test(u))u="https://"+u;try{return new URL(u).href}catch(e){return""}}
function askUrl(){win.loadFile(path.join(__dirname,"setup.html"))}
function open(){const u=normUrl(readCfg().url);if(!u){askUrl();return}win.loadURL(u)}
function create(){
win=new BrowserWindow({width:1366,height:820,minWidth:900,minHeight:600,title:"LOR Doktor M",icon:path.join(__dirname,process.platform==="win32"?"icon.ico":"icon.png"),autoHideMenuBar:true,backgroundColor:"#0b1220",webPreferences:{preload:path.join(__dirname,"preload.js"),contextIsolation:true,nodeIntegration:false}});
Menu.setApplicationMenu(null);win.maximize();
win.webContents.setWindowOpenHandler(({url})=>{if(/^https?:/i.test(url)&&readCfg().url&&new URL(url).origin===new URL(normUrl(readCfg().url)).origin)return{action:"allow"};if(/^https?:/i.test(url))shell.openExternal(url);return{action:"deny"}});
win.webContents.on("did-fail-load",(e,code,desc,url,main)=>{if(main&&code!==-3)win.loadFile(path.join(__dirname,"offline.html"),{query:{e:desc}})});
win.webContents.on("before-input-event",(e,i)=>{if(i.type==="keyDown"){if(i.key==="F5"||(i.control&&i.key.toLowerCase()==="r")){win.webContents.reloadIgnoringCache();e.preventDefault()}if(i.key==="F11"){win.setFullScreen(!win.isFullScreen());e.preventDefault()}if(i.control&&i.shift&&i.key.toLowerCase()==="u"){askUrl();e.preventDefault()}}});
open()}
ipcMain.on("set-url",(e,u)=>{const n=normUrl(u);if(!n)return;const c=readCfg();c.url=n;writeCfg(c);win.loadURL(n)});
const arxDir=()=>{const c=readCfg();return c.arxDir||path.join(process.env.OneDrive||process.env.OneDriveConsumer||app.getPath("documents"),"LOR Arxiv")};
const idxFile=()=>path.join(arxDir(),"index.json");
const readIdx=()=>{try{return JSON.parse(fs.readFileSync(idxFile(),"utf8"))}catch(e){return{}}};
ipcMain.handle("arx-dir",()=>arxDir());
ipcMain.handle("arx-list",()=>readIdx());
ipcMain.handle("arx-save",(e,d,csv,json,ts)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(String(d)))throw new Error("sana noto'g'ri");const dir=path.join(arxDir(),d.slice(0,4),d.slice(5,7));fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,d+".csv"),String(csv),"utf8");fs.writeFileSync(path.join(dir,d+".json"),String(json),"utf8");const ix=readIdx();ix[d]=+ts||Date.now();fs.writeFileSync(idxFile(),JSON.stringify(ix));return true});
ipcMain.handle("arx-pick",async()=>{const r=await dialog.showOpenDialog(win,{title:"Arxiv papkasini tanlang",properties:["openDirectory","createDirectory"],defaultPath:arxDir()});if(!r.canceled&&r.filePaths[0]){const c=readCfg();c.arxDir=r.filePaths[0];writeCfg(c)}return arxDir()});
ipcMain.handle("arx-open",()=>{fs.mkdirSync(arxDir(),{recursive:true});return shell.openPath(arxDir())});
ipcMain.on("retry",()=>open());ipcMain.on("change-url",()=>askUrl());
app.on("second-instance",()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
app.whenReady().then(create);app.on("window-all-closed",()=>app.quit());
