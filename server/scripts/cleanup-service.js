/**
 * 数据清理服务
 * 用于在生产环境中运行定时清理任务
 */
const ScheduledCleanup = require('./scheduled-cleanup');
const path = require('path');
const fs = require('fs');

class CleanupService {
  constructor() {
    this.scheduledCleanup = new ScheduledCleanup();
    this.logDir = path.join(__dirname, '../logs');
    this.ensureLogDirectory();
  }

  /**
   * 确保日志目录存在
   */
  ensureLogDirectory() {
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  /**
   * 启动清理服务
   */
  async startService() {
    try {
      console.log('🚀 启动数据清理服务...');
      console.log(`📁 日志目录: ${this.logDir}`);
      
      // 启动定时清理任务
      this.scheduledCleanup.startScheduledCleanup();
      
      // 记录服务启动日志
      this.logServiceEvent('service_started', '数据清理服务已启动');
      
      // 设置进程退出处理
      this.setupProcessHandlers();
      
      console.log('✅ 数据清理服务启动成功');
      console.log('📅 下次执行时间: 下个季度1号凌晨2点');
      
    } catch (error) {
      console.error('❌ 启动清理服务失败:', error);
      this.logServiceEvent('service_error', `启动失败: ${error.message}`);
      process.exit(1);
    }
  }

  /**
   * 设置进程处理程序
   */
  setupProcessHandlers() {
    // 优雅关闭
    process.on('SIGTERM', () => {
      console.log('\n🛑 收到 SIGTERM 信号，正在优雅关闭...');
      this.gracefulShutdown();
    });

    process.on('SIGINT', () => {
      console.log('\n🛑 收到 SIGINT 信号，正在优雅关闭...');
      this.gracefulShutdown();
    });

    // 未捕获异常处理
    process.on('uncaughtException', (error) => {
      console.error('❌ 未捕获异常:', error);
      this.logServiceEvent('uncaught_exception', error.message);
      this.gracefulShutdown();
    });

    process.on('unhandledRejection', (reason, promise) => {
      console.error('❌ 未处理的 Promise 拒绝:', reason);
      this.logServiceEvent('unhandled_rejection', reason);
    });
  }

  /**
   * 优雅关闭服务
   */
  async gracefulShutdown() {
    try {
      console.log('🔄 正在停止定时清理任务...');
      this.scheduledCleanup.stopScheduledCleanup();
      
      this.logServiceEvent('service_stopped', '数据清理服务已停止');
      
      console.log('✅ 服务已优雅关闭');
      process.exit(0);
      
    } catch (error) {
      console.error('❌ 优雅关闭失败:', error);
      process.exit(1);
    }
  }

  /**
   * 记录服务事件
   */
  logServiceEvent(event, message) {
    try {
      const logEntry = {
        timestamp: new Date().toISOString(),
        event: event,
        message: message,
        pid: process.pid
      };
      
      const logFile = path.join(this.logDir, 'cleanup-service.log');
      const logLine = JSON.stringify(logEntry) + '\n';
      
      fs.appendFileSync(logFile, logLine);
      
    } catch (error) {
      console.error('❌ 记录服务日志失败:', error);
    }
  }

  /**
   * 获取服务状态
   */
  getServiceStatus() {
    return {
      isRunning: this.scheduledCleanup.isRunning,
      pid: process.pid,
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      timestamp: new Date().toISOString()
    };
  }
}

// 命令行接口
async function main() {
  const service = new CleanupService();
  
  const args = process.argv.slice(2);
  const command = args[0];
  
  try {
    switch (command) {
      case 'start':
        await service.startService();
        break;
        
      case 'status':
        const status = service.getServiceStatus();
        console.log('📊 服务状态:');
        console.log(JSON.stringify(status, null, 2));
        process.exit(0);
        break;
        
      case 'test':
        console.log('🧪 执行测试清理...');
        await service.scheduledCleanup.manualCleanup(7);
        process.exit(0);
        break;
        
      default:
        console.log(`
🛠️  数据清理服务

用法:
  node cleanup-service.js <command>

命令:
  start   - 启动清理服务（定时任务）
  status  - 查看服务状态
  test    - 执行测试清理

示例:
  node cleanup-service.js start
  node cleanup-service.js status
  node cleanup-service.js test

服务特性:
  - 自动定时清理（每季度90天前数据）
  - 优雅关闭处理
  - 错误日志记录
  - 进程监控
        `);
    }
  } catch (error) {
    console.error('❌ 服务操作失败:', error.message);
    process.exit(1);
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  main();
}

module.exports = CleanupService; 