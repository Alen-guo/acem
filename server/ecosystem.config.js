/**
 * PM2 生态系统配置文件
 * 用于管理 ACRM 系统的各个服务
 */
module.exports = {
  apps: [
    // 主应用服务
    {
      name: 'acrm-server',
      script: 'app.js',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 3001
      },
      env_development: {
        NODE_ENV: 'development',
        PORT: 3001
      },
      error_file: './logs/err.log',
      out_file: './logs/out.log',
      log_file: './logs/combined.log',
      time: true
    },
    
    // 数据清理服务
    {
      name: 'acrm-cleanup',
      script: 'scripts/cleanup-service.js',
      args: 'start',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production'
      },
      error_file: './logs/cleanup-err.log',
      out_file: './logs/cleanup-out.log',
      log_file: './logs/cleanup-combined.log',
      time: true,
      // 只在生产环境启动清理服务
      env_production: {
        NODE_ENV: 'production'
      }
    }
  ],

  // 部署配置
  deploy: {
    production: {
      user: 'node',
      host: 'localhost',
      ref: 'origin/main',
      repo: 'git@github.com:your-username/acrm.git',
      path: '/var/www/acrm',
      'pre-deploy-local': '',
      'post-deploy': 'npm install && pm2 reload ecosystem.config.js --env production',
      'pre-setup': ''
    }
  }
}; 