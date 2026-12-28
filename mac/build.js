// 맥 앱 만들기: node build.js  → out/Makpan-darwin-arm64/Makpan.app
(async()=>{const {packager}=await import('@electron/packager'),{flipFuses,FuseVersion,FuseV1Options:F}=await import('@electron/fuses'),fs=require('fs'),path=require('path');
// 막에게만 주는 견본. 폴더를 알려 줄 때만 담는다. 담은 설치 파일은 저장소, 릴리스, 웹에 올리지 않는다
const gift=process.env.HARIKOMI_SWATCHES;if(gift&&(path.basename(gift)!=='swatches'||!fs.existsSync(path.join(gift,'swatches.json'))))throw new Error('HARIKOMI_SWATCHES는 swatches.json이 든 swatches 폴더여야 합니다');console.log(gift?'견본을 담습니다. 공개된 곳에 올리지 마세요':'견본 없이 만듭니다');

const [dir]=await packager({dir:'app',out:'out',overwrite:true,platform:'darwin',arch:'arm64',electronVersion:'45.8.2',electronZipDir:'zips',name:'Makpan',appBundleId:'com.harikomi.app',appCategoryType:'public.app-category.graphics-design',icon:'icon.icns',asar:true,...(gift?{extraResource:[path.resolve(gift)]}:{}),
 extendInfo:{CFBundleDisplayName:'막판',LSHasLocalizedDisplayName:true,CFBundleDevelopmentRegion:'ko',CFBundleDocumentTypes:[{CFBundleTypeName:'PDF',CFBundleTypeRole:'Viewer',LSHandlerRank:'Alternate',LSItemContentTypes:['com.adobe.pdf']}],NSHumanReadableCopyright:''}});
const c=path.join(dir,'Makpan.app/Contents'),r=c+'/Resources';
for(const d of fs.readdirSync(r))if(d.endsWith('.lproj')&&!/^(ko|en)\.lproj$/.test(d))fs.rmSync(path.join(r,d),{recursive:true});
fs.mkdirSync(r+'/ko.lproj',{recursive:true});fs.writeFileSync(r+'/ko.lproj/InfoPlist.strings','CFBundleDisplayName = "막판";\nCFBundleName = "막판";\n');
// 아이콘을 바꾸면 파일 이름도 바꾼다. 이름이 같으면 맥이 전에 기억해 둔 옛 그림을 계속 보여 준다
const ICON='makpan-1.3.1.icns',info=c+'/Info.plist',xml=fs.readFileSync(info,'utf8'),old=xml.match(/<key>CFBundleIconFile<\/key>\s*<string>([^<]+)<\/string>/)[1];fs.renameSync(path.join(r,old),path.join(r,ICON));fs.writeFileSync(info,xml.replace(/(<key>CFBundleIconFile<\/key>\s*<string>)[^<]+/,'$1'+ICON));
const fr=c+'/Frameworks/Electron Framework.framework/Versions/A/Resources';for(const d of fs.readdirSync(fr))if(d.endsWith('.lproj')&&!/^(ko|en|en_GB)\.lproj$/.test(d))fs.rmSync(path.join(fr,d),{recursive:true});
await flipFuses(path.join(dir,'Makpan.app'),{version:FuseVersion.V1,[F.RunAsNode]:false,[F.EnableNodeOptionsEnvironmentVariable]:false,[F.EnableNodeCliInspectArguments]:false,[F.OnlyLoadAppFromAsar]:true});
console.log(dir)})().catch(e=>{console.error(e);process.exit(1)})
