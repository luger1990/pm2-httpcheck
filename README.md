# PM2-HTTP-Check

一个用于PM2进程HTTP健康检查和自动重启的增强模块。

## 功能特性

- 🔍 **HTTP健康检查**: 持续监控PM2进程的HTTP端点
- 🔄 **自动重启**: 当健康检查失败时自动重启进程
- 📊 **智能重试**: 支持配置失败重试次数
- 🔐 **身份验证**: 支持HTTP基础身份验证
- 📝 **详细日志**: 完整的监控和重启日志记录
- ⚡ **零停机**: 进程重启后自动恢复监控

## 安装

```bash
pm2 install pm2-httpcheck
```

## 基本配置

### 启用监控

为指定的PM2进程启用HTTP健康检查：

```bash
# 基本语法
pm2 set pm2-httpcheck:url-PM2_PROCESS_NAME HTTP_URL

# 示例
pm2 set pm2-httpcheck:url-myapp http://localhost:3000/health
pm2 set pm2-httpcheck:url-api http://127.0.0.1:8080/status
```

## 高级配置

### HTTP基础认证

```bash
# 格式: USERNAME:PASSWORD
pm2 set pm2-httpcheck:urlauth-myapp admin:password123
```

### 检查间隔

```bash
# 设置健康检查间隔（秒）
# 默认: 10秒
pm2 set pm2-httpcheck:checking_interval 30
```

### 失败重启阈值

```bash
# 设置连续失败多少次后重启进程
# 默认: 3次
pm2 set pm2-httpcheck:fails_to_restart 5
```

### 请求超时

```bash
# 设置HTTP请求超时时间（毫秒）
# 默认: 5000毫秒
pm2 set pm2-httpcheck:checking_timeout 10000
```

### 日志级别

```bash
# 设置日志详细程度
# 可选值: info, debug, trace
# 默认: info
pm2 set pm2-httpcheck:debug trace
```

## 使用示例

### 完整配置示例

```bash
# 1. 安装模块
pm2 install pm2-httpcheck

# 2. 配置监控的应用
pm2 set pm2-httpcheck:url-webapp http://localhost:3000/health
pm2 set pm2-httpcheck:urlauth-webapp monitor:secret123
pm2 set pm2-httpcheck:checking_interval 15
pm2 set pm2-httpcheck:fails_to_restart 3
pm2 set pm2-httpcheck:checking_timeout 8000
pm2 set pm2-httpcheck:debug info

# 3. 启动你的应用
pm2 start app.js --name webapp

# 4. 查看监控日志
pm2 logs pm2-httpcheck
```

### 监控多个应用

```bash
# 监控多个不同的应用
pm2 set pm2-httpcheck:url-frontend http://localhost:3000/health
pm2 set pm2-httpcheck:url-backend http://localhost:8080/status
pm2 set pm2-httpcheck:url-api http://localhost:9000/ping

# 为不同应用设置不同的认证
pm2 set pm2-httpcheck:urlauth-api apiuser:apipass
```

## 日志查看

```bash
# 查看健康检查日志
pm2 logs pm2-httpcheck

# 查看特定级别的日志文件
tail -f ~/.pm2/logs/pm2-httpcheck-out.log
tail -f ~/.pm2/logs/pm2-httpcheck-error.log
```

## 工作原理

1. **监控启动**: 模块启动时自动检测所有在线的PM2进程
2. **健康检查**: 按配置的间隔对指定URL发送HTTP GET请求
3. **失败计数**: 记录连续失败的次数
4. **自动重启**: 达到失败阈值时重启对应的PM2进程
5. **恢复监控**: 进程重启完成后自动恢复健康检查

## 故障排除

### 常见问题

1. **监控没有启动**
   ```bash
   # 检查配置
   pm2 conf
   
   # 确保URL配置正确
   pm2 set pm2-httpcheck:url-myapp http://localhost:3000/health
   ```

2. **进程重启后监控停止**
   ```bash
   # 启用调试模式查看详细日志
   pm2 set pm2-httpcheck:debug trace
   pm2 logs pm2-httpcheck
   ```

3. **健康检查失败**
   ```bash
   # 检查URL是否可访问
   curl http://localhost:3000/health
   
   # 调整超时时间
   pm2 set pm2-httpcheck:checking_timeout 10000
   ```

### 日志示例

正常运行时的日志：
```
[INFO] Process myapp - starting watching http://localhost:3000/health
[DEBUG] Process myapp - webserver response ok
[INFO] Process myapp - webserver response 1/3 failed
[INFO] Process myapp - restarting because of webserver is failing
[INFO] Process myapp - restarted and online, starting httpcheck
```

## 版本更新日志

### v2.0.0
- 🆕 重构代码结构，提升稳定性
- 🐛 修复进程重启后监控停止的问题
- ✨ 增强错误处理和日志记录
- 📝 完善中文文档

### v1.0.2
- 新增HTTP基础认证支持

### v1.0.1
- 新增可配置的请求超时

## 许可证

MIT License

## 贡献

欢迎提交问题和改进建议！
