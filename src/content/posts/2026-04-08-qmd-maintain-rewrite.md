---
title: "QMD 索引重建前，我给脚本加了哪些检查"
pubDatetime: "2026-04-08T21:30:00+08:00"
description: "旧进程退出了吗？备份能用吗？还有 581 份文件被标成了幽灵文档，得先弄清它们来自哪里。"
slug: "2026-04-08-qmd-maintain-rewrite"
legacyPath: "/2026/04/08/2026-04-08-qmd-maintain-rewrite/"
tags: ["QMD", "Shell", "自动化", "SQLite", "CI/CD"]
categories: ["运维", "DevOps"]
topic: "devops"
series: "qmd"
recordedOn: "2026-04-10"
retrospective: false
---

> 2026-12-10 补记。下面是 4 月的脚本。12 月复查时，两台 Mac 上都没找到还在跑的维护任务。

我把 QMD 的索引维护脚本重新整理了一遍。旧脚本能跑，但任务重叠时状态不好判断，进程退出后留下的锁也可能影响下一次执行。

## 旧脚本在哪些地方会出错

之前脚本的核心功能是有的：健康检查、幽灵文档清理、WAL checkpoint、全量重建。但有几个一直没解决的问题：

1. **Locking 有 TOCTOU 竞态**——两个 cron 实例同时触发时都能通过锁检查
2. **`kill` 进程后不 `wait`**——发了 SIGKILL 就继续，进程可能还没退出
3. **`full_rebuild` 删除 DB 前无备份**——出问题没有任何回滚手段
4. **`repair_embeddings` 超时后 DB 状态不确定**——没有完整性验证
5. **无多进程安全机制**——多个进程同时跑时互相干扰

这些问题单独看都不致命，但凑在一起就成了隐患。尤其是第 1 条——cron 每 7 分钟触发一次，如果上一次跑完，第二次进来还好；如果上一次卡住了，第二次也进来，两个都在跑，那就真会出事。

## 两个进程同时取锁

我比较了三种写法。

| 方案 | 原理 | 优点 | 缺点 |
|------|------|------|------|
| `flock` | 专用文件锁工具 | 用法简单，语义清晰 | macOS 默认不带，需要安装 |
| `ln` 硬链接原子创建 | 原子创建文件，第二次会失败 | POSIX 兼容，无需外部依赖 | macOS 上 `ln` 创建的是硬链接，不是 symlink，无法跨文件系统，且 dotlock 检测逻辑不对 |
| `mkdir` 原子创建 | `mkdir` 在 POSIX 下原子创建目录 | 全系统通用，无需依赖 | 需要手动清理锁文件 |

当时这台 Mac 没有 `flock` 命令。试过硬链接后，我改用 `mkdir`。同一路径只能有一个进程先建成目录。另一个进程会等一秒再试，只有传了正数超时值，才会在等够时间后返回失败。

```bash
# 获取锁：原子创建锁目录
dotlock_acquire() {
    local dotlock="$1"
    local timeout="${2:-0}"
    local waited=0

    # 原子操作：mkdir 第二次会失败，不会出现 TOCTOU
    while ! mkdir "$dotlock" 2>/dev/null; do
        if (( timeout > 0 && waited >= timeout )); then
            return 1  # 等待超时
        fi
        sleep 1
        (( waited++ ))
    done

    # 把当前 PID 写进去，方便调试和死锁检测
    echo $$ > "$dotlock/pid"
    return 0
}

# 释放锁：原子删除锁目录
dotlock_release() {
    local dotlock="$1"
    local holder
    holder="$(cat "$dotlock/pid" 2>/dev/null)"

    # 只有持有者才能释放，防止误删别人的锁
    [[ "$holder" == "$$" ]] && rm -rf "$dotlock"
}
```

这里有个细节：`rm -rf` 删锁目录本身是安全的，因为释放前会检查 PID——只有自己的 PID 写进去了才删。这比单纯的 dotlock 文件多了一层保护。

## 发出 kill 后还要等进程退出

把信号发出去时，旧进程可能还在写数据。先看原来的写法。

```bash
# 之前的问题代码
kill "$pid" 2>/dev/null || true
sleep 2
kill -9 "$pid" 2>/dev/null || true
fix "Killed stuck embed process: pid=$pid"  # ← 这里不等进程退出就继续了
```

`sleep 2` 完全不足以保证进程退出。尤其是 Java/Node 这类进程，SIGKILL 发出去之后操作系统需要调度时间片来真正终止它，2 秒可能还不够。

修复后的代码：

```bash
# 等待进程真正退出，最多 N 秒
wait_for_exit() {
    local pid=$1
    local max_wait=${2:-5}
    local count=0

    # 进程不存在 = 已退出
    kill -0 "$pid" 2>/dev/null || return 0

    # 轮询等待，每次 1 秒
    while (( count < max_wait )); do
        kill -0 "$pid" 2>/dev/null || return 0
        sleep 1
        (( count++ ))
    done

    return 1  # 等待超时
}

# 使用
kill "$pid" 2>/dev/null || true
wait_for_exit "$pid" 3 || true   # 最多等 3 秒
kill -9 "$pid" 2>/dev/null || true
wait_for_exit "$pid" 3 || true   # SIGKILL 后也要等
```

`kill -0 "$pid"` 是个很有用的技巧——不发送任何信号，但会检查进程是否存在。这比 `ps` 查进程表更可靠，也不会有竞态。

## 重建前先备份数据库

`full_rebuild` 删除 DB 是这次我最在意的操作。原来的脚本直接 `rm -f "$DB_PATH"`，没有任何备份。这意味着如果重建失败，原始数据也丢了。

修复后的逻辑：

```bash
full_rebuild() {
    local backup_dir="${BACKUP_DIR:-/tmp/qmd-backups}"
    mkdir -p "$backup_dir"

    # 备份到带时间戳的文件
    local ts
    ts="$(date '+%Y%m%d_%H%M%S')"
    local backup_file="${backup_dir}/index.sqlite.${ts}"

    # 备份失败 = 拒绝删除原始 DB
    if ! cp -p "$DB_PATH" "$backup_file" 2>/dev/null; then
        error "Backup failed — refusing to delete DB. Backup file: $backup_file"
        return 1
    fi

    info "Backup: $backup_file"

    # 重建
    rm -f "${DB_PATH}" "${DB_PATH}-wal" "${DB_PATH}-shm"

    # 重建后必须验证完整性
    local integrity
    integrity="$(sql_value "PRAGMA integrity_check;")"
    if [[ "$integrity" != "ok" ]]; then
        error "DB integrity check failed after rebuild — rolling back"
        mv "$backup_file" "$DB_PATH"  # 回滚
        return 1
    fi

    fix "Full rebuild completed with integrity verified"
}
```

备份失败，函数就在删除原库之前退出。

## 没改文件时跳过更新

之前的脚本每次跑都会调 `qmd update`，不管文件有没有变化。这在文件多的时候很慢，而且会无意义地触发重新嵌入。

加了个简单的增量感知：

```bash
# 记录上次状态到文件
record_fs_state() {
    local state_file="${STATE_DIR}/fs_state.last"
    mkdir -p "$(dirname "$state_file")"

    # 记录每个 collection 的最新文件 mtime
    # ...
}

# 检测是否有文件发生了变化
has_fs_changes() {
    local state_file="${STATE_DIR}/fs_state.last"
    [[ -f "$state_file" ]] || return 0  # 首次运行，视为有变化

    # 比对当前 mtime vs 上次记录
    # 有变化 → return 0（shell 语义：成功 = 有变化）
    # 无变化 → return 1
}
```

这里只比较修改时间，不计算内容哈希。它能跳过许多空跑，但如果文件改过又保留了原来的时间戳，就会漏报。

## 连续失败几次才通知

cron 每次都启动新进程。上一次失败了几次，下一次得从 `${STATUS_FILE}` 里读。那时我把阈值设为连续失败三次，到了第三次才发 Telegram 通知。

[另一篇笔记](/blog/2026-04-08-qmd-maintain-refactor/)里有锁目录和连续失败计数的代码。这里只看一次重建前能查出哪些问题。

## 一次试跑给出的重建建议

我先让脚本只打印准备做的事。

```
[INFO] Running process pre-flight...
[WARN] MCP process bloat: 5 processes (max=3)
[INFO] Running health checks...
[WARN] Ghost documents: 581
[WARN] 483 documents need embeddings (total=1462, embedded=979)
[WARN] High ghost count (581 >= 200) -> full rebuild
[INFO] Starting full rebuild...
```

这次试跑的退出码是 0，原有状态没变。日志能看出脚本会走到重建分支，实际重建的结果还得另外验证。

那次检查里有 581 份 ghost 文档，另有 483 份缺少向量。前一个数字超过了重建阈值，不过还要看看它们来自哪些目录。

## 还有两种误判

一是漏报。内容改了，mtime 却没变，脚本就不会触发更新。`qmd update` 自带的去重逻辑得等它真的跑起来才有用。

二是误报。那 581 份文档大多来自 `memory-dir-*` 和 `memory-root-*`。这些 Agent 沙箱目录本来就不在主索引的 collection 列表里，维护脚本却把它们也算进了重建阈值。
