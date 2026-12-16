# SVG 命令行编辑器 · Lab 2

在终端中编辑 SVG，支持创建图形、分组、撤销重做和文件读写。Phase 2 将命令、图形、属性语义和树标签开放给插件。默认启动时可使用 `stats`、`dir`、`box` 及两个树标签。

**[实验报告 → doc/README.md](doc/README.md)**　内含架构对比、扩展点清单、设计决策、双装配验证、代码指标及 VS Code 演示截图。

## 快速运行

需要 Node.js ≥ 20.20.0、npm 和 Git。在项目根目录执行以下命令，开发依赖中包含 TypeScript 编译器。

```sh
npm ci
npm run build
node dist/bootstrap/main.js
```

出现 `svg>` 后逐行输入下列命令。`help` 显示当前可用的命令和参数，按 Ctrl+D 退出。`save` 会在当前工作目录写入指定文件，演示时可换用空目录或新的文件名。

```text
init 800 600
create box n1 120 100 160 60 "开始"
set n1 fill #f5a623
stats
save start.svg
set n1 label "处理数据 v2"
tree
undo
tree
dir
```

`stats` 应输出 `rect: 1  text: 1  (total 2, containers 1)`。第一次 `tree` 中，画布、`g#n1 (box)` 和标题行末尾都有 `*`。撤销标题修改后，标题恢复为“开始”，三处星号一同消失，矩形保持橙色。`dir` 列出进程工作目录，在初始化画布前也可使用。

## 选择插件

| 启动方式 | 执行命令 | 适用场景 |
| --- | --- | --- |
| A · 代码装配 | `node dist/bootstrap/main.js` | 依次装入[组合根](src/host/compose.ts)中的五个插件 |
| B · 配置装配 | `node dist/bootstrap/main.js --config plugins.config.json` | 按[配置](plugins.config.json)装入相同插件，可单独设置 `"enabled": false` |
| 仅内置功能 | `node dist/bootstrap/main.js --no-plugins` | 回放 Phase 1 的 19 条命令与 6 类图形 |
| 流程图演示 | `node dist/bootstrap/main.js --config doc/transcript/box.config.json < doc/transcript/cli-box.txt` | 只装入 `box` 和类型标签，生成 `flowchart-box.svg` |

配置中的相对路径以配置文件所在目录为基准。修改 TypeScript 后重新运行 `npm run build`，单独修改配置后重启 CLI 即可。插件与宿主在同一 Node.js 进程中运行，请只加载来源可信的模块。

## 测试与验收

```sh
npm test
npm run verify
```

- `npm test` 包含编译、单元测试、真实文件系统测试和 CLI 会话比对，可直接在解压后的源码中运行。固定目录和 SVG 均由测试在临时目录内准备。
- `npm run verify` 适用于包含 `final`、`p2` 和分支合并历史的完整 Git 克隆，已包含 `npm test`。它还会检查类型、依赖方向、Phase 1 基线与十次插件接入差异，重算 [Git 历史指标](docs/metrics/summary.json)并与 `p2` 比对。
- [会话输入与预期结果](doc/transcript/)分开存放。若只复核两种装配的输出，在 `npm test` 后执行 `node --test .test-dist/tests/Assembly.test.js`。逐个插件的测试命令见[实验报告](doc/README.md#独立测试)。

阶段一的扩展源码和安装步骤见 [SVG Badge & Outline](https://github.com/wanjiu09/advanced-software-technology-lab2-vscode)。
