# PDF生成服务

独立的PDF生成服务，使用Puppeteer将网页转换为PDF文档。支持完整的页面加载等待、调试模式和Docker容器化部署。

## 📋 项目信息

- **项目名称**: pdf-generator-service
- **版本**: 1.0.0
- **描述**: 独立的PDF生成服务，使用Puppeteer将网页转换为PDF
- **Node.js版本要求**: >= 14.0.0

## ✨ 功能特性

- 🚀 **高性能PDF转换**: 将任意网页URL转换为高质量PDF文档
- 🎨 **自定义背景颜色**: 支持URL编码格式的背景颜色设置
- ⚡ **双加载模式**: 
  - 即时模式: 页面加载完成后立即生成PDF
  - 完全加载模式: 等待所有资源（图片、脚本等）加载完成后再生成
- 🖼️ **调试模式**: 自动生成页面截图，便于调试和验证
- 🔧 **智能页面等待**: 
  - DOM完全加载检测
  - 图片资源加载完成检测
  - 网络空闲状态检测
  - 自定义渲染完成信号检测（支持`window.pdfReady`、`data-pdf-ready`属性、`pdf-ready`类名）
- 💪 **优雅服务管理**: 
  - 浏览器实例复用和自动重连
  - 优雅的服务关闭处理（SIGTERM/SIGINT信号处理）
  - 完善的错误处理和重试机制
- 🐳 **容器化支持**: 提供Docker镜像，支持容器化部署

## 🛠️ 安装部署

### 本地安装

```bash
# 克隆项目
git clone <repository-url>
cd distinct-pdf-generator-service

# 安装依赖
npm install

# 或使用yarn
yarn install
```

## 🚀 启动服务

### 生产模式
```bash
npm start
```

### 开发模式（自动重启）
```bash
npm run dev
```

服务启动后将在控制台显示：
```
PDF生成服务已启动，端口: 3000
测试地址: http://localhost:3000/pdf/test
转换PDF: http://localhost:3000/pdf/html_to_pdf?url=https://www.baidu.com
```

## 📚 API接口文档

### 1. 核心PDF生成接口

**GET** `/pdf/html_to_pdf`

将指定URL的网页转换为PDF文档。

**请求参数：**
- `url` (必需, string): 要转换为PDF的网页URL
- `immediateMode` (可选, boolean): 加载模式，默认为 `true`
  - `true`: 即时模式，页面初始加载完成后立即生成PDF
  - `false`: 完全加载模式，等待所有资源加载完成后再生成PDF
- `backgroundColor` (可选, string): 自定义背景颜色，需要URL编码

**响应：**
- Content-Type: `application/pdf`
- Content-Disposition: `inline; filename="output.pdf"`
- 返回PDF二进制流

**使用示例：**
```bash
# 基本用法
curl "http://localhost:3000/pdf/html_to_pdf?url=https://www.baidu.com" --output example.pdf

# 完全加载模式
curl "http://localhost:3000/pdf/html_to_pdf?url=https://www.example.com&immediateMode=false" --output example.pdf

# 自定义红色背景
curl "http://localhost:3000/pdf/html_to_pdf?url=https://www.example.com&backgroundColor=%23ff0000" --output example.pdf
```

### 2. 测试接口

**GET** `/pdf/test`

快速测试PDF生成功能。

**请求参数：**
- `url` (可选, string): 测试URL，默认为百度首页

**使用示例：**
```bash
# 默认测试（百度首页）
curl "http://localhost:3000/pdf/test" --output test.pdf

# 指定测试URL
curl "http://localhost:3000/pdf/test?url=https://www.google.com" --output test.pdf
```

## ⚙️ 配置说明

### 环境变量

- `PORT`: 服务端口号，默认为 3000

### PDF生成配置

系统默认使用以下PDF生成选项：
```javascript
{
  format: 'A4',           // 页面格式
  printBackground: true,  // 打印背景颜色和图片
  margin: {              // 页边距设置
    top: '0in',
    right: '0in', 
    bottom: '0in',
    left: '0in'
  }
}
```

### 页面访问配置

- **视窗大小**: 1200x800，设备像素比为2
- **用户代理**: Chrome 91 Windows用户代理
- **页面超时**: 30秒
- **网络等待**: networkidle0（网络空闲状态）

### Chromium启动参数

为确保在各种环境（特别是Docker容器）中稳定运行，使用以下启动参数：
- `--no-sandbox`: 禁用沙盒模式
- `--disable-setuid-sandbox`: 禁用setuid沙盒
- `--disable-dev-shm-usage`: 禁用/dev/shm使用
- `--disable-gpu`: 禁用GPU硬件加速
- `--disable-background-timer-throttling`: 禁用后台计时器节流
- `--disable-backgrounding-occluded-windows`: 禁用隐藏窗口后台处理
- `--disable-renderer-backgrounding`: 禁用渲染器后台处理

## 🎯 使用示例

### JavaScript/Node.js调用

```javascript
const fetch = require('node-fetch'); // 或使用其他HTTP客户端
const fs = require('fs');

// 生成PDF
async function generatePdf(url) {
  try {
    const response = await fetch(
      `http://localhost:3000/pdf/html_to_pdf?url=${encodeURIComponent(url)}&immediateMode=false`
    );
    
    if (!response.ok) {
      throw new Error(`HTTP错误: ${response.status}`);
    }
    
    const pdfBuffer = await response.buffer();
    
    // 保存到文件
    fs.writeFileSync('output.pdf', pdfBuffer);
    console.log('PDF生成成功！');
  } catch (error) {
    console.error('PDF生成失败:', error);
  }
}

// 使用示例
generatePdf('https://www.example.com');
```

## 🔧 高级功能

### 自定义渲染完成信号

页面可以通过以下方式告知服务已准备好生成PDF：

```javascript
// 方式1: 设置全局变量
window.pdfReady = true;

// 方式2: 添加数据属性
document.body.setAttribute('data-pdf-ready', 'true');

// 方式3: 添加CSS类
document.body.classList.add('pdf-ready');
```

### 调试模式

服务默认启用调试模式，会在`tmp/`目录下生成带时间戳的页面截图：
```
tmp/debug-screenshot-2023-10-01T12-00-00-000Z.png
```

这些截图可以帮助您：
- 验证页面是否正确加载
- 调试CSS样式问题
- 检查页面渲染状态

## ⚠️ 注意事项

### 性能考虑
1. **内存使用**: Puppeteer会消耗较多内存（约50-100MB per实例），建议：
   - 生产环境分配充足内存（推荐2GB+）
   - 监控内存使用情况
   - 考虑添加请求频率限制

2. **并发处理**: 当前版本使用单个浏览器实例，高并发场景下建议：
   - 部署多个服务实例
   - 使用负载均衡器分发请求
   - 实施请求队列管理

### 网络和安全
1. **网络访问**: 确保服务器能够访问目标网站
2. **HTTPS支持**: 服务支持HTTPS网站的PDF生成
3. **安全考虑**: 生产环境建议：
   - 添加请求验证和授权机制
   - 实施URL白名单过滤
   - 配置防火墙规则
   - 定期更新Puppeteer版本

## 🔍 故障排除

### 常见问题及解决方案

#### 1. 页面加载超时
**症状**: PDF生成失败，提示"页面加载超时"
**解决方案**:
```bash
# 检查目标URL是否可访问
curl -I https://target-url.com

# 尝试即时模式
curl "http://localhost:3000/pdf/html_to_pdf?url=TARGET_URL&immediateMode=true"
```

#### 2. PDF内容不完整
**症状**: 生成的PDF缺少图片或样式
**解决方案**:
```bash
# 使用完全加载模式
curl "http://localhost:3000/pdf/html_to_pdf?url=TARGET_URL&immediateMode=false"

# 检查调试截图确认页面状态
ls tmp/debug-screenshot-*.png
```

### 日志分析

服务提供详细的日志输出，包括：
- 页面访问状态
- 加载进度信息
- 错误详情和堆栈
- 性能统计（处理时间、PDF大小）

## 🏗️ 技术架构

### 核心技术栈
- **Node.js**: 服务器运行环境
- **Express.js**: Web框架
- **Puppeteer**: 无头浏览器控制
- **Docker**: 容器化部署

### 架构设计
```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   HTTP Client   │───▶│  Express Server  │───▶│ PdfGeneratorService │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                                │                         │
                                ▼                         ▼
                       ┌──────────────────┐    ┌─────────────────┐
                       │  Error Handler   │    │ Puppeteer Browser │
                       └──────────────────┘    └─────────────────┘
```

### 类设计

**PdfGeneratorService类**:
- `initBrowser()`: 初始化浏览器实例
- `waitForPageReady()`: 智能等待页面完全加载
- `generatePdfFromUrl()`: 核心PDF生成方法
- `destroy()`: 优雅关闭浏览器实例

