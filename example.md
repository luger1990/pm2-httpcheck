# PM2-HTTP-Check 使用示例

## 快速开始

### 1. 安装模块

```bash
pm2 install pm2-httpcheck
```

### 2. 启动你的应用

```bash
# 启动一个简单的Express应用
pm2 start app.js --name "webapp"

# 或者启动一个API服务
pm2 start server.js --name "api-server"
```

### 3. 配置健康检查

```bash
# 为webapp配置健康检查
pm2 set pm2-httpcheck:url-webapp http://localhost:3000/health

# 为api-server配置健康检查  
pm2 set pm2-httpcheck:url-api-server http://localhost:8080/status
```

### 4. 查看监控日志

```bash
pm2 logs pm2-httpcheck
```

## 完整配置示例

### Express应用示例

```bash
# 1. 启动Express应用
pm2 start app.js --name "express-app"

# 2. 配置监控
pm2 set pm2-httpcheck:url-express-app http://localhost:3000/health
pm2 set pm2-httpcheck:checking_interval 15
pm2 set pm2-httpcheck:fails_to_restart 3
pm2 set pm2-httpcheck:checking_timeout 5000
pm2 set pm2-httpcheck:debug info

# 3. 如果需要认证
pm2 set pm2-httpcheck:urlauth-express-app monitor:secret123
```

### API服务示例

```bash
# 1. 启动API服务
pm2 start api.js --name "api-service" --instances 2

# 2. 配置监控
pm2 set pm2-httpcheck:url-api-service http://localhost:8080/api/health
pm2 set pm2-httpcheck:checking_interval 10
pm2 set pm2-httpcheck:fails_to_restart 5
pm2 set pm2-httpcheck:checking_timeout 8000
```

### 多个服务监控

```bash
# 启动多个服务
pm2 start frontend.js --name "frontend"
pm2 start backend.js --name "backend"  
pm2 start worker.js --name "worker"

# 配置各自的监控
pm2 set pm2-httpcheck:url-frontend http://localhost:3000/
pm2 set pm2-httpcheck:url-backend http://localhost:8080/health
pm2 set pm2-httpcheck:url-worker http://localhost:9000/status

# 设置不同的检查间隔
pm2 set pm2-httpcheck:checking_interval 20  # 全局设置

# 启用详细日志
pm2 set pm2-httpcheck:debug trace
```

## 健康检查端点实现示例

### Express.js 健康检查端点

```javascript
// app.js
const express = require('express');
const app = express();

// 简单的健康检查端点
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// 更详细的状态检查
app.get('/status', (req, res) => {
    const memUsage = process.memoryUsage();
    
    res.status(200).json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: {
            rss: memUsage.rss,
            heapUsed: memUsage.heapUsed,
            heapTotal: memUsage.heapTotal
        },
        pid: process.pid
    });
});

app.listen(3000, () => {
    console.log('应用已启动在端口 3000');
});
```

### Koa.js 健康检查端点

```javascript
// server.js
const Koa = require('koa');
const Router = require('koa-router');

const app = new Koa();
const router = new Router();

// 健康检查路由
router.get('/health', (ctx) => {
    ctx.status = 200;
    ctx.body = {
        status: 'ok',
        service: 'my-koa-app',
        timestamp: new Date().toISOString()
    };
});

app.use(router.routes());
app.listen(8080);
```

## 故障排除

### 1. 检查配置

```bash
# 查看所有PM2配置
pm2 conf

# 查看特定配置
pm2 get pm2-httpcheck:url-myapp
```

### 2. 调试模式

```bash
# 启用详细日志
pm2 set pm2-httpcheck:debug trace

# 重启模块以应用新配置
pm2 restart pm2-httpcheck

# 实时查看日志
pm2 logs pm2-httpcheck --lines 50
```

### 3. 测试健康检查端点

```bash
# 手动测试端点是否可访问
curl http://localhost:3000/health

# 测试带认证的端点
curl -u username:password http://localhost:3000/health
```

### 4. 常见问题

#### 监控没有启动
```bash
# 确保进程在线
pm2 list

# 确保URL配置正确
pm2 set pm2-httpcheck:url-myapp http://localhost:3000/health

# 重启模块
pm2 restart pm2-httpcheck
```

#### 频繁重启
```bash
# 增加失败阈值
pm2 set pm2-httpcheck:fails_to_restart 5

# 增加检查间隔
pm2 set pm2-httpcheck:checking_interval 30

# 增加请求超时
pm2 set pm2-httpcheck:checking_timeout 10000
```

## 性能建议

1. **检查间隔**: 建议设置为10-30秒，避免过于频繁
2. **超时时间**: 建议设置为5-10秒，给应用足够响应时间
3. **失败阈值**: 建议设置为3-5次，避免误重启
4. **健康端点**: 应该轻量级，避免复杂的数据库查询

## 监控最佳实践

1. **简单快速**: 健康检查端点应该尽可能简单和快速
2. **依赖检查**: 可以检查关键依赖服务的状态
3. **资源监控**: 可以包含内存、CPU等资源使用情况
4. **版本信息**: 可以返回应用版本和构建信息

```javascript
// 综合健康检查示例
app.get('/health', async (req, res) => {
    try {
        // 检查数据库连接
        await db.ping();
        
        // 检查Redis连接
        await redis.ping();
        
        const health = {
            status: 'healthy',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            version: process.env.APP_VERSION || '1.0.0',
            dependencies: {
                database: 'ok',
                redis: 'ok'
            }
        };
        
        res.status(200).json(health);
    } catch (error) {
        res.status(503).json({
            status: 'unhealthy',
            error: error.message,
            timestamp: new Date().toISOString()
        });
    }
});
```
