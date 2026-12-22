---
title: "学 Docker 的头两周"
pubDatetime: "2020-02-14T00:55:38+08:00"
description: "换台服务器就要重装一遍依赖。我拿几个常用服务试了试镜像、容器和 Docker Compose。"
slug: "docker-ru-men-xiao-jie"
legacyPath: "/2020/02/14/docker-ru-men-xiao-jie/"
tags: ["Docker", "容器", "入门"]
categories: ["运维", "Docker"]
topic: "devops"
recordedOn: "2026-03-18"
retrospective: true
---

2020 年初在家办公，我用了两周时间试 Docker。最想弄明白的是，换一台机器，能不能少装几遍相同的依赖。

## 换一台服务器

最早部署一个 Python 应用，我要先装好 Python、MySQL 和 Nginx，再装依赖、拷代码、配环境变量。换一台机器，最难记住的是上次到底装了哪些版本。

用镜像以后，Python 和项目依赖跟着应用走。换机器时，我还得核对端口、环境变量和挂载目录。尤其是 MySQL，能启动一个新容器，跟能读到原来那批数据是两回事。

## 安装

整理旧笔记时，我把 Mac 上的安装命令换成了新版 Homebrew 的写法。

```bash
brew install --cask docker
```

Linux（Ubuntu）：

```bash
apt update
apt install docker.io
systemctl start docker
systemctl enable docker
```

## 常用命令

### 镜像相关

```bash
# 搜索镜像
docker search nginx

# 拉取镜像
docker pull nginx:latest

# 查看本地镜像
docker images

# 删除镜像
docker rmi nginx:latest
```

### 容器相关

```bash
# 运行容器
docker run -d -p 80:80 nginx

# 查看运行中的容器
docker ps

# 查看所有容器
docker ps -a

# 进入容器
docker exec -it container_id /bin/bash

# 停止容器
docker stop container_id

# 删除容器
docker rm container_id

# 查看日志
docker logs -f container_id
```

### 实战：跑一个 Nginx

```bash
# 简单运行
docker run -d -p 80:80 nginx

# 指定名称，挂载配置
docker run -d -p 80:80 \
  --name my-nginx \
  -v /path/to/nginx.conf:/etc/nginx/nginx.conf:ro \
  nginx
```

## Docker Compose

Compose 是 Docker 的编排工具，用一个配置文件管理多个容器。

### 安装

```bash
# Mac 已自带
# Linux
apt install docker-compose
```

### 示例：WordPress

```yaml
version: '3'

services:
  db:
    image: mysql:5.7
    environment:
      MYSQL_ROOT_PASSWORD: example
      MYSQL_DATABASE: wordpress
    volumes:
      - db_data:/var/lib/mysql

  wordpress:
    image: wordpress:latest
    ports:
      - "8080:80"
    environment:
      WORDPRESS_DB_HOST: db
      WORDPRESS_DB_USER: root
      WORDPRESS_DB_PASSWORD: example
      WORDPRESS_DB_NAME: wordpress
    depends_on:
      - db
    volumes:
      - ./wp_data:/var/www/html

volumes:
  db_data:
```

启动：

```bash
docker-compose up -d
```

## 容器启动后遇到的问题

### 端口冲突
跑 Nginx 提示端口被占用。

解决：`docker ps` 查看已占用的端口，或者改映射端口。

### 磁盘空间
Docker 镜像越来越多，磁盘满了。

解决：
```bash
# 清理未使用的镜像
docker image prune -a

# 清理构建缓存
docker builder prune
```

### 权限问题
挂载本地目录到容器，提示权限拒绝。

解决：
```bash
# 方式1：修改目录权限
chmod 777 /path/to/dir

# 方式2：启动时指定用户
docker run -v /path/to/dir:/app -u 1000:1000 image
```

## Dockerfile

自定义镜像需要写 Dockerfile。

示例：一个 Python Web 应用

```dockerfile
FROM python:3.9-slim

WORKDIR /app

# 复制依赖文件
COPY requirements.txt .

# 安装依赖
RUN pip install --no-cache-dir -r requirements.txt

# 复制代码
COPY . .

# 暴露端口
EXPOSE 8080

# 启动命令
CMD ["python", "app.py"]
```

构建：

```bash
docker build -t my-app .
```

## 后来我怎么用

再碰到一个想试的服务，我通常先用 Docker 跑一遍，确认用得上，再考虑要不要直接装到主机上。
