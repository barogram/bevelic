---
title: "我的 Windows Terminal 和 PowerShell 7 配置"
pubDatetime: "2026-04-13T19:39:43+08:00"
description: "把 Git 分支放进提示符，用输入历史补全命令，再把主题文件存到本地。"
slug: "20260413-windows-terminal-powershell-7-mei-hua-yu-xiao-lu-zeng-qiang-shi-zhan"
legacyPath: "/2026/04/13/20260413-windows-terminal-powershell-7-mei-hua-yu-xiao-lu-zeng-qiang-shi-zhan/"
tags: ["CLI", "PowerShell", "Windows-Terminal", "Oh-My-Posh"]
categories: ["工具"]
topic: "tools"
recordedOn: "2026-04-13"
retrospective: false
---

从 Mac 切回 Windows，我最不习惯的是提示符里看不到 Git 分支。为了确认自己在哪个分支上，得再敲一条命令。我还想把历史命令补全和常用的快捷函数一起搬过来。

## 终端和 Shell

Windows Terminal 支持多标签、GPU 渲染和 Unicode，正好能显示主题里的图标。

我在系统自带的 PowerShell 5.1 里装不上几个 PSGallery 模块，就另外装了 PowerShell 7。新版用 `pwsh.exe`，原来的 `powershell.exe` 还在。

## 装基础软件

三样东西：

```powershell
winget install Microsoft.PowerShell
winget install JanDeDobbeleer.OhMyPosh -s winget
winget install JanDeDobbeleer.OhMyPosh.Fonts
```

第三行 Nerd Fonts 很容易被忽略，但它是整套美化的前提。Oh My Posh 主题里用了大量特殊图标字符（Git 分支、文件类型、状态符号），普通字体不支持，全显示成方块。

装完字体还有一步：**Windows Terminal → 设置 → PowerShell 配置文件 → 外观 → 字体 → 改成 `JetBrainsMono Nerd Font Mono`**。

如果提示符里只剩一排方块，先检查当前配置文件选的字体。

## 配置 Oh My Posh 主题

我这里从 GitHub 加载主题经常要等很久，有时还会报 `CONFIG NOT FOUND`。

我的做法是把主题文件存本地，彻底不依赖网络：

```powershell
notepad "$HOME\Documents\jandedobbeleer.omp.json"
```

把主题 JSON 粘进去保存，然后在 `$PROFILE` 里引用这个本地路径。启动秒开，再也不会因为网络问题卡住。

主题本身看个人审美，去 [Oh My Posh 官方仓库](https://github.com/JanDeDobbeleer/oh-my-posh) 找一个顺眼的下载到本地就行。

## 装效率插件

三个模块：

```powershell
Install-Module PSReadLine -Force
Install-Module Terminal-Icons -Repository PSGallery -Scope CurrentUser
Install-Module posh-git -Scope CurrentUser -Force
```

分别说一下干嘛的：

**PSReadLine**——命令行编辑增强。核心功能是历史预测：输入几个字符，它会根据历史命令灰显建议，右箭头直接采纳。用过 ZSH `autosuggestions` 的话应该很熟悉这个感觉。PowerShell 7 自带一个版本，但 PSGallery 上的更新更快，建议装最新的。

**Terminal-Icons**——`ls` 的时候给不同文件类型显示不同图标。文件夹、代码文件、图片、配置文件一眼就能区分。纯视觉增强，不影响功能，但文件多了确实好用。

**posh-git**——在提示符里显示 Git 分支名和工作区状态。不用 `git status` 就能知道有没有未提交的修改，跟 Oh My Posh 配合效果不错。

## $PROFILE 完整配置

打开 PowerShell 输入 `notepad $PROFILE`，把以下内容贴进去：

```powershell
# 屏蔽 Oh My Posh 的 AI 命令建议，避免干扰正常输入
$env:POSH_NO_AIPROMPT = $true

# Oh My Posh 加载本地主题，不依赖网络
oh-my-posh init pwsh --config "$HOME\Documents\jandedobbeleer.omp.json" | Invoke-Expression

# 历史预测：输入时灰显建议，右箭头采纳
Set-PSReadLineOption -PredictionSource History
# 列表视图，比默认内联显示更清晰
Set-PSReadLineOption -PredictionViewStyle ListView
# 预测文本浅灰色，不抢眼
Set-PSReadLineOption -Colors @{ InlinePrediction = "$([char]0x1b)[38;5;244m" }
# Tab 菜单式补全
Set-PSReadLineKeyHandler -Key Tab -Function MenuComplete

Import-Module Terminal-Icons
Import-Module posh-git

# 用函数不用 Alias——Alias 不支持参数透传
function gs { git status $args }
function ga { git add . }
function gc { git commit -m $args }
function gp { git push $args }
function gl { git log --oneline --graph --all }
function gd { git diff $args }

function glog {
    git log --graph --pretty=format:'%Cred%h%Creset -%C(yellow)%d%Creset %s %Cgreen(%cr) %C(bold blue)<%an>%Creset' --abbrev-commit
}
```

下面两处设置影响我每天敲命令的习惯。

**函数 vs Alias**：PowerShell 的 Alias 不支持参数传递。写 `set-alias gs git status` 看着没问题，但你想 `gs -s` 传个参数过去就直接报错。用 `function` 就没这个限制，`$args` 会把所有参数透传。

**ListView vs InlineView**：PSReadLine 默认用内联模式（在当前行后面灰显建议），我改成了列表模式——下方弹出一个小列表，类似 IDE 的代码补全。信息量更大，不会跟当前输入混淆。

## Git 状态图标

配完之后进 Git 项目目录，提示符会实时显示状态。刚开始可能看不懂那些符号：

| 符号 | 含义 | 操作 |
|------|------|------|
| `main` | 当前分支 | - |
| `↑` | 本地有提交未推送 | `gp` |
| `↓` | 远程有新提交未拉取 | `git pull` |
| `≡` | 本地和远程同步 | 不用管 |
| `+` | 有新文件已暂存 | 该提交就提交 |
| `!` | 有文件已修改未暂存 | `ga` 或 `git checkout` |

本地改乱了想重置到远程（⚠️ 会丢本地未推送的修改）：

```powershell
git fetch origin
git reset --hard origin/main
```

## 最后两个小设置

这两个不影响功能，但用了之后体验好很多。

**去掉启动 Banner**：每次打开 PowerShell 都会显示一行版权信息，没什么用还占位置。打开终端设置 → PowerShell 配置文件 → 命令行，在路径后面加个 `-nologo`：

```
"%ProgramFiles%\PowerShell\7\pwsh.exe" -nologo
```

**锁定英文输入法**：打命令的时候输入法突然跳成中文，这个体验懂的都懂。终端设置 → 启动 → 默认输入法模式改成 `英文`，改完重启终端生效。

---

## 提示符没变，先查哪儿

如果 Git 分支前面显示的是方块，先看 Windows Terminal 给当前配置选了哪种字体。分支名能显示出来，说明提示符至少跑起来了。

如果连提示符都没变，我会在当前窗口里直接打印 `$PROFILE`。PowerShell 5.1 和 7 默认读的文件不同。把主题写进一个版本，打开另一个窗口，等多久也看不到。

只有历史预测不生效，就用 `Get-Module PSReadLine` 看当前会话实际加载了哪个版本。主题加载报错，再回头核对本地 JSON 的路径和语法。

## 本机和远程终端的区别

这套配置当时花了我约 15 分钟。主题文件放到本地后，打开终端就不用等下载了。

切到 WSL 或通过 SSH 登录后，窗口和字体还是本机的，提示符却由那边的 Shell 决定。本机 PowerShell 里的函数和历史补全也不会自动带过去。
