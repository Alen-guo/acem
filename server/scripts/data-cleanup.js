/**
 * 数据清理脚本
 * 用于物理删除软删除的数据，释放存储空间
 */
const { sequelize } = require('../config/database');
const TableData = require('../models/TableData');

class DataCleanup {
  constructor() {
    this.sequelize = sequelize;
  }

  /**
   * 清理指定天数前的软删除数据
   * @param {number} days 天数，默认30天
   */
  async cleanupSoftDeletedData(days = 30) {
    try {
      console.log(`🧹 开始清理 ${days} 天前的软删除数据...`);
      
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);
      
      // 查询要删除的数据数量
      const count = await TableData.count({
        where: {
          status: 'failed',
          updatedAt: {
            [sequelize.Op.lt]: cutoffDate
          }
        }
      });
      
      if (count === 0) {
        console.log('✅ 没有需要清理的软删除数据');
        return { deletedCount: 0 };
      }
      
      console.log(`📊 找到 ${count} 条需要清理的数据`);
      
      // 执行物理删除
      const deletedCount = await TableData.destroy({
        where: {
          status: 'failed',
          updatedAt: {
            [sequelize.Op.lt]: cutoffDate
          }
        }
      });
      
      console.log(`✅ 成功清理 ${deletedCount} 条软删除数据`);
      
      return { deletedCount };
      
    } catch (error) {
      console.error('❌ 清理软删除数据失败:', error);
      throw error;
    }
  }

  /**
   * 清理指定月份的软删除数据
   * @param {number} year 年份
   * @param {number} month 月份
   */
  async cleanupMonthlyData(year, month) {
    try {
      console.log(`🧹 开始清理 ${year}年${month}月 的软删除数据...`);
      
      // 查询要删除的数据数量
      const count = await TableData.count({
        where: {
          status: 'failed',
          targetYear: year,
          targetMonth: month
        }
      });
      
      if (count === 0) {
        console.log('✅ 没有需要清理的软删除数据');
        return { deletedCount: 0 };
      }
      
      console.log(`📊 找到 ${count} 条需要清理的数据`);
      
      // 执行物理删除
      const deletedCount = await TableData.destroy({
        where: {
          status: 'failed',
          targetYear: year,
          targetMonth: month
        }
      });
      
      console.log(`✅ 成功清理 ${deletedCount} 条软删除数据`);
      
      return { deletedCount };
      
    } catch (error) {
      console.error('❌ 清理月度数据失败:', error);
      throw error;
    }
  }

  /**
   * 获取软删除数据统计
   */
  async getSoftDeletedStats() {
    try {
      const stats = await TableData.findAll({
        attributes: [
          'targetYear',
          'targetMonth',
          [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
          [sequelize.fn('MAX', sequelize.col('updatedAt')), 'lastUpdated']
        ],
        where: {
          status: 'failed'
        },
        group: ['targetYear', 'targetMonth'],
        order: [['targetYear', 'DESC'], ['targetMonth', 'DESC']],
        raw: true
      });
      
      const totalCount = await TableData.count({
        where: { status: 'failed' }
      });
      
      return {
        totalCount,
        monthlyStats: stats
      };
      
    } catch (error) {
      console.error('❌ 获取软删除统计失败:', error);
      throw error;
    }
  }

  /**
   * 清理所有软删除数据（谨慎使用）
   */
  async cleanupAllSoftDeletedData() {
    try {
      console.log('⚠️  开始清理所有软删除数据...');
      
      const count = await TableData.count({
        where: { status: 'failed' }
      });
      
      if (count === 0) {
        console.log('✅ 没有需要清理的软删除数据');
        return { deletedCount: 0 };
      }
      
      console.log(`📊 找到 ${count} 条需要清理的数据`);
      
      // 执行物理删除
      const deletedCount = await TableData.destroy({
        where: { status: 'failed' }
      });
      
      console.log(`✅ 成功清理 ${deletedCount} 条软删除数据`);
      
      return { deletedCount };
      
    } catch (error) {
      console.error('❌ 清理所有软删除数据失败:', error);
      throw error;
    }
  }
}

// 命令行接口
async function main() {
  const cleanup = new DataCleanup();
  
  const args = process.argv.slice(2);
  const command = args[0];
  
  try {
    switch (command) {
      case 'stats':
        const stats = await cleanup.getSoftDeletedStats();
        console.log('📊 软删除数据统计:');
        console.log(`总数量: ${stats.totalCount}`);
        console.log('月度统计:');
        stats.monthlyStats.forEach(stat => {
          console.log(`  ${stat.targetYear}年${stat.targetMonth}月: ${stat.count} 条`);
        });
        break;
        
      case 'cleanup-days':
        const days = parseInt(args[1]) || 30;
        await cleanup.cleanupSoftDeletedData(days);
        break;
        
      case 'cleanup-month':
        const year = parseInt(args[1]);
        const month = parseInt(args[2]);
        if (!year || !month) {
          console.log('❌ 请提供年份和月份: node data-cleanup.js cleanup-month 2025 7');
          return;
        }
        await cleanup.cleanupMonthlyData(year, month);
        break;
        
      case 'cleanup-all':
        await cleanup.cleanupAllSoftDeletedData();
        break;
        
      default:
        console.log(`
🧹 数据清理工具

用法:
  node data-cleanup.js <command> [参数]

命令:
  stats                    - 查看软删除数据统计
  cleanup-days [天数]      - 清理指定天数前的软删除数据 (默认30天)
  cleanup-month <年> <月>  - 清理指定月份的软删除数据
  cleanup-all             - 清理所有软删除数据 (谨慎使用)

示例:
  node data-cleanup.js stats
  node data-cleanup.js cleanup-days 30
  node data-cleanup.js cleanup-month 2025 7
  node data-cleanup.js cleanup-all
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

module.exports = DataCleanup; 