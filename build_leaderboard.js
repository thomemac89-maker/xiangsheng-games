// 构建脚本：为全国排行榜功能准备静态资源
const fs = require('fs');
const path = require('path');

console.log('开始构建排行榜功能...');

// 检查必要的文件
const indexPath = './shots/index.html';
const outputPath = './deploy-leaderboard';

if (!fs.existsSync(indexPath)) {
  console.error('错误：找不到 index.html 文件');
  process.exit(1);
}

try {
  // 读取原始文件
  const originalContent = fs.readFileSync(indexPath, 'utf8');
  
  // 简单的构建过程：复制文件
  fs.mkdirSync(outputPath, { recursive: true });
  fs.writeFileSync(path.join(outputPath, 'index.html'), originalContent);
  
  console.log('✅ 排行榜功能构建完成！');
  console.log(`📁 输出目录: ${outputPath}`);
  console.log('💡 使用方法：');
  console.log('   1. 将构建好的文件部署到服务器');
  console.log('   2. 确保数据库中的排行榜函数已正确部署');
  console.log('   3. 用户可通过「更多」菜单或底部导航访问排行榜');
  
} catch (error) {
  console.error('构建失败:', error.message);
  process.exit(1);
}