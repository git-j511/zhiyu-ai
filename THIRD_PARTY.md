# 第三方说明

[MIT 许可证](LICENSE)适用于本项目的原创代码。下列组件保留各自的许可和署名。分发时请同时保留对应的许可文件。

## 教学参考

知屿 AI 的课程编排和题目索引参考骆昊（jackfrued）的 [Python-100-Days](https://github.com/jackfrued/Python-100-Days/tree/44b2575bf42a02d0a38d9dada3f60335c95c5ec2)。站内题面、示例、解法、测试和交互是为学习工作台编写的版本。题库记录参考章节与行号，方便查阅原文。上游书稿、原始仓库、课程附件及其商标均不在本项目的 MIT 授权范围内。

## 浏览器运行库

| 组件 | 用途与本地声明 |
| --- | --- |
| [Pyodide](https://github.com/pyodide/pyodide) 和 [CPython](https://github.com/python/cpython) | 浏览器内的 Python 3.14 运行环境。[MPL 2.0、Python 许可证、上游源码及构建说明](dist/vendor/python-LICENSE.txt) |
| [Skulpt](https://github.com/skulpt/skulpt) | Python 练习运行库。[许可文本](dist/vendor/skulpt-LICENSE.txt) |
| NumPy、pandas、Matplotlib 等 | 分析与绘图。使用 Pyodide 发行包。[依赖清单、哈希及许可](dist/vendor/analysis/LICENSE.txt) |
| [Noto Sans SC](https://github.com/google/fonts/tree/main/ofl/notosanssc) | 绘图用字体子集，重命名为 Zhiyu Chart SC。[字体许可及说明](dist/vendor/analysis/LICENSE.txt) |
| Django、Django REST framework、OpenPyXL、python-docx、python-pptx、ReportLab、pypdf 等 | 项目练习用 Python 依赖。[分发文件和许可](dist/vendor/analysis/PROJECT-LICENSE.txt) |
| Vue、Element UI、Bulma、ECharts | 浏览器项目预览。[依赖声明](dist/vendor/analysis/PROJECT-LICENSE.txt) |
| [wllama](https://github.com/ngxson/wllama) | 在本机加载 GGUF 的 WebAssembly 运行库。[运行库和可选千问模型许可](dist/vendor/tutor/LICENSE.txt) |
| [vosk-browser](https://github.com/ccoreilly/vosk-browser)、Vosk、Kaldi、uuid | 语音识别。浏览器工作线程适配了本地文件和离线加载。[修改说明和许可文本](dist/vendor/voice/LICENSE.txt) |

## 用户选择安装的模型

- [Qwen3-0.6B-GGUF](https://huggingface.co/Qwen/Qwen3-0.6B-GGUF) 由 Qwen 团队发布。浏览器使用 [model.js](dist/vendor/tutor/model.js) 中的固定版本、完整文件哈希及分片哈希。
- [vosk-model-small-cn-0.22](https://alphacephei.com/vosk/models) 由 Alpha Cephei 提供。[构建脚本](scripts/bundle-voice.py) 将上游文件重新分片供浏览器读取。
- 可选本地评分器由 [训练脚本](scripts/train-answers.py) 在使用者电脑上生成。

源码中附带的版本号、地址和校验值用于核对安装内容。模型权重和个人数据均不随仓库发布。

