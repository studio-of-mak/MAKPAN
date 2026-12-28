# python3 release.py <저장소> <버전> <바뀐 점> [--shell 1.1.0]   dist/와 latest.json을 만든다
import sys,json,hashlib,subprocess,os
repo,ver,notes=sys.argv[1:4]; shell=sys.argv[5] if len(sys.argv)>5 else '1.1.0'
subprocess.run(['node',f'{repo}/build.js',f'{repo}/app',f'{repo}/dist','--pack'],check=True)
h=lambda n:hashlib.sha256(open(f'{repo}/dist/{n}','rb').read()).hexdigest()
json.dump({'version':ver,'shell':shell,'notes':notes,'files':{n:h(n) for n in('index.html','fonts.js')}},open(f'{repo}/latest.json','w'),ensure_ascii=False,indent=1)
json.dump({'version':ver},open(f'{repo}/dist/content.json','w'))
