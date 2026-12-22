---
title: "两个定时任务同时改 QMD 索引"
pubDatetime: "2026-04-08T19:30:00+08:00"
description: "脚本拿到锁才能改索引。修复后还得再查一次，才能知道这次维护算不算成功。"
slug: "2026-04-08-qmd-maintain-refactor"
legacyPath: "/2026/04/08/2026-04-08-qmd-maintain-refactor/"
tags: ["QMD", "Shell", "DevOps", "OpenClaw", "自动化"]
categories: ["运维", "DevOps"]
topic: "devops"
series: "qmd"
recordedOn: "2026-04-08"
retrospective: false
---

> 2026-12-10 补记。下面是 4 月的脚本。12 月复查时，两台 Mac 上都没找到还在跑的维护任务。下文提到的通知方案也没有重新部署。

当时我把 OpenClaw 的本地检索交给 Mac mini 上的 QMD。cron 每天运行 `qmd-maintain.sh` 做维护。麻烦出在上一次还没跑完，下一次又启动了。两份脚本都想改同一个索引。

## 旧脚本为什么反复重建索引

### 1. 幽灵文档阈值过低，频繁触发全量重建

原来设置的是 `GHOST_DOC_THRESHOLD=10`，10 个幽灵文档就触发全量重建。这个值太低了，索引里偶尔出现几个孤立文档是正常现象（外部文件被删了但索引没清理），不是每次都需要重建。结果就是频繁的全量 embed，CPU 占用高，还容易和正在跑的 embed 进程冲突。

### 2. 锁机制不可靠

当时遇到过进程退出后，下一轮维护仍然报 "Resource locked"。我最初把原因归到 `flock` 上，这个判断下得太早了。按 [Linux 的 flock 手册](https://man7.org/linux/man-pages/man2/flock.2.html)，指向同一打开文件的描述符全部关闭时，锁就会释放。排查时得区分还有进程持锁和磁盘上还留着锁文件。

### 3. 无连续失败追踪

cron 每天照常启动，上一次的失败只留在日志里。等我去翻日志，往往已经连着失败了几天。

### 4. 无增量感知

文件没变，脚本也会跑一遍 `qmd update` 和 `qmd embed`。索引里有几百上千份文档时，重复算向量很费 CPU 和 I/O。

### 5. 修复后无验证循环

旧脚本一执行完修复命令就退出。要是只修好了一半，得等下次检查才知道。

## 我改了哪些地方

### 用目录记录谁在维护索引

用 `mkdir` 实现 dotlock 是 POSIX 标准做法，macOS/Linux 通用，且 `mkdir` 本身是原子操作：

```zsh
lock_acquire() {
    local waited=0
    while true; do
        # mkdir 原子创建：目录已存在则失败
        if mkdir "$LOCK_DIR" 2>/dev/null; then
            echo $$ > "$LOCK_DIR/pid"
            return 0
        fi

        # 锁存在：检查持有进程是否还活着
        local holder
        holder="$(cat "$LOCK_DIR/pid" 2>/dev/null)" || holder=""
        if [[ -z "$holder" ]] || ! kill -0 "$holder" 2>/dev/null; then
            # 进程已死，锁是 stale 的，回收
            rm -rf "$LOCK_DIR"
            continue
        fi

        (( waited >= 3600 )) && return 1
        sleep 1
        waited=$((waited + 1))
    done
}
```

这里有个时间差。`mkdir` 创建目录是原子操作，把 PID 写进去却是下一步。第二个进程如果恰好在这时读到空 PID，可能删掉刚建好的目录。上面保留的是当时的实现，这个分支不能保证互斥。

### 修复后验证循环

发现问题 → 修复 → 验证 → 仍有问题则重试，最多 2 次：

```zsh
REPAIR_ATTEMPT=0
while (( REPAIR_ATTEMPT < REPAIR_RETRY_MAX )); do
    REPAIR_ATTEMPT=$((REPAIR_ATTEMPT + 1))
    run_repairs

    ISSUES_FOUND=0; HEALTH_FLAGS=()
    if run_health_checks; then
        info "验证通过，第 $REPAIR_ATTEMPT 次修复有效"
        break
    fi
    warn "仍有问题，3 秒后重试..."
    sleep 3
done

# 两次都失败，告警 L0
if ! run_health_checks; then
    error "修复失败，已达最大重试次数"
    alert_l0 "修复失败"
    exit 1
fi
```

每次修复后都重新跑健康检查。检查仍然失败，脚本才会再试。

### 连续失败追踪与 L0 告警

当时的版本引入了 `CONSECUTIVE_FAILURES` 计数器，写入状态文件，并以连续失败阈值过滤 Telegram 告警。这是历史实现记录；原接收目标不再作为可复制配置。

计数得写进状态文件，否则下次 cron 启动，又会从零开始。

```zsh
read_consecutive_failures() {
    if [[ -f "$STATUS_FILE" ]]; then
        consecutive="$(awk -F= '/^consecutive=/ {print $2}' "$STATUS_FILE")"
        CONSECUTIVE_FAILURES=${consecutive:-0}
    fi
}

write_status() {
    echo "last_run=$(date '+%Y-%m-%d %H:%M:%S')" > "$STATUS_FILE"
    echo "consecutive=$CONSECUTIVE_FAILURES" >> "$STATUS_FILE"
    echo "status=$1" >> "$STATUS_FILE"
    [[ -n "$2" ]] && echo "reason=$2" >> "$STATUS_FILE"
}
```

如果再用 Server酱 Max 发通知，我会让维护脚本自己记住失败次数。第三次连续失败才发第一条，恢复后再发一条。服务端受理了请求，手机端有没有收到还要另外看。发送前按[接口文档](https://doc.max.ft07.com/api/send.md)核对字段，密钥和原始日志都别带进通知正文。

### Ghost Doc 阈值调整

从 10 调整到 200：

```zsh
GHOST_DOC_THRESHOLD=200   # 幽灵文档超过 200 才触发全量重建
```

正常情况下索引里少于 200 个孤立文档是小概率事件，调高阈值避免频繁重建。

### Pre-flight：前置进程检查

在主流程之前先检查有没有卡住的 embed 进程，如果有就等它退出，避免并发写入：

```zsh
check_stuck_embed_processes() {
    local stuck_pids=""
    local line pid pcpu etime
    local lines; lines="$(ps -eo pid,pcpu,etime,command 2>/dev/null \
        | grep '[q]md\.js embed' | grep -v grep || true)"

    while IFS= read -r line; do
        pid="${line%% *}"
        pcpu="$(echo "$line" | awk '{print $2}')"
        etime="$(echo "$line" | awk '{print $3}')"
        # 将 elapsed time 转为秒，判断是否超过阈值
        # ...
        if (( sec >= EMBED_MAX_RUNTIME_SEC )); then
            stuck_pids="${stuck_pids}${pid} "
        fi
    done <<< "$lines"

    # 对卡住的进程发 SIGTERM，等 5 秒退出
    for pid in $(echo "$stuck_pids"); do
        kill -TERM "$pid" 2>/dev/null
        wait_for_exit "$pid" 5 || kill -KILL "$pid"
    done
}
```

### 增量感知：基于 YAML 配置的变更检测

这部分我还没有完全实现——原本计划在 `update` 前先比对 `index.yml` 里记录的文档路径和实际文件的 mtime，做到真正按需 embed。目前保留的是 YAML 解析函数，逻辑还未接入主流程：

```zsh
parse_yaml_collections() {
    awk '
        /^collections:/ { inc=1; next }
        inc && /^[[:space:]]{2}[a-zA-Z0-9_-]+:/ {
            gsub(/:$/, "", $1); name=$1; next
        }
        inc && name && /^[[:space:]]{4}path:/ {
            path=$0; sub(/^[[:space:]]*path:[[:space:]]*/, "", path)
            gsub(/"/, "", path); next
        }
        inc && name && /^[[:space:]]{4}pattern:/ {
            pat=$0; sub(/^[[:space:]]*pattern:[[:space:]]*/, "", pat)
            gsub(/"/, "", pat)
            printf "%s\t%s\t%s\n", name, path, pat; name=""
        }
    ' "$config_file"
}
```

## 当时跑了两个月的结果

脚本通过语法检查后，我把它放进 cron。两个月里没再遇到锁冲突，少量 ghost doc 也不再触发整库重建。连续失败会留下记录。

还差一步。解析文件变更的函数写好了，但主流程在 `qmd update` 之前还没接上这次比较。

至于要不要重建，我后来又查了一遍那 [581 份「幽灵文档」的来源](/blog/2026-04-08-qmd-maintain-rewrite/)。
