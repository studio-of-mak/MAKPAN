// 맥 앱 만들기: node build.js  → out/Harikomi-darwin-arm64/Harikomi.app
(async()=>{const {packager}=await import('@electron/packager'),{flipFuses,FuseVersion,FuseV1Options:F}=await import('@electron/fuses'),fs=require('fs'),path=require('path');
const [dir]=await packager({dir:'app',out:'out',overwrite:true,platform:'darwin',arch:'arm64',electronVersion:'45.8.2',electronZipDir:'zips',name:'Harikomi',appBundleId:'com.harikomi.app',appCategoryType:'public.app-category.graphics-design',icon:'icon.icns',asar:true,
 extendInfo:{CFBundleDisplayName:'하리꼬미',LSHasLocalizedDisplayName:true,CFBundleDevelopmentRegion:'ko',CFBundleDocumentTypes:[{CFBundleTypeName:'PDF',CFBundleTypeRole:'Viewer',LSHandlerRank:'Alternate',LSItemContentTypes:['com.adobe.pdf']}],NSHumanReadableCopyright:''}});
const c=path.join(dir,'Harikomi.app/Contents'),r=c+'/Resources';
for(const d of fs.readdirSync(r))if(d.endsWith('.lproj')&&!/^(ko|en)\.lproj$/.test(d))fs.rmSync(path.join(r,d),{recursive:true});
fs.mkdirSync(r+'/ko.lproj',{recursive:true});fs.writeFileSync(r+'/ko.lproj/InfoPlist.strings','CFBundleDisplayName = "하리꼬미";\nCFBundleName = "하리꼬미";\n');
const fr=c+'/Frameworks/Electron Framework.framework/Versions/A/Resources';for(const d of fs.readdirSync(fr))if(d.endsWith('.lproj')&&!/^(ko|en|en_GB)\.lproj$/.test(d))fs.rmSync(path.join(fr,d),{recursive:true});
await flipFuses(path.join(dir,'Harikomi.app'),{version:FuseVersion.V1,[F.RunAsNode]:false,[F.EnableNodeOptionsEnvironmentVariable]:false,[F.EnableNodeCliInspectArguments]:false,[F.OnlyLoadAppFromAsar]:true});
console.log(dir)})().catch(e=>{console.error(e);process.exit(1)})
