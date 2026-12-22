---
title: "我写的第一个 Python 爬虫"
pubDatetime: "2019-08-07T00:48:22+08:00"
description: "一开始只想省掉复制小说章节的麻烦。后来网站一改版，脚本就找不到正文了。"
slug: "di-yi-ge-pa-chong-cheng-xu"
legacyPath: "/2019/08/07/di-yi-ge-pa-chong-cheng-xu/"
tags: ["爬虫", "requests", "实战"]
categories: ["Python", "爬虫"]
topic: "beginner"
recordedOn: "2026-03-18"
retrospective: true
---

2019 年夏天，刚学了点 Python，我就想省下逐章复制小说的功夫。先试着把一章的正文取出来，再让程序沿着目录往下读。

代码里的 `example.com` 是占位地址。要试解析部分，用自己保存的、允许使用的 HTML 就够了。先看目录里有没有 `a.chapter-link`，再看章节页面里有没有 `div.content`。

## 环境准备

```bash
# 安装依赖
pip install requests beautifulsoup4
```

## 第一个爬虫

```python
import requests
from bs4 import BeautifulSoup

# 目标URL
url = "https://example.com/novel/1"

# 伪装浏览器
headers = {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
}

# 发送请求
response = requests.get(url, headers=headers)
response.encoding = 'utf-8'

# 解析HTML
soup = BeautifulSoup(response.text, 'html.parser')

# 提取标题
title = soup.find('h1').get_text()
print(f"小说标题: {title}")

# 提取章节
chapters = soup.find_all('a', class_='chapter-link')
for chapter in chapters[:10]:  # 取前10章
    print(f"- {chapter.get_text()}")
```

## 完整脚本

```python
import requests
from bs4 import BeautifulSoup
import time
import os

class NovelSpider:
    def __init__(self, novel_id):
        self.base_url = f"https://example.com/novel/{novel_id}"
        self.headers = {
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
        }
        self.novel_id = novel_id

    def get_chapter_list(self):
        """获取章节列表"""
        response = requests.get(self.base_url, headers=self.headers)
        soup = BeautifulSoup(response.text, 'html.parser')

        chapters = []
        for a in soup.find_all('a', class_='chapter-link'):
            chapters.append({
                'title': a.get_text(),
                'url': a.get('href')
            })
        return chapters

    def get_chapter_content(self, url):
        """获取章节内容"""
        response = requests.get(url, headers=self.headers)
        soup = BeautifulSoup(response.text, 'html.parser')

        # 获取正文
        content = soup.find('div', class_='content')
        return content.get_text() if content else ""

    def save_novel(self, save_path):
        """保存小说到文件"""
        chapters = self.get_chapter_list()

        with open(save_path, 'w', encoding='utf-8') as f:
            for i, chapter in enumerate(chapters):
                print(f"正在下载: {chapter['title']}")

                content = self.get_chapter_content(chapter['url'])
                f.write(f"\n\n{'='*50}\n")
                f.write(f"{chapter['title']}\n")
                f.write(f"{'='*50}\n\n")
                f.write(content)

                time.sleep(1)  # 别请求太快

        print(f"下载完成，保存到: {save_path}")

# 使用
if __name__ == '__main__':
    spider = NovelSpider('12345')
    spider.save_novel('novel.txt')
```

## 正文乱码

下面的两行任选其一，在读 `response.text` 之前设置。知道文件本来用的编码，就直接指定。

```python
# 解决方案
response.encoding = response.apparent_encoding
# 或者
response.encoding = 'utf-8'
```

## 为什么会保存出一个空文件

这里有两种不同的空结果。目录的类名变了，`find_all` 返回空列表，连章节标题都不会写进去。正文的类名变了，文件里倒是有标题和分隔线，下面却一行字都没有。

后来网站改了版，这个脚本也就用不了了。再写一次，我会先拿一章保存好的样本检查标题和正文。样本过不了，就停下来查页面结构。遇到站点明确限制访问，也应该停下来。
