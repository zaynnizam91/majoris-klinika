import * as ResEdit from 'resedit';import fs from 'fs';
const [,,inp,out,ico]=process.argv;
const exe=ResEdit.NtExecutable.from(fs.readFileSync(inp),{ignoreCert:true});const res=ResEdit.NtExecutableResource.from(exe);
const iconFile=ResEdit.Data.IconFile.from(fs.readFileSync(ico));
const groups=ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
const lang=groups.length?groups[0].lang:1033,id=groups.length?groups[0].id:1;
ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries,id,lang,iconFile.icons.map(i=>i.data));
const vi=ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
if(vi){vi.setStringValues({lang:1033,codepage:1200},{FileDescription:'LOR Doktor M',ProductName:'LOR Doktor M',CompanyName:'Majoris Inc',OriginalFilename:'LOR Doktor M.exe',InternalName:'LOR Doktor M'});vi.outputToResourceEntries(res.entries)}
res.outputResource(exe);fs.writeFileSync(out,Buffer.from(exe.generate()));console.log('groups',groups.length,'icons',iconFile.icons.length);
