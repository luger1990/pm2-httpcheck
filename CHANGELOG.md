# 更新日志

## [2.0.0] - 2025-01-09

### 重大变更
- 🎉 项目重命名为 `pm2-httpcheck`
- 🔄 完全重构代码架构，提升稳定性和可维护性
- 📝 新增完整的中文文档

### 新增功能
- ✨ 增强的进程重启后监控恢复机制
- 🛡️ 更完善的错误处理和异常捕获
- 📊 详细的健康检查状态日志
- 🔐 改进的HTTP基础认证支持
- 🎯 智能的进程状态检测
- 🔄 自动重连和故障恢复机制

### 改进
- 🚀 优化监控性能，减少资源占用
- 📈 改进日志输出格式，更易阅读
- 🔧 增强配置验证和错误提示
- 🎨 统一代码风格和注释规范
- 🌐 支持更多HTTP状态码检查

### 修复
- 🐛 修复进程重启后监控停止的问题
- 🔄 修复高频重启时的状态同步问题
- 💾 修复内存泄漏问题
- ⚡ 修复请求超时处理异常
- 🔌 修复PM2连接断开重连问题

### 技术细节
- 📦 更新依赖包版本
- 🏗️ 重构类结构，提升代码复用性
- 🧪 增加更多边界条件处理
- 📋 完善TypeScript类型定义
- 🔍 增强调试和故障排除能力

---

## [1.0.2] - 2023-03-06

### 新增
- 🔐 添加HTTP基础认证支持

### 改进
- 📝 更新文档和使用说明

---

## [1.0.1] - 2018-01-17

### 新增
- ⏱️ 添加可配置的HTTP请求超时时间

### 改进
- 🔧 优化配置选项

---

## [1.0.0] - 初始版本

### 功能
- 🎯 HTTP健康检查监控
- 🔄 自动进程重启
- 📊 基础日志记录
- ⚙️ 可配置检查间隔
- 🎚️ 可配置失败阈值

---

## 迁移指南

### 从 pm2-watchdog 迁移到 pm2-httpcheck

如果你之前使用的是 `pm2-watchdog`，可以按以下步骤迁移：

1. **卸载旧模块**
   ```bash
   pm2 uninstall pm2-watchdog
   ```

2. **安装新模块**
   ```bash
   pm2 install pm2-httpcheck
   ```

3. **更新配置键名**
   ```bash
   # 旧配置 (需要删除)
   pm2 unset pm2-watchdog:url-myapp
   pm2 unset pm2-watchdog:urlauth-myapp
   pm2 unset pm2-watchdog:checking_interval
   pm2 unset pm2-watchdog:fails_to_restart
   pm2 unset pm2-watchdog:debug
   pm2 unset pm2-watchdog:checking_timeout
   
   # 新配置
   pm2 set pm2-httpcheck:url-myapp http://localhost:3000/health
   pm2 set pm2-httpcheck:urlauth-myapp username:password
   pm2 set pm2-httpcheck:checking_interval 10
   pm2 set pm2-httpcheck:fails_to_restart 3
   pm2 set pm2-httpcheck:debug info
   pm2 set pm2-httpcheck:checking_timeout 5000
   ```

4. **验证新配置**
   ```bash
   pm2 logs pm2-httpcheck
   ```

### 配置兼容性

所有原有的配置选项在新版本中都保持兼容，只需要更改配置键的前缀：

| 旧配置 | 新配置 |
|--------|--------|
| `pm2-watchdog:url-*` | `pm2-httpcheck:url-*` |
| `pm2-watchdog:urlauth-*` | `pm2-httpcheck:urlauth-*` |
| `pm2-watchdog:checking_interval` | `pm2-httpcheck:checking_interval` |
| `pm2-watchdog:fails_to_restart` | `pm2-httpcheck:fails_to_restart` |
| `pm2-watchdog:debug` | `pm2-httpcheck:debug` |
| `pm2-watchdog:checking_timeout` | `pm2-httpcheck:checking_timeout` |

### 新特性说明

#### 1. 增强的错误处理
新版本提供更详细的错误信息和故障排除建议：
```
进程 myapp - 健康检查失败 1/3 (连接被拒绝)
进程 myapp - 健康检查失败 2/3 (请求超时)
进程 myapp - 健康检查连续失败3次，执行重启
```

#### 2. 智能重启恢复
自动检测进程重启完成并恢复监控：
```
进程 myapp - 收到重启事件，3秒后检查状态
进程 myapp - 现在在线，启动监控
进程 myapp - 开始监控 http://localhost:3000/health
```

#### 3. 配置验证
启动时自动验证配置的有效性：
```
进程 myapp - 配置: 间隔10s, 失败阈值3次, 超时5000ms
```
