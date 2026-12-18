# 知屿 AI

从一个好问题开始，到在浏览器里跑通一个 Python 项目。知屿 AI 是一套中文自学网站，包含入门课程、可运行的代码、自动判题和模拟面试。无需注册，也不用配置云端 API 密钥。

<img src="dist/assets/island.webp" alt="知屿 AI 首页插画" width="460">

## 第一次使用

1. [下载源码压缩包](https://github.com/git-j511/zhiyu-ai/archive/refs/heads/main.zip)，完整解压。
2. 用近期版本的 Edge 或 Chrome 打开 [dist/index.html](dist/index.html)。保持 `dist` 目录结构完整。
3. 选择「7 天 AI 入门」或 Python 学习计划。写完一道题后，先运行示例，再提交自己的答案查看测试结果。

也可以在本机提供静态页面。安装 Python 3 后，在仓库根目录执行以下命令，然后访问 [本机学习页](http://127.0.0.1:8000/)。

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

建议一直使用同一个浏览器、网址和端口。学习进度、草稿和已下载的模型缓存在本地，清除网站数据或切换打开方式可能让原有记录不再显示。仓库没有用户账户或云端同步服务。

## 学习内容

| 模块 | 可以做什么 |
| --- | --- |
| AI 入门 | 用 7 天学习提问、验证输出和组织任务，完成每日练习并打卡 |
| Python 100 天 | 阅读微课，在浏览器里修改代码，练习 NumPy、pandas 和 Matplotlib |
| 百日题库 | 共 725 题。其中 323 道 Python 题含 30 道文件实操，另有 133 道 SQL 和 269 道问答与项目题 |
| 项目实战 | 140 个项目包含起始代码、样例和检查项，可以根据运行结果修改方案 |
| 模拟面试 | 129 道开放题，每场 1 道主问题加 2 轮追问，按回答给出反馈 |

各模块有交集。140 个项目和 129 道面试题共同构成 269 道问答与项目题。SQL 题使用内置样例库，项目在浏览器的练习环境中运行。示例数据、用户和密钥均为教学用途。

## 可选的本机功能

**基础评分**直接使用题目要点、文本匹配和边界规则。评分结果用于复习，可能漏掉合理的不同解法。需要单独训练小型评分器时，安装 Python 3.11+、NumPy 和 Node.js 20+，执行 `python scripts/train-answers.py`，然后打开 `local-build/index.html`。训练使用课程派生样本，不读取个人作答。

**千问助手**在「AI 助手」里选择下载或导入 `Qwen3-0.6B-Q8_0.gguf`（约 639 MB）。[模型来源及校验值](dist/vendor/tutor/model.js)固定在源码中。首次下载需要联网。加载后，用户可以在本机发起问答，并在批改和面试中使用模型。低内存设备可以继续用基础评分。

**普通话语音面试**需要麦克风和系统中文语音。文字面试可直接使用。要启用本机语音识别，请使用 Python 3.11+ 在仓库根目录执行以下命令。

```sh
python scripts/setup-voice.py
```

脚本从上游获取 Vosk 浏览器库、普通话模型和许可文件，核对 SHA-256 后在本机生成分片。安装完成后重新打开页面。也可将 [四个输入文件](scripts/bundle-voice.py) 放在同一目录并运行 `python scripts/setup-voice.py --offline --cache 输入目录`。若另选浏览器提供的语音识别，浏览器可能会联网处理声音。

## 开发与验证

- [dist/](dist) 保存入口、样式、课程、题库、练习引擎和浏览器运行库。
- [dist/samples/](dist/samples) 保存编程练习使用的 CSV 和 JSON 数据。
- [scripts/](scripts) 保存构建与回归测试工具。[scripts/projects/](scripts/projects) 保存项目生成器及其检查程序。
- [贡献说明](CONTRIBUTING.md) 包含改题、生成数据和测试的方法。

在项目根目录运行以下快速检查。Python 和 Node.js 需要能从命令行调用。

```sh
node scripts/test-answers.cjs
node scripts/test-interviews.cjs
node scripts/test-local-review.cjs
node scripts/test-tutor.cjs
python -X utf8 scripts/test-sql.py
```

## 开源与致谢

本项目原创代码使用 [MIT 许可证](LICENSE)。课程结构及题目索引参考骆昊的 [Python-100-Days](https://github.com/jackfrued/Python-100-Days)，题库保留章节来源。浏览器运行库、字体、模型和外部课程各自适用上游许可，详见 [第三方说明](THIRD_PARTY.md)。仓库不含千问、Vosk 及本地评分器的训练权重。

