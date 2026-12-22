---
title: "浏览器能下载，Java 为什么只拿到一个 302？"
slug: "http-client-redirect"
pubDatetime: "2026-12-22T20:37:48+08:00"
description: "本机起一个只有两条路径的 HTTP 服务。请求同一个地址，分别看客户端停在哪里、最后拿到了什么。"
topic: "backend"
tags: ["Java", "HTTP", "测试"]
archivePeriod: "2018-09"
---

假设同事发来一个报表地址。浏览器点开能看到数据，程序下载完却得到一个空文件。要复现这种差别，只用两个路径就够了。一个负责告诉客户端去哪儿取，另一个才发报表。

[2018 年 9 月发布的 JDK 11](https://www.oracle.com/corporate/pressrelease/java-11-092518.html) 有现成的 HTTP 客户端。下面只改一个选项，同一个地址请求两次。

## 把两个请求打印在一起

把代码存为 `Report.java`，用 JDK 11 或更高版本运行 `java Report.java`。端口由系统分配，只在本机监听。

```java
import com.sun.net.httpserver.HttpServer;
import java.net.*;
import java.net.http.*;
import java.nio.charset.StandardCharsets;

class Report {
    public static void main(String[] args) throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/download", e -> {
            e.getResponseHeaders().set("Location", "/report.csv");
            e.sendResponseHeaders(302, -1);
            e.close();
        });
        server.createContext("/report.csv", e -> {
            byte[] data = "id,total".getBytes(StandardCharsets.UTF_8);
            e.sendResponseHeaders(200, data.length);
            try (var out = e.getResponseBody()) { out.write(data); }
        });
        server.start();
        try {
            var base = "http://127.0.0.1:" + server.getAddress().getPort();
            var req = HttpRequest.newBuilder(URI.create(base + "/download")).build();
            for (var mode : new HttpClient.Redirect[] {
                    HttpClient.Redirect.NEVER, HttpClient.Redirect.NORMAL }) {
                var client = HttpClient.newBuilder().followRedirects(mode).build();
                var res = client.send(req, HttpResponse.BodyHandlers.ofString());
                System.out.printf("%s %d %s [%s]%n",
                    mode, res.statusCode(), res.uri().getPath(), res.body());
            }
        } finally {
            server.stop(0);
        }
    }
}
```

我特地给响应体加了一对方括号。第一行的括号里连一个空格都没有。

```text
NEVER 302 /download []
NORMAL 200 /report.csv [id,total]
```

第一种[重定向策略](https://docs.oracle.com/en/java/javase/11/docs/api/java.net.http/java/net/http/HttpClient.Redirect.html)停在原地址。服务器把下一站放在 `Location` 响应头里，正文一个字节都没发。第二种会继续请求这里的相对地址，所以最后打印出来的路径也换了。

## 如果第二行是登录页呢？

把第二个处理函数里的 `id,total` 换成 `<html>Login</html>`，再跑一次，状态码还是 200。只检查状态码和文件大小，就会把登录页当成报表存下来。

所以查这类下载问题，我会先看每一跳的状态码和目标路径。目标是否仍在允许访问的范围内？最后的响应类型和表头能不能对上？直到读到约定的列名，我才把文件送给后面的导入程序。
