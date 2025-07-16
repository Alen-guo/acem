/**
 * 定时数据清理脚本
 * 每季度自动清理90天前的软删除数据
 */
const cron = require('node-cron');
const DataCleanup = require('./data-cleanup');
const { sequelize } = require('../config/database');

class ScheduledCleanup {
  constructor() {
    this.cleanup = new DataCleanup();
    this.isRunning = false;
  }

  /**
   * 启动定时清理任务
   */
  startScheduledCleanup() {
    console.log('🚀 启动定时数据清理任务...');
    
    // 每季度执行一次（1月、4月、7月、10月的1号凌晨2点）
    // cron表达式: 0 2 1 1,4,7,10 *
    cron.schedule('0 2 1 1,4,7,10 *', async () => {
      await this.performQuarterlyCleanup();
    }, {
      scheduled: true,
      timezone: "Asia/Shanghai"
    });
    
    console.log('✅ 定时清理任务已启动');
    console.log('📅 执行时间: 每季度1号凌晨2点 (1月、4月、7月、10月)');
    console.log('🧹 清理规则: 删除90天前的软删除数据');
  }

  /**
   * 执行季度清理
   */
  async performQuarterlyCleanup() {
    if (this.isRunning) {
      console.log('⚠️  清理任务正在运行中，跳过本次执行');
      return;
    }

    this.isRunning = true;
    
    try {
      console.log('🧹 开始执行季度数据清理...');
      console.log(`📅 执行时间: ${new Date().toLocaleString('zh-CN')}`);
      
      // 清理90天前的软删除数据
      const result = await this.cleanup.cleanupSoftDeletedData(90);
      
      console.log(`✅ 季度清理完成，删除了 ${result.deletedCount} 条数据`);
      
      // 记录清理日志
      await this.logCleanupResult(result);
      
    } catch (error) {
      console.error('❌ 季度清理失败:', error);
      
      // 记录错误日志
      await this.logCleanupError(error);
      
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * 记录清理结果
   */
  async logCleanupResult(result) {
    try {
      const logEntry = {
        type: 'quarterly_cleanup',
        timestamp: new Date(),
        deletedCount: result.deletedCount,
        status: 'success',
        message: `季度清理完成，删除了 ${result.deletedCount} 条软删除数据`
      };
      
      // 这里可以保存到数据库或日志文件
      console.log('📝 清理日志:', JSON.stringify(logEntry, null, 2));
      
    } catch (error) {
      console.error('❌ 记录清理日志失败:', error);
    }
  }

  /**
   * 记录清理错误
   */
  async logCleanupError(error) {
    try {
      const logEntry = {
        type: 'quarterly_cleanup',
        timestamp: new Date(),
        status: 'error',
        error: error.message,
        stack: error.stack
      };
      
      console.error('📝 错误日志:', JSON.stringify(logEntry, null, 2));
      
    } catch (logError) {
      console.error('❌ 记录错误日志失败:', logError);
    }
  }

  /**
   * 手动执行清理（用于测试）
   */
  async manualCleanup(days = 90) {
    console.log(`🧹 手动执行清理，清理 ${days} 天前的软删除数据...`);
    
    try {
      const result = await this.cleanup.cleanupSoftDeletedData(days);
      console.log(`✅ 手动清理完成，删除了 ${result.deletedCount} 条数据`);
      return result;
    } catch (error) {
      console.error('❌ 手动清理失败:', error);
      throw error;
    }
  }

  /**
   * 停止定时任务
   */
  stopScheduledCleanup() {
    console.log('🛑 停止定时清理任务...');
    // cron任务会自动停止
    this.isRunning = false;
    console.log('✅ 定时清理任务已停止');
  }
}

// 命令行接口
async function main() {
  const scheduledCleanup = new ScheduledCleanup();
  
  const args = process.argv.slice(2);
  const command = args[0];
  
  try {
    switch (command) {
      case 'start':
        // 启动定时任务
        scheduledCleanup.startScheduledCleanup();
        
        // 保持进程运行
        console.log('🔄 定时任务已启动，按 Ctrl+C 停止...');
        process.on('SIGINT', () => {
          console.log('\n🛑 收到停止信号，正在关闭...');
          scheduledCleanup.stopScheduledCleanup();
          process.exit(0);
        });
        break;
        
      case 'manual':
        // 手动执行清理
        const days = parseInt(args[1]) || 90;
        await scheduledCleanup.manualCleanup(days);
        process.exit(0);
        break;
        
      case 'test':
        // 测试清理（清理7天前的数据）
        console.log('🧪 执行测试清理（7天前数据）...');
        await scheduledCleanup.manualCleanup(7);
        process.exit(0);
        break;
        
      default:
        console.log(`
🕐 定时数据清理工具

用法:
  node scheduled-cleanup.js <command>

命令:
  start    - 启动定时清理任务（每季度清理90天前数据）
  manual   - 手动执行清理（默认90天前）
  test     - 测试清理（清理7天前数据）

示例:
  node scheduled-cleanup.js start
  node scheduled-cleanup.js manual 30
  node scheduled-cleanup.js test

定时规则:
  - 执行时间: 每季度1号凌晨2点 (1月、4月、7月、10月)
  - 清理规则: 删除90天前的软删除数据
  - 时区: 亚洲/上海
        `);
    }
  } catch (error) {
    console.error('❌ 操作失败:', error.message);
    process.exit(1);
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  main();
}

module.exports = ScheduledCleanup; 