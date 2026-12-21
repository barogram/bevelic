# Bevelic

我做 Java 后端开发，写过银行基础平台的告警和发布审计，也做过金融机构文件对账。做对账时，要逐笔比对机构明细和业务库，还要核对文件内的明细合计与汇总数；出了差异，要能找到具体哪一笔。做告警聚合时，我也关心类似的问题：合并后的通知，还能不能追到原始事件？

工作之外，我喜欢把自己反复遇到的问题做成工具。下面几个项目可以直接看代码：

- **[Agent Relay](https://github.com/barogram/AgentRelayNext)**：我用它把 AI 写代码和评审分开。一个工具在独立的 Git 工作区实现改动，另一个只读评审；最后由我看过差异、测试结果和评审意见，再决定是否采用。
- **[CFDeck](https://github.com/barogram/CFDeck)**：在电脑和 Android 手机上管理 Cloudflare。我可以查域名到期时间、改 DNS 记录，或看哪条 Tunnel 断了，不用在几个控制台之间来回找。
- **[eoysky-common-utils](https://github.com/bevelic/eoysky-common-utils)**：早期写的 Java 公共库，封装 HTTP 请求、表单和 JSON 序列化，以及接口返回和分页结果。
- **[Lyra](https://github.com/barogram/lyra)**：给自托管音乐库整理歌词、修正标签、查找重复曲目的 Python 工具。

我在 [北纬海狸](https://bevelic.dev/) 记录开发笔记和排查问题的过程。
