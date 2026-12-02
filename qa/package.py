from pathlib import Path
import os
import subprocess
from zipfile import ZipFile, ZIP_DEFLATED
from urllib.parse import unquote, urlsplit
from html.parser import HTMLParser
import tempfile

root=Path('.').resolve()
out=root.parent/'交付与备份'/'lijing-ai-classroom-offline.zip'
out.parent.mkdir(exist_ok=True)
tracked=subprocess.check_output(['git','ls-files','-z']).decode('utf-8').split('\0')
evidence=[p.relative_to(root).as_posix() for p in (root/'qa/screenshots').glob('*') if p.is_file()]
files=sorted({p for p in tracked+evidence+['qa/browser-results.json'] if p and p not in ('.gitattributes','.gitignore')})
with ZipFile(out,'w',ZIP_DEFLATED,compresslevel=6) as z:
    for relative in files:
        z.write(root/relative,relative)
with ZipFile(out) as z:
    assert not z.testzip()
    assert {'index.html','assets/media/intro.mp4','qa/browser-results.json','docs/45分钟讲稿.html','docs/demo/xlsx-skill-6e83444.zip'}.issubset(z.namelist())
    assert len([p for p in z.namelist() if p.startswith('qa/screenshots/') and p.endswith('.png')])>=34
    class Links(HTMLParser):
        def handle_starttag(self,tag,attrs):
            for key,target in attrs:
                if key in ('href','src','poster') and target:
                    u=urlsplit(target)
                    if not u.scheme and not u.netloc and u.path:
                        name=Path(os.path.normpath(Path(self.name).parent/unquote(u.path))).as_posix()
                        assert name in z.namelist(),(self.name,name)
    for name in z.namelist():
        if name.endswith('.html'):
            document=Links()
            document.name=name
            document.feed(z.read(name).decode('utf-8-sig'))
    staging=Path(tempfile.mkdtemp(prefix='lijing-release-check-'))
    z.extractall(staging)
    print(f'{len(z.namelist())} package entries verified and extracted')
    print(staging)
print(out)

