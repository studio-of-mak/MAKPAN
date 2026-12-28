# 리눅스에서 dmg까지 한 번에: 앱 묶기 → 서명(ad-hoc) → HFS+ 이미지 → 압축 dmg
set -e; cd "$(dirname "$0")"; OUT=${1:-Harikomi.dmg}
node build.js; A=out/Harikomi-darwin-arm64/Harikomi.app
rc/bin/rcodesign sign $A > sign.log 2>&1
rm -rf stage raw.img; mkdir stage; cp -a $A stage/; ln -s /Applications stage/Applications; cp icon.icns stage/.VolumeIcon.icns
python3 - <<'P'
from ds_store import DSStore
with DSStore.open('stage/.DS_Store','w+') as d:
    d['.']['bwsp']={'ShowStatusBar':False,'ShowToolbar':False,'ShowTabView':False,'ShowPathbar':False,'ShowSidebar':False,'ContainerShowSidebar':False,'WindowBounds':'{{300, 220}, {560, 340}}'}
    d['.']['icvp']={'viewOptionsVersion':1,'backgroundType':0,'backgroundColorRed':1.0,'backgroundColorGreen':1.0,'backgroundColorBlue':1.0,'gridOffsetX':0.0,'gridOffsetY':0.0,'gridSpacing':100.0,'arrangeBy':'none','showIconPreview':True,'showItemInfo':False,'labelOnBottom':True,'textSize':13.0,'iconSize':112.0,'scrollPositionX':0.0,'scrollPositionY':0.0}
    d['.']['vSrn']=('long',1); d['Harikomi.app']['Iloc']=(150,140); d['Applications']['Iloc']=(410,140)
P
truncate -s $(( $(du -sm stage | cut -f1) + 40 ))M raw.img; mkfs.hfsplus -v Harikomi raw.img >/dev/null
b/hfs/hfsplus raw.img addall stage --symlinks=clone_link > hfs.log
fsck.hfsplus -fn raw.img | tail -1
b/dmg/dmg build raw.img "$OUT" > dmg.log
ls -la "$OUT"
