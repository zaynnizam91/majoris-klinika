const {contextBridge,ipcRenderer}=require("electron");
contextBridge.exposeInMainWorld("desk",{setUrl:u=>ipcRenderer.send("set-url",u),retry:()=>ipcRenderer.send("retry"),changeUrl:()=>ipcRenderer.send("change-url")});
