import html
from pathlib import Path
import re
import markdown

root = Path('.')
index = root / 'index.html'
source = index.read_text(encoding='utf-8-sig')
titles = re.findall(r'<section id="([^"]+)"[^>]*?data-minutes="(\d+)" data-part="(\d+)">(.*?)</section>',source,re.S)
parts = ['第一部分 · 认识人工智能产品（15 分钟）', '第二部分 · 提示词优化（15 分钟）', '第三部分 · Skill 与 Agent 实战（12 分钟）', '总结（3 分钟）']
cues = [
    '片头约 11 秒｜问一项重复工作｜请两人分享',
    '用通知、海报、宣传素材三道快题热身｜点击揭示选型建议',
    '打开两类官方入口｜用同一份输入作对照｜讨论隐私与预算',
    '先定海报主体｜对照片段测试标准｜点击给出四项核对',
    '给学员 1 分钟选自己的工作｜讨论三个候选入口',
    '读案例｜30 秒回忆以前的培训｜确认最易出错的字段',
    '先请学员猜遗漏｜点击显示三个缺口｜现场各补一句',
    '逐条串讲六项｜让学员用自己的话解释质量标准',
    '讲解 1 分钟｜练习 2 分钟｜分享和复制 2 分钟',
    '读出三轮追问｜举例删掉无来源的二维码|现场查证',
    '解释 Skill 与 Agent 的分工｜请学员报一条团队规则',
    '投影 GitHub｜检查维护者、许可证、目录和调用要求',
    '打开实跑记录｜用产物与调用日志说明实际执行｜核对事实',
    '并排打开两组文件｜输入 4、5、5、6 或调出重算记录｜现场点评',
    '半分钟写任务｜两人分享｜各确定一个核对动作',
    '确认可复用的方法｜给出手册和资料入口｜准时结束'
]
plain = lambda s: html.unescape(re.sub(r'<[^>]+>','',s)).strip()
lines = ['# 45 分钟讲稿', '', '《AI 赋能社工：从工具选择到智能体实战》', '', '先解压课件，打开 index.html，确认播放器无声、窗口可全屏。第二部分用课件内的虚构数据。第三部分有两组已执行的文件与日志，可按页内链接投影。每页可点「讲师」查看同一份备注。','']
previous = None
t = 0
fmt = lambda m: f'{m:02d}:00'
for n,(slide,minutes,part,body) in enumerate(titles,1):
    if part != previous:
        previous = part
        lines += [f'## {parts[int(part)]}','']
    title = re.search(r'<h[12](?: [^>]*)?>(.*?)</h[12]>',body,re.S)[1].replace('<br>',' ')
    notes = plain(re.search(r'<aside class="notes">(.*?)</aside>',body,re.S)[1])
    end = t + int(minutes)
    lines += [f'### {n:02d}｜{fmt(t)}–{fmt(end)}｜{plain(title)}', '', '**控场**　'+cues[n-1].replace('|','｜'), '', notes, '']
    t = end
assert len(titles)==16 and t==45
(root / 'docs/45分钟讲稿.md').write_text('\n'.join(lines),encoding='utf-8')
target = [root/'docs'/name for name in ('45分钟讲稿.md','产品核实.md','实操证据.md','来源与依赖.md','视频来源与许可.md','动效与浏览器验收.md')]
public = [p for p in target if p.exists()] + list((root/'docs/demo').rglob('*.md')) + [root/'docs/设计查询.md']
for p in public:
    raw=p.read_text(encoding='utf-8-sig')
    raw=re.sub(r'\]\(([^):]+)\.md\)',r'](\1.html)',raw)
    body = markdown.markdown(raw,extensions=['tables','fenced_code'])
    depth=len(p.relative_to(root).parts)-1
    back = '../'*depth+'index.html'
    doc=f'''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{p.stem}</title><style>body{{max-width:1060px;margin:3rem auto;padding:0 1.35rem;background:#f5f3e8;color:#102921;font:18px/1.75 "Microsoft YaHei","PingFang SC",system-ui}}h1,h2,h3{{line-height:1.3}}table{{border-collapse:collapse;width:100%}}td,th{{border-bottom:1px solid #8faa9b;padding:.55rem;text-align:left}}a{{color:#176248;text-underline-offset:.18em}}pre{{overflow:auto}}code{{overflow-wrap:anywhere}}nav{{border-bottom:1px solid #a3b8ac;margin-bottom:2rem;padding-bottom:.6rem}}header{{overflow-x:auto}}</style><nav aria-label="课件"><a href="{back}">← 返回课件</a></nav><main>{body}</main></html>'''
    p.with_suffix('.html').write_text(doc,encoding='utf-8')
for p in target:
    source=source.replace('docs/'+p.name,'docs/'+p.with_suffix('.html').name)
index.write_text(source,encoding='utf-8')

