# 识见 Radar

[每日简报](https://soulbackpacker.github.io/shijian-ai/) · [学习地图](https://soulbackpacker.github.io/shijian-ai/#/learn) · [专题研究](https://soulbackpacker.github.io/shijian-ai/#/research) · [精选资料](https://soulbackpacker.github.io/shijian-ai/#/research/library) · [全部动态](https://soulbackpacker.github.io/shijian-ai/#/feed)

按目标探索大模型训练、Agent 架构、行业应用等 12 个领域。7 条路线串起 55 个知识点，每站都有资料、阅读重点与练习。另有 8 篇训练研究、111 条资料导读、116 个公开来源与首批 920 条动态索引。

## 在 GitHub Pages 使用

- 点击材料进入站内阅读室。可查看导读、来源允许加载的正文、论文 PDF 和嵌入视频。外部来源可能限制跨域访问、嵌入或播放。没有原文或字幕时，阅读室会说明可读范围。
- 英文段落可切换双语或中文。点击翻译时会把相应文字发送到 MyMemory，受网络和服务配额限制。
- AI 助学可使用已就绪的浏览器本地模型，或点击「连接模型」，填写自己信任且允许跨域访问的 HTTPS Chat Completions 接口、模型名和限额密钥。默认模型名为 claude-opus-5，能否调用取决于提供商。接口配置只保存在当前页面内存。外部模型会收到问题、材料片段、选文及最近四轮对话。不要在公共设备输入密钥。生产服务建议使用自部署版，在服务端保管密钥并限制访问。
- 个人收藏、批注、进度和订阅只保存在当前浏览器。共享浏览器配置文件的使用者能看到这些记录，清除站点数据会丢失记录。同步仅在主动触发后进行，受来源跨域政策和限流影响。公开索引是发布时的快照。

## 本地运行完整服务

使用 Node.js 24 和 npm，在仓库根目录执行

```sh
cd source
npm ci
npm run typecheck
node scripts/test-research.mjs
npm run build
npm start
```

访问 http://127.0.0.1:4178/ 。默认从公开索引初始化本地数据。用 `npm run sync` 手动更新。服务为单用户设计，保留本机监听。对外部署时先在反向代理配置 HTTPS、身份验证、限流及出站访问控制，避免外部访客改写数据或使用模型额度。

可选环境变量包括 `RADAR_MODEL_ENDPOINT`（完整 HTTPS Chat Completions 地址）和 `RADAR_MODEL_KEY`（服务端密钥）。自部署助教使用 claude-opus-5。不要把密钥写进前端、仓库或构建产物。可通过 `RADAR_DATA_DIR` 指定私有数据目录。

### 本地阅读资料

默认包含原创研究和导读。仅在有权使用相应材料时，可用 `node scripts/reader-index.mjs .reader-cache` 生成索引（先创建目录），将获得授权的公开 HTML 或 PDF 文件按索引 ID 放在 `.reader-cache/files/`，字幕放在 `.reader-cache/subs/<id>.en.vtt`。安装 beautifulsoup4 和 pymupdf 后，执行 `python3 scripts/prepare-reading.py .reader-cache` 生成本地阅读缓存。缓存不提交到仓库。原作者和机构保留其材料的权利。

### 更新公开版

在 source 目录运行 `npm run release:pages`。命令会检查公开文件和动态字段，重新生成导读，执行内容测试、类型检查和两种构建，然后更新仓库根目录的站点文件与 release.json 校验清单。若增加了新类型的公开资源，请先核对并更新发布脚本的文件范围。

核对变更后提交到 main。GitHub Pages 自动从该分支根目录发布。部署完成后运行 `npm run verify:pages`，逐一对比线上首页、脚本、样式、动态索引和版本清单。个人数据、模型凭据和阅读缓存不得提交。
