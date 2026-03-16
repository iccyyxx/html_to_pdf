const express = require("express");
const puppeteer = require("puppeteer");
const app = express();

class PdfGeneratorService {
  constructor() {
    this.browser = null;
  }

  /**
   * 初始化浏览器实例
   */
  async initBrowser() {
    if (!this.browser || !this.browser.isConnected()) {
      this.browser = await puppeteer.launch({
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
          "--disable-gpu",
          "--disable-background-timer-throttling",
          "--disable-backgrounding-occluded-windows",
          "--disable-renderer-backgrounding",
        ],
        headless: true,
      });
    }
  }

  /**
   * 等待页面完全加载和渲染完成
   * @param page Puppeteer页面实例
   * @param maxRetries 最大重试次数
   * @returns Promise<void>
   */
  async waitForPageReady(page, maxRetries = 3) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        // 等待DOM内容加载完成
        await page.waitForFunction(
          () => {
            return document.readyState === "complete";
          },
          { timeout: 10000 }
        );

        // 等待所有图片加载完成
        await page.waitForFunction(
          () => {
            const images = Array.from(document.querySelectorAll("img"));
            return images.every(
              (img) => img.complete
            );
          },
          { timeout: 15000 }
        );

        // 等待网络完全空闲
        await page.waitForFunction(
          () => {
            return new Promise((resolve) => {
              let idleCount = 0;
              const checkIdle = () => {
                const resources = performance.getEntriesByType("resource");
                if (
                  resources.every(
                    (resource) =>
                      resource.responseEnd > 0 &&
                      Date.now() - resource.responseEnd > 1000
                  )
                ) {
                  idleCount++;
                  if (idleCount >= 3) {
                    resolve(true);
                    return;
                  }
                } else {
                  idleCount = 0;
                }
                setTimeout(checkIdle, 500);
              };
              checkIdle();
            });
          },
          { timeout: 20000 }
        );

        // 等待自定义渲染完成信号
        try {
          await page.waitForFunction(
            () => {
              return (
                window.pdfReady === true ||
                document.querySelector('[data-pdf-ready="true"]') !== null ||
                document.body.classList.contains("pdf-ready")
              );
            },
            { timeout: 10000 }
          );
        } catch (error) {
          console.error("未检测到自定义渲染完成信号，继续执行");
        }
        return;
      } catch (error) {
        console.warn(`第 ${attempt} 次尝试失败:`, error.message);
        if (attempt === maxRetries) {
          throw new Error(
            `页面加载超时，已重试 ${maxRetries} 次: ${error.message}`
          );
        }

      }
    }
  }

  /**
   * 将URL转换为PDF
   * @param url 要转换的URL
   * @param options PDF生成选项
   * @param configs 配置选项
   * @param debugMode 是否启用调试模式（会生成截图）
   * @returns PDF Buffer
   */
  async generatePdfFromUrl(url, options = {}, configs = {}, debugMode = true) {
    const start = Date.now();
    const { immediateMode, backgroundColor } = configs;

    if (!url || url.trim() === "") {
      throw new Error("URL参数不能为空");
    }
    console.log("------url", url);

    try {
      // 确保浏览器实例可用
      await this.initBrowser();

      const page = await this.browser.newPage();

      // 设置页面大小和用户代理
      await page.setViewport({
        width: 1200,
        height: 800,
        deviceScaleFactor: 2,
      });

      await page.setUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36"
      );

      // 监听页面错误
      page.on("error", (err) => {
        console.error("页面错误:", err);
      });

      page.on("pageerror", (err) => {
        console.error("页面脚本错误:", err);
      });

      // 访问页面，等待网络空闲
      await page.goto(url, {
        waitUntil: "networkidle0",
        timeout: 30000,
      });

      // 等待页面完全加载和渲染完成
      if (!immediateMode) {
        await this.waitForPageReady(page);
      }

      // 调试模式：生成截图
      if (debugMode) {
        const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
        const screenshotPath = `temp/debug-screenshot-${timestamp}.png`;
        await page.screenshot({
          path: screenshotPath,
          fullPage: true,
        });
      }

      if (backgroundColor) {
        // 解码
        const decodedBackgroundColor = decodeURIComponent(backgroundColor);

        // 注入 CSS 样式
        await page.addStyleTag({
          content: `
                    @media print {
                      /* 强制打印背景 */
                      @page {
                          -webkit-print-color-adjust: exact;
                          print-color-adjust: exact;
                      }
                      body {
                          background-color: ${decodedBackgroundColor} !important;
                      }
                    }
                `,
        });
      }

      // 生成PDF
      const defaultOptions = {
        format: "A4",
        printBackground: true,
        margin: {
          top: "0in",
          right: "0in",
          bottom: "0in",
          left: "0in",
        },
      };

      const pdfOptions = { ...defaultOptions, ...options };
      const pdfUint8 = await page.pdf(pdfOptions);
      const pdfBuffer = Buffer.from(pdfUint8);
      await page.close();

      const end = Date.now();

      return pdfBuffer;
    } catch (error) {
      console.error("PDF生成失败:", error);
      throw error;
    }
  }

  /**
   * 关闭浏览器实例
   */
  async destroy() {
    if (this.browser) {
      await this.browser.close();
    }
  }
}

// 创建PDF生成服务实例
const pdfGeneratorService = new PdfGeneratorService();

// 中间件：解析查询参数
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

/**
 * 通用URL转PDF接口
 * GET /pdf/html_to_pdf?url=xxx&immediateMode=true&backgroundColor=xxx
 */
app.get("/pdf/html_to_pdf", async (req, res) => {
  const { url, immediateMode = "true", backgroundColor } = req.query;

  if (!url || url.trim() === "") {
    return res.status(400).send("参数url不能为空");
  }

  try {
    const pdfBuffer = await pdfGeneratorService.generatePdfFromUrl(
      url,
      {},
      {
        immediateMode: immediateMode === "true",
        backgroundColor,
      }
    );

    // 设置响应头
    res.set("Content-Type", "application/pdf");
    res.set("Content-Disposition", 'inline; filename="output.pdf"');
    res.set("Content-Length", pdfBuffer.length.toString());

    // 返回PDF流
    res.send(pdfBuffer);
  } catch (error) {
    console.error("PDF生成错误:", error);
    res.status(500).send(`系统错误: ${error.message || "未知错误"}`);
  }
});

// 错误处理中间件
app.use((error, req, res, next) => {
  console.error("服务器错误:", error);
  res.status(500).json({ error: "服务器内部错误" });
});

// 初始化服务并启动服务器
async function startServer() {
  try {
    await pdfGeneratorService.initBrowser();

    const PORT = process.env.PORT || 3000;
    const server = app.listen(PORT, () => {
      console.log(`PDF生成服务已启动，端口: ${PORT}`);
      console.log(
        `转换PDF: http://localhost:${PORT}/pdf/html_to_pdf?url=https://www.baidu.com`
      );
    });

    // 优雅关闭
    process.on("SIGTERM", async () => {
      console.log("收到SIGTERM信号，开始优雅关闭...");
      await pdfGeneratorService.destroy();
      server.close(() => {
        console.log("服务器已关闭");
        process.exit(0);
      });
    });
  } catch (error) {
    console.error("服务启动失败:", error);
    process.exit(1);
  }
}

// 启动服务
startServer();
