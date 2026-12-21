"""Import a Hexo model export. Run from the Astro repository."""
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import urllib.parse

export, old = map(Path, sys.argv[1:])
data = json.loads(export.read_text())
root = Path('.')
series = {
    'file-reconciliation-design': ('reconciliation', '2018–2022 年的文件核对实践'),
    'reconciliation-rerun': ('reconciliation', '2018–2022 年的文件核对实践'),
    'alert-window-and-dedup': ('bank-platform', '2025–2026 年的告警开发实践'),
    'release-audit-that-can-answer-questions': ('bank-platform', '银行基础平台的发布审计实践'),
    'rule-sync-across-sites': ('bank-platform', '银行基础平台的告警开发实践'),
    'claude-code-yong-liao-liang-ge-yue-lai-shuo-shuo-gan-shou': ('ai-workflow', ''),
    'claude-code-pei-zhi-can-kao-shou-ce': ('ai-workflow', ''),
    'mcp-xie-yi-chu-shi': ('ai-workflow', ''),
    '20260409-wo-de-ai-agent-diao-du-neng-li-jian-she-xie-lei-shi': ('ai-workflow', ''),
}
intro = {
    'claude-code-yong-liao-liang-ge-yue-lai-shuo-shuo-gan-shou': '早期试用笔记。Claude Code 于 2025 年 2 月 24 日公开预览，本文讨论的是预览期的使用方式。',
    'rag-xi-tong-da-jian-quan-guo-cheng-2023': '这篇笔记起于 2023 年的 RAG 学习。现有示例引用了后来独立发布的 langchain-community 包，复现时请按现行文档核对依赖。',
    'ji-zhu-jin-hua-de-san-chong-zou-2024-nian-react-he-xin-neng-li-shen-du-pou-xi': '早期笔记基于 React 19 测试阶段的公开资料。React 19 稳定版于 2024 年 12 月发布。',
    'si-you-hua-bu-shu-llm-de-yi-xie-jing-yan': '这是一份本地部署思路的旧笔记。示例中的兼容接口、模型名字和命令可能随版本变化，复现前请核对版本。',
}
titles = {
    'claude-code-yong-liao-liang-ge-yue-lai-shuo-shuo-gan-shou': '初试 Claude Code：它适合接手哪些开发任务？',
    '20260409-wo-de-ai-agent-diao-du-neng-li-jian-she-xie-lei-shi': '给 AI Agent 加一层任务调度',
    '2026-04-08-qmd-maintain-rewrite': 'QMD 索引维护脚本重写：检查陈旧索引与失败任务',
    'iflow-cli-zui-quan-pei-zhi-zhi-nan': 'iFlow CLI 配置：环境变量与模型选择',
}
selected = {}
for p in data['posts']:
    if p['published'] and (p['path'] not in selected or len(p['raw']) > len(selected[p['path']]['raw'])):
        selected[p['path']] = p
by_path = {f'/{p}': f'/blog/{p.strip("/").split("/")[-1]}/' for p in selected}
assert len(set(by_path.values())) == len(by_path)
first_seen = {}
for row in subprocess.check_output(['git', '-c', 'core.quotepath=false', '-C', str(old), 'log', '--reverse', '--diff-filter=A',
        '--format=%as', '--name-only', '--no-renames'], text=True).splitlines():
    if re.fullmatch(r'\d{4}-\d{2}-\d{2}', row):
        revision_date = row
    elif row.startswith('source/_posts/'):
        first_seen.setdefault(row.removeprefix('source/'), revision_date)
def body(raw):
    return re.sub(r'\A\ufeff?---[ \t]*\r?\n[\s\S]*?^---[ \t]*\r?\n', '', raw, count=1, flags=re.M).strip()
def update_text(source, slug, old_title):
    lines = []
    in_fence = None
    for line in source.splitlines():
        fence = re.match(r'^\s*(`{3,}|~{3,})', line)
        if fence:
            if not in_fence:
                in_fence = fence[1]
            elif fence[1][0] == in_fence[0] and len(fence[1]) >= len(in_fence):
                in_fence = None
            lines.append(line)
            continue
        if in_fence:
            lines.append(line)
            continue
        if line.startswith('# '):
            if not any(x.strip() for x in lines):
                continue
            line = '#' + line
        if slug.startswith('claude-code-yong-'):
            if '两个月' in line:
                if line.startswith('今年初'):
                    line = '这篇记录几种试用 Claude Code 时关注的场景：重构、补测试和组织上下文。'
                else:
                    continue
            line = line.replace('第一个月其实还在适应期。', '刚上手时，我得先习惯在对话里讲清楚任务。')
            line = line.replace('但不是那种"Copilot 可以扔了"的感觉。', '我还是会用 Copilot 做日常补全。')
        if slug.startswith('ji-zhu-jin-hua-') and line.startswith('React 19的发布'):
            line = 'React 19 稳定版发布前后，我最感兴趣的是 React Compiler。它把一部分原本手写的 memoization 交给编译器。'
        if slug == 'mcp-xie-yi-chu-shi' and line.startswith('2025 年初，Anthropic 发布'):
            line = 'Anthropic 在 2024 年 11 月开源了 MCP（Model Context Protocol）。我用它理解一件事：应用怎样用同一种方式发现、连接和调用外部工具。'
        if slug in ('page', 'about', 'friends'):
            line = line.replace('https://astralwave.org', 'https://bevelic.dev').replace('https://blog.bevelic.dev', 'https://bevelic.dev')
        for path, new in by_path.items():
            line = line.replace(f']({path}', f']({new}')
        line = re.sub(r'^\{% note (?:color:\S+ )?(.+?) %\}$', r'> \1', line)
        line = re.sub(r'^\{% quot (?:icon:\S+ )?(.+?) %\}$', r'## \1', line)
        line = re.sub(r'^\{% box (?:\[[^\]]+\] )?(.+?) %\}$', r'## \1', line)
        line = re.sub(r'^\{% folding (.+?) %\}$', r'<details><summary>\1</summary>\n', line)
        if line == '{% endfolding %}':
            line = '\n</details>'
        if re.match(r'^\{% (?:banner|navbar|endbanner|endbox|endtimeline)\b', line):
            continue
        remote = re.match(r'^\{% (friends|timeline) .*?api:(https://\S+) %\}$', line)
        if remote:
            label = '友链数据源' if remote[1] == 'friends' else '友链订阅源'
            line = f'[{label}]({remote[2]})'
        if re.match(r'^\{%\s', line):
            raise ValueError(f'Unconverted template tag in {slug}')
        line = re.sub(r'^(?:说实话|总的来说|总而言之|众所周知)[，,]\s*', '', line)
        lines.append(line)
    return '\n'.join(lines).strip()
def write_markdown(folder, name, meta, content):
    text = '\n'.join(f'{k}: {json.dumps(v, ensure_ascii=False)}' for k, v in meta.items() if v not in (None, '', []))
    (root / 'src/content' / folder / f'{name}.md').write_text(f'---\n{text}\n---\n\n{content}\n')
for path, p in selected.items():
    slug = path.strip('/').split('/')[-1]
    topic = p.get('topic') or ('ai' if slug.startswith('claude-') else 'tools')
    group, experience = series.get(slug, ('', ''))
    if 'qmd-' in slug: group = 'qmd'
    if 'openclaw-' in slug and not group: group = 'openclaw'
    section = body(p['raw'])
    # The old article documented a configuration change that weakened a request
    # guard. Keep the incident and diagnostic lesson without the workaround.
    if 'ssrf-' in slug:
        section = '''Telegram 文件下载失败时，聊天消息仍然能收到。问题只出现在处理附件这一步。Gateway 日志显示，附件下载请求被出站安全策略拦住了。这个信号比“Telegram 不通”具体得多。

## 怎么区分网络和策略问题

我会先拆开两条链路看：消息是否已经送达，服务是否实际尝试获取附件。如果消息正常、附件下载又有明确的策略拦截记录，就应该先查看官方接口域名、实际请求目标、DNS 解析和代理配置。别在不确定原因时反复重启。

## 怎么验收修复

用一个已知合法的附件验证下载，再核对出站请求是否符合平台规定。有自己的代理或网络出口时，额外确认部署环境和本机的解析结果是一致的。能下载只是第一项，原有安全限制仍然生效也要验收。

这次排查给我留下来的习惯是：看到“下载失败”，先找请求在哪一层停了。日志里如果已经给出了拦截理由，就沿着那条线往下查。'''
    if slug.startswith('claude-code-yong-'):
        desc = '从日常补全、重构、测试和上下文管理看早期 Claude Code。'
    elif 'ssrf-' in slug:
        desc = '从 Gateway 的拦截日志区分 Telegram 附件下载中的网络与策略问题。'
    else:
        desc = p.get('description') or ''
    write_markdown('posts', slug, dict(title=titles.get(slug,p['title']), pubDatetime=p['date'],
        description=desc, slug=slug, legacyPath=f'/{path}', tags=p['tags'],
        categories=p['categories'], topic=topic, series=group,
        experience=experience, note=intro.get(slug), recordedOn=first_seen.get(p['source']),
        retrospective=bool(first_seen.get(p['source'], p['date'][:10])[:7] > p['date'][:7])),
        update_text(section, slug, p['title']))
for p in data['pages']:
    if not p['path'].endswith('/index.html'):
        continue
    path = p['path'].removesuffix('index.html').strip('/')
    content = update_text(body(p['raw']), path, str(p['title']))
    if path in {'page', 'about'}:
        content = content.replace('Astral Wave', '星辰跳动')
    if path == 'about':
        content = content.replace('文章有疏漏，欢迎留言。', '文章有疏漏，可以到 GitHub 提 Issue。')
    if path == 'friends':
        content = content.replace('Astral Wave', '星辰跳动').replace('满足条件后，请在下方评论或者直接提 Issue 申请。', '想交换友链的话，可以在 GitHub 提 Issue。').replace('可以在文章下面留言，或者 GitHub 交流', '可以在 GitHub 交流').replace('留言或提 Issue', '提 Issue').replace('在本文下方评论，或者去 GitHub 新建 Issue。', '去 GitHub 新建 Issue，带上站点名称、地址和简介。')
    write_markdown('pages', path.replace('/', '--'), dict(title=p['title'], path=path, comments=p.get('comments') is not False), content)
shutil.copytree(old / 'source/assets', root / 'static/assets', dirs_exist_ok=True)
listing = sorted({urllib.parse.unquote('/'+r.removesuffix('index.html')).strip('/') for r in data['routes']
    if r.endswith('/index.html') and r.split('/')[0] in {'archives', 'categories', 'tags', 'wiki', 'topic', 'settings'}
    and not re.search(r'/page/\d+/', r)})
redirects = dict(by_path)
for r in data['routes']:
    if re.search(r'^archives/(?:\d{4}/)?page/\d+/index.html$', r):
        redirects[f'/{r.removesuffix("index.html")}'] = f'/{r.split("page/")[0]}'
    if re.search(r'^page/\d+/index.html$', r):
        redirects[f'/{r.removesuffix("index.html")}'] = '/blog/'
redirects['/atom.xml'] = '/rss.xml'
(root / 'src/data/legacy.json').write_text(json.dumps(dict(redirects=redirects, listing=listing), ensure_ascii=False, indent=2)+'\n')
with (root / 'static/_redirects').open('w') as f:
    for source, destination in sorted(redirects.items()):
        if source.endswith('/'):
            f.write(f'{source.rstrip("/")} {destination} 301\n')
        f.write(f'{source} {destination} 301\n')
print(f'{len(selected)} public articles; {len(listing)} legacy listings; {len(redirects)} redirects')
