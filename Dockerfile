#使用官方镜像
FROM ghcr.io/puppeteer/puppeteer:latest


# 设置工作目录
WORKDIR /app

COPY package.json  ./

# 安装 Puppeteer
RUN npm install --unsafe-perm \
    && npm i express --unsafe-perm

RUN npx puppeteer browsers install chrome


COPY  . .

# 启动脚本运行 Puppeteer
CMD ["node", "index.js"]