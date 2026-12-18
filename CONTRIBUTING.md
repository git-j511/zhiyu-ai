# 参与开发

欢迎提交题目纠错、测试和功能改进。报告判题问题时，请给出题目标题、最短可复现代码、输入、预期结果与实际结果。请使用虚构数据，移除个人笔记、录音、访问令牌和浏览器导出内容。

## 修改题目

1. 在 `dist/bank-*.js` 中查找题目。保持已有题目的标识、来源和序号稳定，避免让旧进度指向别的题。
2. 更新示例与测试，至少包含一个正常输入和一个能区分常见错误的边界输入。
3. 修改问答题时，同时检查 `scripts/answer-concepts.txt` 和 `dist/interview-probes.js`，运行 `node scripts/build-rubrics.cjs` 生成规则。
4. 检查页面上的题意、参考解法、反馈和来源链接。

## 生成与回归测试

在仓库根目录运行。建议使用 Node.js 20+ 和 Python 3.11+。无需安装服务端数据库。

| 修改内容 | 需要重新生成时 | 测试 |
| --- | --- | --- |
| SQL 样例和检查项 | `node scripts/bundle-sql.cjs` | `python -X utf8 scripts/test-sql.py` |
| 实操题样例和文件检查 | `node scripts/bundle-practical.cjs` | `node scripts/test-practical.cjs` |
| 评分规则与面试 | `node scripts/build-rubrics.cjs` | `node scripts/test-answers.cjs`、`node scripts/test-interviews.cjs` |
| 项目目录 | `python -X utf8 scripts/projects/build.py` | `node scripts/projects/check-browser.cjs` |
| 千问接入 | 修改模型清单前核实上游版本 | `node scripts/test-tutor.cjs`、`node scripts/test-local-review.cjs` |
| 普通话语音 | `python scripts/setup-voice.py` | `node scripts/test-voice.cjs` |

浏览器测试使用 Playwright 和已安装的 Edge。可以执行 `npm install --no-save --package-lock=false playwright` 安装测试库。使用 Chrome 时将环境变量 `BROWSER_CHANNEL` 设为 `chrome`。浏览器测试使用内置练习数据，可能需要几分钟。

## 提交前检查

只提交代码、原创练习和必要的声明。不要提交模型分片、生成的本机训练版本、依赖缓存、个人配置或真实聊天内容。新增外部素材或运行库时，记录上游来源、固定版本、修改情况及许可。只运行自己审查过的练习代码。

