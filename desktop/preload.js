const {contextBridge,ipcRenderer}=require("electron");
contextBridge.exposeInMainWorld("desk",{setUrl:u=>ipcRenderer.send("set-url",u),retry:()=>ipcRenderer.send("retry"),changeUrl:()=>ipcRenderer.send("change-url"),
arxDir:()=>ipcRenderer.invoke("arx-dir"),arxList:()=>ipcRenderer.invoke("arx-list"),arxSave:(d,c,j,t)=>ipcRenderer.invoke("arx-save",d,c,j,t),arxPick:()=>ipcRenderer.invoke("arx-pick"),arxOpen:()=>ipcRenderer.invoke("arx-open")});
