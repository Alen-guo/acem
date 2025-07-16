# 数据清理功能使用指南

## 概述

ACRM 系统实现了软删除机制，删除的数据不会立即从数据库中物理删除，而是将状态标记为 `failed`。为了管理存储空间和保持数据库性能，系统提供了自动和手动的数据清理功能。

## 软删除机制

### 工作原理
- 删除操作将数据状态从 `completed` 改为 `failed`
- 前端只显示 `status: 'completed'` 的数据
- 软删除的数据仍然存在于数据库中，可以恢复

### 优势
- **数据安全**：避免误删除导致的数据丢失
- **可恢复性**：可以轻松恢复误删除的数据
- **审计追踪**：保留删除历史，便于审计
- **业务连续性**：不影响关联数据的完整性

## 清理策略

### 自动清理（推荐）
- **频率**：每季度执行一次
- **时间**：每季度1号凌晨2点（1月、4月、7月、10月）
- **规则**：删除90天前的软删除数据
- **时区**：亚洲/上海

### 手动清理
- 可以随时手动执行清理
- 支持自定义清理天数
- 支持清理指定月份的数据

## 使用方法

### 1. 查看软删除数据统计

```bash
# 查看软删除数据统计
cd server
node scripts/data-cleanup.js stats
```

### 2. 手动清理数据

```bash
# 清理30天前的软删除数据
node scripts/data-cleanup.js cleanup-days 30

# 清理指定月份的软删除数据
node scripts/data-cleanup.js cleanup-month 2025 7

# 清理所有软删除数据（谨慎使用）
node scripts/data-cleanup.js cleanup-all
```

### 3. 启动定时清理服务

```bash
# 启动定时清理服务
cd server
node scripts/cleanup-service.js start
```

### 4. 使用 PM2 管理服务

```bash
# 安装 PM2（如果未安装）
npm install -g pm2

# 启动所有服务
pm2 start ecosystem.config.js

# 只启动主应用服务
pm2 start ecosystem.config.js --only acrm-server

# 只启动清理服务
pm2 start ecosystem.config.js --only acrm-cleanup

# 查看服务状态
pm2 status

# 查看日志
pm2 logs acrm-cleanup

# 重启服务
pm2 restart acrm-cleanup

# 停止服务
pm2 stop acrm-cleanup
```

## 测试功能

### 测试清理功能

```bash
# 测试清理（清理7天前的数据）
cd server
node scripts/data-cleanup.js test

# 测试清理服务
node scripts/cleanup-service.js test
```

### 查看服务状态

```bash
# 查看清理服务状态
node scripts/cleanup-service.js status
```

## 日志管理

### 日志位置
- 服务日志：`server/logs/cleanup-service.log`
- PM2 日志：`server/logs/cleanup-*.log`

### 日志内容
- 清理执行记录
- 删除数据统计
- 错误信息
- 服务状态变化

## 生产环境部署

### 1. 使用 PM2 部署

```bash
# 安装依赖
npm install

# 启动生产环境服务
pm2 start ecosystem.config.js --env production

# 保存 PM2 配置
pm2 save

# 设置开机自启
pm2 startup
```

### 2. 系统服务配置

创建系统服务文件 `/etc/systemd/system/acrm-cleanup.service`：

```ini
[Unit]
Description=ACRM Data Cleanup Service
After=network.target

[Service]
Type=simple
User=node
WorkingDirectory=/path/to/acrm/server
ExecStart=/usr/bin/node scripts/cleanup-service.js start
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

启用服务：
```bash
sudo systemctl enable acrm-cleanup
sudo systemctl start acrm-cleanup
sudo systemctl status acrm-cleanup
```

## 监控和维护

### 监控指标
- 软删除数据数量
- 清理执行频率
- 清理数据量
- 服务运行状态

### 维护建议
1. **定期检查**：每月检查软删除数据统计
2. **日志监控**：定期查看清理日志
3. **存储监控**：监控数据库存储空间使用情况
4. **性能优化**：根据数据量调整清理策略

### 故障排除

#### 清理服务无法启动
```bash
# 检查依赖
npm list node-cron

# 检查数据库连接
node -e "require('./config/database').testConnection()"

# 查看错误日志
tail -f logs/cleanup-service.log
```

#### 清理执行失败
```bash
# 检查数据库权限
mysql -u acrmuser -p acrm -e "SHOW GRANTS;"

# 检查表结构
mysql -u acrmuser -p acrm -e "DESCRIBE table_data;"

# 手动测试清理
node scripts/data-cleanup.js test
```

## 安全注意事项

1. **备份数据**：清理前确保有完整的数据备份
2. **权限控制**：确保只有授权用户可以执行清理操作
3. **审计日志**：保留清理操作的审计记录
4. **测试环境**：在生产环境执行前先在测试环境验证

## 配置选项

### 环境变量
```bash
# 数据库配置
DB_HOST=localhost
DB_PORT=3306
DB_NAME=acrm
DB_USER=acrmuser
DB_PASSWORD=your_password

# 清理配置
CLEANUP_DAYS=90
CLEANUP_SCHEDULE="0 2 1 1,4,7,10 *"
CLEANUP_TIMEZONE="Asia/Shanghai"
```

### 自定义清理策略
可以修改 `scheduled-cleanup.js` 中的 cron 表达式来调整清理频率：

```javascript
// 每月清理
cron.schedule('0 2 1 * *', async () => {
  await this.performMonthlyCleanup();
});

// 每周清理
cron.schedule('0 2 * * 1', async () => {
  await this.performWeeklyCleanup();
});
```

## 联系支持

如果在使用过程中遇到问题，请：
1. 查看日志文件获取详细错误信息
2. 检查数据库连接和权限
3. 联系技术支持团队 