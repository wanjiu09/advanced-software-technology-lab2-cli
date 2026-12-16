# Lab 2 实验报告 · SVG 编辑器的插件式重构

[启动与测试](../README.md) · [会话材料](transcript/) · [源码清单](../docs/metrics/files.json) · [指标汇总](../docs/metrics/summary.json)

本次重构围绕一个具体问题展开。用户输入 `set n1 fill red` 时，普通矩形要改变自身颜色，复合节点要改变内部矩形。两者共用 `set`，且都要支持撤销。我们把“如何修改”交给插件，把“能否提交、如何恢复”留在编辑器内核。新增命令和树标签沿用同样的分工。

验收以 [Phase 1 的 `final`](https://github.com/wanjiu09/advanced-software-technology-lab1/tree/final) 为起点。保留 19 条命令和 6 种图形，新增 5 个独立插件包。四个扩展点均有注册、调用、关闭和异常测试。最终 CLI 测试通过 **205 / 205**，两个装配分支各有 5 次独立的插件接入记录。

## 项目分工

| GitHub 账号 | 姓名 | 学号 | 阶段 | 负责范围 | 对应成果或进度 |
| --- | --- | --- | --- | --- | --- |
| `Wang-Wen-Rong` | 王文蓉 | 26213050367 | 一 | VS Code 文件标记、大纲定位与测试 | [扩展源码](https://github.com/wanjiu09/advanced-software-technology-lab2-vscode/tree/main/src)、[演示截图](images/vscode/outline.jpg) |
| `zhangshao04` | 张云帆 | 26213050494 | 二 | 命令分发、统计与目录适配 | [内置命令](../src/builtins/commands/)、[统计](../plugins/command-stats/)、[目录](../plugins/command-dir/) |
| `Zhangjiajin0522` | 张佳晋 | 26213050472 | 二 | 图形创建、属性事务与复合结构 | [图形工厂](../src/domain/ShapeFactory.ts)、[复合图形](../plugins/shape-box/)、[SVG 编解码](../src/infrastructure/SvgCodec.ts) |
| `yjs14` | 殷健淞 | 26213050453 | 二 | 树标签、兼容性、装配对照与度量 | [星号](../plugins/tree-star/)、[类型标签](../plugins/tree-box/)、[会话测试](../tests/Assembly.test.ts)、[度量脚本](../scripts/metrics.mjs) |
| `lxryj` | 曾子敬 | 26213050469 | 三 | DeepSeek Harness 插件 | 第三阶段预留，选题待定 |
| `wanjiu09` | 黄浩洋 | 26213050199 | 二 | 宿主、注册、装配与集成 | [注册表](../src/core/)、[装配入口](../src/bootstrap/CliApplication.ts)、[加载器](../src/host/loader/) |

## 1　重构前后的模块依赖

### Phase 1 · final

原版已经有命令表和可撤销的编辑对象。`CliApplication.createRepl` 逐个构造 CLI 命令，`ShapeFactory` 在构造器映射里列举六类图形。创建和 SVG 导入共享这张表，增加一种图形就要修改工厂。`ShapePresenter` 直接生成完整树行，`set` 由目标图形的白名单决定可改属性。

![重构前，CLI 持有命令实现，领域工厂持有六种图形的构造器](images/final.svg)

<details>
<summary>展开 Phase 1 PlantUML 图源</summary>

```plantuml
@startuml
!pragma layout smetana
skinparam componentStyle rectangle
skinparam shadowing false
skinparam ArrowColor #38536D
skinparam defaultFontSize 14
skinparam nodesep 36
skinparam ranksep 38
[bootstrap\nCliApplication] as boot #DDEBFA
[cli\nCommandRegistry] as cli #F3F7FB
[cli\n19 CLI commands] as cmds #FAE9D4
[cli\nShapePresenter] as view #F3F7FB
[application\nEditorSession · HistoryManager] as app #F3F7FB
[infrastructure\nSvgCodec] as store #F3F7FB
[domain\nShapeFactory] as factory #F3F7FB
[domain\n6 concrete shape types] as types #FAE9D4
boot --> cmds
boot --> cli
boot --> store
cli ..> cmds : CliCommand
cmds --> app
cmds --> view
app --> factory
store --> factory
factory --> types : constructor map
@enduml
```

</details>

### Phase 2 · p2

蓝色表示启动与装配，绿色表示内核及其接口，橙色表示具体实现。实线表示主要模块依赖，虚线表示通过接口调用、实现接口或动态加载。图中合并了同层对象，逐文件职责见[历史清单](../docs/metrics/files.json)。

![重构后，内核调用公开接口，装配层选择内置实现与外部插件](images/p2.svg)

<details>
<summary>展开 Phase 2 PlantUML 图源</summary>

```plantuml
@startuml
!pragma layout smetana
skinparam componentStyle rectangle
skinparam shadowing false
skinparam ArrowColor #38536D
skinparam defaultFontSize 14
skinparam nodesep 34
skinparam ranksep 40
[bootstrap\nCliApplication] as boot #DDEBFA
[host\ncompose.ts or config] as assembly #DDEBFA
[host/loader\nPluginLoader] as loader #DDEBFA
[core\nPluginRegistry] as registry #E6F4EF
[cli · application\nCommandRegistry · EditorSession\nShapePresenter] as editor #E6F4EF
[infrastructure · domain\nSvgCodec · ShapeFactory] as domain #E6F4EF
[api\nCommand · ShapeProvider\nAttributeHandler · TreeDecorator] as api #C9E8DF
[src/builtins\n19 commands · 6 shapes] as base #FAE9D4
[plugins\nstats · dir · box\nmodified-star · box-type-label] as plugins #FAE9D4
boot --> editor
boot --> assembly
boot --> base
assembly --> loader
loader --> registry
loader ..> plugins : load
editor --> domain
registry --> api
editor --> api
domain --> api
base ..> api
plugins ..> api
@enduml
```

</details>

| 目录 | 职责与依赖约束 |
| --- | --- |
| [src/api](../src/api/) 和 [src/core](../src/core/) | 定义插件、四个扩展点与注册过程。向外公开只读树投影、构造端口和图形抽象。 |
| [src/cli](../src/cli/)、[src/application](../src/application/) | 分词、分发、显示、管理文档会话及撤销历史。命令分发器按注册名查找，树渲染器按接口取标签。 |
| [src/domain](../src/domain/) 和 [src/infrastructure](../src/infrastructure/) | 负责图形组合、唯一性、快照、SVG 文件读写。创建和读回共享同一组提供者。 |
| [src/builtins](../src/builtins/) 和 [plugins](../plugins/) | 内置命令与图形由宿主直接注入。可选插件依赖各自包内代码、公开接口及领域抽象，彼此独立。 |
| [src/bootstrap](../src/bootstrap/) 和 [src/host](../src/host/) | 选择插件来源、解析模块、注入实现。插件清单、装配顺序和加载错误在这里处理。 |

**设计取舍。** 新的领域图形、命令、标签和属性含义是高频变化点。`ShapeProvider` 和 `AttributeHandler` 让同一工厂可组合两类行为，`Group` 以 Composite 模式统一处理嵌套子树。`Command` 封装命令行操作，编辑类命令再委托给 [UndoableCommand](../src/application/commands/UndoableCommand.ts) 和 [EditCommand](../src/application/commands/EditCommand.ts)，用 Memento 保存前后状态。查询命令直接返回文本。全局 id 约束、历史栈转移和文件替换属于统一规则，集中在内核。

**一致性自查。** 原有 `src/cli` 中的具体命令迁到 `src/builtins/commands`，六类图形通过 [BuiltinShapes.providers](../src/builtins/shapes/BuiltinShapes.ts) 注入。`Group` 留在领域层，既服务普通分组，也给复合插件提供公共基类。[依赖检查](../scripts/boundaries.mjs)扫描了 96 个运行时 TypeScript 文件的相对导入。内核对宿主和具体插件的反向导入为零，插件之间的跨包导入为零。

## 2　扩展点清单

每个插件以类或实例实现 [Plugin.activate](../src/api/Plugin.ts)。[Registration.context](../src/core/Registration.ts) 只在激活期间开放四个注册方法。[PluginRegistry.install](../src/core/PluginRegistry.ts) 通过校验后整批发布。注册名在同类中唯一，内置命令及图形预留各自名称。以下错误均经 CLI 加上 `error:` 前缀，当前命令结束后仍可接收输入。

| 接口与职责 | 内核调用位置 | 实现与关闭效果 | 违反契约时的处理 |
| --- | --- | --- | --- |
| [ShapeProvider](../src/api/ShapeProvider.ts) · 注册图形、解析参数、创建及读回 | [ShapeFactory.parameters / create / createSvg](../src/domain/ShapeFactory.ts) 调用 `parameters`、`create`、`read`。[SvgCodec.decode](../src/infrastructure/SvgCodec.ts) 组装后验证结构 | [ShapeDefinition](../src/builtins/shapes/ShapeDefinition.ts) 提供 rect、circle、ellipse、line、text、g。[BoxProvider](../plugins/shape-box/BoxProvider.ts) 提供 box。关闭后创建 box 报 `unknown shape type: box (is the plugin loaded?)`，读回按 g 处理 | 返回错误 id、类型或已挂接对象时报 `invalid shape provider result: <type>/<id>`。读回壳的标签或子节点异常时拒绝该 SVG |
| [Command](../src/api/Command.ts) · 命令名、帮助、参数校验和执行 | [CommandRegistry.execute / helpLines](../src/cli/CommandRegistry.ts) 调用同名方法。[HelpCommand.execute](../src/builtins/commands/HelpCommand.ts) 汇总活动命令 | [BuiltinCommands.commands](../src/builtins/commands/BuiltinCommands.ts) 提供原版命令。[StatsCommand](../plugins/command-stats/StatsCommand.ts) 和 [DirCommand](../plugins/command-dir/DirCommand.ts) 可独立启停。关闭后从帮助消失，查询报 `unknown command: <name>` | 返回值须为字符串数组，格式异常报 `invalid command output: <name>` 或 `invalid command help: <name>` |
| [TreeDecorator](../src/api/TreeDecorator.ts) · 获取保存点，生成行尾标签 | [EditorSession.checkpoint](../src/application/EditorSession.ts) 通知保存点。[ShapePresenter.tree / prepare / line](../src/cli/ShapePresenter.ts) 每次查询准备一次 `labels`，每行调用一次返回的函数 | [ModifiedStar](../plugins/tree-star/ModifiedStar.ts) 和 [BoxTypeLabel](../plugins/tree-box/BoxTypeLabel.ts) 分别追加 `*` 和 `(box)`。两者关闭时使用原树行 | 返回空串、首尾空白、多行或非法类型时报 `invalid tree decorator: <name>`。保存点回调抛错时输出 `warning: disabled tree decorator: <name>` 并移除该实例 |
| [AttributeHandler](../src/api/AttributeHandler.ts) · 判断属性归属并执行一次语义修改 | [SetCommand.apply](../src/application/commands/SetCommand.ts) 定位目标，[ShapeFactory.setAttribute](../src/domain/ShapeFactory.ts) 依次调用 `handles` 和命中者的 `apply` | [BoxAttributes](../plugins/shape-box/BoxAttributes.ts) 处理 fill、label。单独停用处理器后，原白名单接管，未定义的 label 报 `unknown attribute: label` | 非布尔判断、错误摘要分别报 `invalid attribute match`、`invalid attribute result`。多重命中报 `attribute handler conflict`。执行异常触发快照回滚 |

注册时缺少必需方法、名称含空格或斜线、装饰器顺序无效等情况，`Registration.add` 报告 `invalid registration: <category>/<name>`，由激活错误携带插件名。激活结束后保留的上下文再次注册会收到 `registration closed`。可核对[注册表测试](../tests/PluginRegistry.test.ts)、[图形与属性](../tests/ShapeExtensions.test.ts)、[命令](../tests/CommandExtensions.test.ts)和[标签](../tests/TreeExtensions.test.ts)。

## 3　命令插件与目录适配器

### 3.1　统计画布中的图形

`stats` 是零参数查询。[StatsCommand.execute](../plugins/command-stats/StatsCommand.ts) 从画布的直接子节点出发，[ShapeStatistics.include](../plugins/command-stats/ShapeStatistics.ts) 按绘制顺序深度优先遍历。容器只增加容器数，叶子按 `kind` 累计。每次执行新建统计对象，`Map` 保留各类型第一次出现的次序。

空画布输出 `(total 0, containers 0)`。[新增命令会话](transcript/cli-plugins.txt)中，外层 g 和内部 box 贡献两个容器，box 内的矩形和标题、一个圆、外部矩形和文本共五个叶子。输出为 `rect: 2  text: 2  circle: 1  (total 5, containers 2)`。同一会话中，`undo` 后运行统计再 `redo`，标题仍能恢复为“继续”。

### 3.2　列出进程工作目录

[DirPlugin.activate](../plugins/command-dir/DirPlugin.ts) 把目录适配器注入命令。命令拥有排序、参数规则、帮助和输出格式，文件系统 API 的变化只影响适配器。

| Adapter 角色 | 对应代码 | 职责 |
| --- | --- | --- |
| Client | [DirCommand.execute](../plugins/command-dir/DirCommand.ts) | 校验零参数，先取工作目录再读子项，分组排序并生成输出行 |
| Target | [DirectoryReader 与 DirectoryEntry](../plugins/command-dir/DirectoryReader.ts) | `cwd()` 返回路径，`read(path)` 异步返回名称和种类 |
| Adapter | [NodeDirectoryReader](../plugins/command-dir/NodeDirectoryReader.ts) | 取得进程当前目录，将直接子项筛选为普通文件和目录 |
| Adaptee | Node.js 的 `process.cwd()`、`fs.promises.readdir` 与 `Dirent` | 提供当前路径、原始条目和文件类型 |

`dir` 在 `init` 之前即可运行。`read`、`save` 只更新 SVG 路径。每次查询都从进程取得工作目录，只展开一层，保留隐藏项，跳过 `.`、`..`、符号链接及其他特殊项。目录在前，文件在后，组内按 UTF-16 码元升序排列，标记与名称间固定两个空格。空结果显示 `(empty directory)`，读取失败显示 `error: cannot read directory: <path>`。

[目录专项测试](../tests/DirPlugin.test.ts)用相反输入顺序的替身检验排序，模拟空目录、权限错误和重试，再用真实临时目录检查隐藏文件、嵌套项、正常链接与悬空链接。[查询隔离测试](../tests/QueryIsolation.test.ts)在撤销栈和重做栈同时有内容时执行统计、成功的目录查询和失败的目录查询，逐次比较工作目录、树投影、星号和后续历史操作。三类查询均保留原状态。

## 4　两种装配方式

### 4.1　从入口到插件实例

[CliApplication.configure](../src/bootstrap/CliApplication.ts) 在创建 REPL 前决定装入哪些插件。无参数时走方式 A，`--config <file>` 选择方式 B，`--no-plugins` 仅注入内置实现。两种方式均按顺序等待每个插件完成激活，再由 `createRepl` 将通过校验的扩展注入工厂、会话和命令表。每个会话拥有独立的插件实例与保存点。

**方式 A**　在 [src/host/compose.ts](../src/host/compose.ts) 添加类型可检查的入口与导入函数，然后重新构建。以目录命令为例，入口 URL 用于定位清单，延迟导入让单个模块求值失败时可以继续启动。

```ts
await loader.code(new URL('../../plugins/command-dir/index.js', import.meta.url),
  () => import('../../plugins/command-dir/index.js'));
```

**方式 B**　在[根配置](../plugins.config.json)中增加模块。下面只开启统计，目录项会在解析模块之前跳过。

```json
{
  "plugins": [
    { "module": "./dist/plugins/command-stats", "options": {} },
    { "module": "./dist/plugins/command-dir", "enabled": false }
  ]
}
```

[PluginConfig.read](../src/host/loader/PluginConfig.ts) 先检查完整文件。顶层仅接受 `plugins` 数组，每项的 `module` 必须是非空字符串，`enabled` 为可选布尔值，默认开启。`options` 为可选对象，默认为 `{}`。方式 A 可通过 `code` 第三个参数传入选项。注册时复制并冻结选项对象的顶层，再作为 `activate(context, options)` 的第二个参数传入。随项目提供的五个可选包使用默认值，测试插件读取 `options.value` 验证传值。

[PluginResolver.entry](../src/host/loader/PluginResolver.ts) 以配置所在目录解析相对路径。文件路径直接指向编译后的 JavaScript，目录使用 `package.json` 的 `main` 或 `index.js`。裸包名通过 `import-meta-resolve` 按 ESM 的 `exports` 等规则解析。构建脚本[复制插件清单](../scripts/manifests.mjs)到输出目录。运行时从入口向上寻找所属包，跳过只声明 `type` 的内层模块边界。

### 4.2　清单与启动失败

[shape-box 的清单](../plugins/shape-box/package.json)同时声明图形和属性。树标签由另一个包提供，因此可单独关闭。

```json
{
  "name": "@svgframe/plugin-shape-box",
  "contributes": {
    "shapes": ["box"],
    "attributes": ["box-attributes"]
  }
}
```

`contributes` 支持 `shapes`、`commands`、`decorators`、`attributes` 四类字符串数组，缺省类别为空。插件默认导出无参类或带 `activate` 的实例。[PluginLoader.load](../src/host/loader/PluginLoader.ts) 依次读取清单、求值、实例化并调用 `PluginRegistry.install`。下面是[加载器测试](../tests/Loader.test.ts)核对的诊断形式。

| 故障 | CLI 输出 | 恢复结果 |
| --- | --- | --- |
| 顶层入口不存在 | `error: plugin not found: <module>` | 跳到下一个模块 |
| 模块没有默认导出 | `error: plugin has no default export: <module>` | 跳过该模块 |
| 实际贡献与声明不同 | `error: plugin manifest mismatch: wrong (declared: commands/announced, registered: commands/ok)` | 丢弃本次暂存项 |
| 激活中途抛错 | `error: plugin failed to activate: broken (late)` | 清除本次暂存项，释放注册名 |
| 内部依赖缺失、模块求值失败 | `error: plugin failed to activate: <name> (<reason>)` | 使用已解析的插件名定位故障 |
| 重复注册或覆盖内置命令 | `error: duplicate registration: commands/help` | 保留先前实现，拒绝整个冲突插件 |
| JSON 损坏、字段或类型错误 | `error: invalid plugin config` | 跳过整个配置，启动内置编辑器 |

一个连续失败用例先加载缺入口、缺导出、清单错误、激活抛错和重名的模块，再加载带缺失依赖和语法错误的模块。最终注册表中只有成功的 `ok` 与 `last`，`ok` 仍返回首次成功注册时传入的 `passed`。

## 5　架构决策记录

### ADR 01　属性匹配与一次编辑的边界

**问题。** 处理器可能需要同时修改几个子部件。只传字符串 id 会迫使插件自行寻找会话，也会让多个处理器各自决定何时写入。

**决定。** `SetCommand.apply` 先定位图形。所有处理器按注册顺序拿到冻结的 `{ id, kind, tagName }` 与属性名。零个命中时执行 `Shape.set` 的原白名单，一个命中时向 `apply` 提供目标图形、属性名和值。多个命中在写入前一律拒绝，并按注册顺序列出冲突名称。`BoxAttributes` 通过 `Box.frame` 和 `Box.label` 取得直接子部件，以公开的 `set` 方法改值。`label` 只在这一处理器中具有语义。

**验证与代价。** 同步调用 `apply` 前后各保留一份文档快照。成功后 [HistoryManager.execute](../src/application/HistoryManager.ts) 才入栈并清空重做分支。报错时恢复前快照并向外抛错，默认处理只用于零命中。撤销恢复前快照，重做恢复后快照。该选择以整棵树的复制开销换取多部件修改的一致性。[异常注入测试](../tests/ShapeExtensions.test.ts)分别验证了两个子部件一起回退、冲突时零次写入、修改第一个部件后抛错仍可继续重做。

### ADR 02　复合图形的身份、必要部件与降级

**问题。** SVG 阅读器认识 `g`、`rect` 和 `text`，编辑器还需要知道它们共同表示一个流程节点。

**决定。** [BoxProvider.create](../plugins/shape-box/BoxProvider.ts) 先创建脱离文档的 `Box`，经 `ShapeBuilder` 构造 `<id>-rect` 和 `<id>-label`。默认填充为 `#4a90d9`，标题基线为 `(x + 20, y + h/2 + 5)`。[TreeNode.insertChild](../src/domain/TreeNode.ts) 在挂接前检查整棵子树及文档已有 id。任何碰撞都会使整次创建失败。`in` 支持嵌套，组移动、缩放和整体删除沿用组合操作。

[Box.validateStructure](../plugins/shape-box/Box.ts) 要求两个指定类型的直接子元素。`assertIndependentChild` 阻止删除、单独移动或缩放、转移、重组和调整必要部件层次，仍可通过允许的属性编辑它们。`assertUngroupable` 拒绝拆散 box。普通附加子节点可自由迁移。

**读回与取舍。** 保存为 `<g data-kind="box">`。已安装插件时先创建空壳，导入文件中实际保存的子树后验证结构。缺部件、类型错误或全局重复 id 均拒绝整次读入，原文档和历史保留。缺插件时按普通 g 加载，保留可见图形和顺序，再保存会去掉领域标记。这样普通编辑器可继续修改 SVG，代价是重新安装后无法仅靠该文件自动恢复 box 语义。[读回测试](../tests/BoxRoundtrip.test.ts)覆盖正常恢复、降级、损坏文件与冲突。

### ADR 03　星号代表当前内容与保存点的差异

**问题。** 执行过编辑命令的对象在撤销后可能已恢复到磁盘版本。只记录编辑事件会留下错误的星号。

**决定。** 成功的 `init`、`read` 和 `save` 建立新基准，失败的读写保留旧基准。`ModifiedStar` 的实例字段按 id 记录种类、标签、父节点、排序后的属性、文本和有序子节点 id，画布独占空 id。每次 `tree` 自底向上比较，新节点立即标星，变化向祖先传播。删除和重排通过子节点顺序识别。`undo` 回到保存点时星号消失，`redo` 恢复差异。

**显示顺序。** 所有标签按 `order` 升序排列，同值沿用注册顺序，使用一个空格连接。类型标签取默认值 0，星号取 100，所以未保存的复合节点显示为 `g#n1 (box) *`。两个实例各自生成标签，宿主组合结果。每次查询遍历当前可见子树，避免为每种编辑维护专用通知。[星号状态机](../tests/StarPlugin.test.ts)还验证了不同文档使用相同 id 时相互隔离。

### ADR 04　激活结束后一次性发布注册结果

**问题。** 一个包可能成功注册命令，随后在注册图形时才发现名称冲突。若前一项已对外可见，后续插件就会看到半个包。

**决定。** 激活前校验清单结构，激活期间只写私有暂存表。`activate` 完成后，将类别和名称组成 `category/name`，对声明集合与实际集合排序比对。注册阶段固定名称，关闭写入上下文，在最终发布前再次检查异步等待期间的重名。全部通过才写入已安装列表。已成功的插件始终可用。

**范围。** 这里的原子性覆盖宿主注册表。插件与宿主共享 Node.js 进程，插件自行执行的外部文件写入需要自行处理。项目插件将文件访问放在命令执行阶段，注册只创建对象与登记能力。

## 6　验证过程与结果

### 6.1　回放输入与输出

从完整克隆执行 `npm ci` 和 `npm run verify`。基线脚本 [final-baseline.mjs](../scripts/final-baseline.mjs) 将 `final` 的源码和编译配置从 Git 取到临时目录，再编译并回放。当前版本的[基线测试](../tests/Golden.test.ts)与[双装配测试](../tests/Assembly.test.ts)直接比较字节，包括提示符、树线、空格和末尾换行。`.txt` 只存输入命令，`.expected.stdout` 和 `.expected.svg` 分别存终端与文件结果。

| 输入 | 对照方式 | 实测结果 |
| --- | --- | --- |
| [基础会话](transcript/cli-1.txt) 和 [other.svg](transcript/other.svg) | `final`、`--no-plugins`、[空配置](transcript/empty.config.json) | [终端 1,220 字节](transcript/cli-1.expected.stdout)，[demo.svg 413 字节](transcript/demo.expected.svg)，三者相同 |
| [帮助](transcript/help.txt) 与 [关闭扩展](transcript/optional-off.txt) | 同上 | [帮助 1,902 字节](transcript/help.expected.stdout)，[关闭扩展 225 字节](transcript/optional-off.expected.stdout)，三者相同 |
| [基础会话](transcript/cli-1.txt) | A、B 各装入五个插件 | [1,232 字节](transcript/cli-1-enabled.expected.stdout)，两者相同。未保存的树行带星号 |
| [流程图版本 B](transcript/cli-box.txt) | A、B 各装入五个插件 | [917 字节](transcript/cli-box.expected.stdout)，两者相同。[保存文件](transcript/flowchart-box.expected.svg)含 8 个元素，共 601 字节 |
| 同一流程图 | [仅 box 和类型标签](transcript/box.config.json) | [899 字节](transcript/box-plain.expected.stdout)。节点 2 的位置与标题已撤销，矩形保留 `#f5a623` |
| [统计与目录](transcript/cli-plugins.txt) | A、B 在同一固定工作目录运行 | [1,163 字节](transcript/cli-plugins.expected.stdout)，两者相同。初始化前、撤销后和重做后的目录列表一致 |

目录测试预建 `docs/`、`plugins/`、`.env.example`、`demo.svg`、`package.json` 和 `docs/nested.txt`。输出由父进程在内存中收集，每次回放后核对目录项。下面是三次 `dir` 共有的结果。

```text
[DIR]  docs
[DIR]  plugins
[FILE]  .env.example
[FILE]  demo.svg
[FILE]  package.json
```

流程图使用 Phase 1 渲染器的紧凑间距，连线保留 `stroke=black`。保存后把标题改为 B，变化只沿标题的祖先路径标记。以下片段来自[编辑、撤销、重做和读回测试](../tests/Assembly.test.ts)。紧接着执行 `undo`，四行星号同时消失，`redo` 后与下列内容相同。

```text
svg (800x600) *
└── g#frame *
    └── g#a (box) *
        ├── rect#a-rect x=5 y=10 w=80 h=40 fill=#4a90d9
        └── text#a-label (25,35) "B" *
```

### 独立测试

首次执行 `npm test` 完成编译。随后任选一行即可单测一个插件。五个独立文件合计 14 项。`BoxPlugin` 使用[部件替身](../tests/support/PartStub.ts)，完整读写、撤销及结构保护由 [BoxRoundtrip](../tests/BoxRoundtrip.test.ts) 另行验证。

```sh
node --test .test-dist/tests/StatsPlugin.test.js
node --test .test-dist/tests/DirPlugin.test.js
node --test .test-dist/tests/BoxPlugin.test.js
node --test .test-dist/tests/StarPlugin.test.js
node --test .test-dist/tests/BoxLabelPlugin.test.js
```

### 6.2　按 Git 历史核验接入范围

`final` 指向 Phase 1 提交 `0489492f91de`。重构先完成四个接口、内置实现迁移和加载器。框架节点首次生成指标，172 项测试通过。随后 `demo/code` 和 `demo/config` 从这一节点分别接入同样的五个插件。两条分支各自编译后，基础会话、流程图、统计目录和全插件帮助的输出逐字节一致。最终合并保留两个父节点，`p2` 指向报告与验证材料齐备的版本。

| 两侧接入顺序 | 新增插件目录 | 两侧同时新增的测试 | 各分支该节点通过数 |
| --- | --- | --- | ---: |
| 1 | `plugins/command-stats` | [StatsPlugin](../tests/StatsPlugin.test.ts) | 176 |
| 2 | `plugins/command-dir` | [DirPlugin](../tests/DirPlugin.test.ts) | 180 |
| 3 | `plugins/shape-box` | [BoxPlugin](../tests/BoxPlugin.test.ts)、[BoxRoundtrip](../tests/BoxRoundtrip.test.ts)、[PartStub](../tests/support/PartStub.ts) | 188 |
| 4 | `plugins/tree-star` | [StarPlugin](../tests/StarPlugin.test.ts) | 192 |
| 5 | `plugins/tree-box` | [BoxLabelPlugin](../tests/BoxLabelPlugin.test.ts) | 193 |

每次接入还在新包内加入该包的 `package.json` 清单。方式 A 的唯一既有运行文件变更是 `src/host/compose.ts`，方式 B 仅改 `plugins.config.json`。十次接入均保持根 `package.json`、锁文件、加载器、内核与已有插件原样。`import-meta-resolve` 在框架阶段统一引入，解决配置文件目录下 ESM 包名解析。合并后新增会话对比、查询隔离、历史核查脚本及 npm 验证入口，业务代码与合并节点一致。

[check-history.mjs](../scripts/check-history.mjs) 从合并节点找到两个父提交与共同起点。它检查父版本中受保护路径实际存在、新插件此前缺席、接入后两侧插件目录的 Git 树完全相同，再检查文件白名单和排除新包后的差异。以下命令可单独复核第三次接入的 box。`git ls-tree` 应列出已有目录，最后一次差异查询应为空。

```sh
npm run verify:history
M=$(git rev-list --first-parent --merges -1 final..p2)
for side in 1 2
do
  C=$(git rev-parse "$M^$side~2")
  git diff --name-status "$C^" "$C"
  git ls-tree "$C^" -- src/core src/domain src/cli src/host/loader plugins/command-stats plugins/command-dir
  git diff --name-status "$C^" "$C" -- src/core src/api src/cli src/builtins src/domain src/application src/infrastructure src/bootstrap src/host/loader plugins ':(exclude)plugins/shape-box/**'
done
git grep -nE 'import|require|switch' p2 -- src/host/loader
```

人工复核 [loader](../src/host/loader/) 的导入可见，入口由配置和 Node 模块规则解析，动态导入使用解析结果。代码装配所需的五处明确导入都在 [compose.ts](../src/host/compose.ts)。

### 6.3　规模与圈复杂度

`npm run metrics` 运行 [metrics.mjs](../scripts/metrics.mjs)，从 `final` 和 `p2` 的 Git 树读取运行时 TypeScript 源码。每条记录包含路径、职责、导出项、Git blob、物理行数和圈复杂度。以下结果取自自动生成的[汇总](../docs/metrics/summary.json)，可逐项对应[文件清单](../docs/metrics/files.json)。

| 分类 | 文件数 final → p2 | 物理行数 final → p2 | 行数增量 | 圈复杂度 final → p2 | 复杂度增量 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 内核 | 60 → 43 | 2,016 → 2,004 | −12 | 545 → 564 | +19 |
| 装配处 | 2 → 6 | 71 → 209 | +138 | 2 → 85 | +83 |
| 插件 | 0 → 47 | 0 → 843 | +843 | 0 → 195 | +195 |
| **合计** | **62 → 96** | **2,087 → 3,056** | **+969** | **547 → 844** | **+297** |

`src/bootstrap` 和 `src/host` 归装配处，`src/builtins` 和 `plugins` 归插件，其余 `src` 运行源码归内核。物理行含注释和空行。度量脚本通过 TypeScript AST 对有函数体的函数、方法和访问器各计 1，再对条件、循环、非默认 case、catch、短路表达式和对应赋值逐项加 1。排除声明文件、测试、依赖、构建产物和度量脚本。VS Code 扩展单列在第 7 节。

插件层的 843 行包含从旧目录迁出的内置实现。用同一脚本比较框架节点与 `p2`，内核均为 2,004 行、复杂度 564。五个插件实际增加 312 行插件代码和 10 行组合根代码。重构的主要成本来自注册、校验与加载失败处理，后续新增功能的修改范围则集中在各自的插件包。

## 7　VS Code 扩展实践与演示

阶段一的 [SVG Badge & Outline 源码及安装步骤](https://github.com/wanjiu09/advanced-software-technology-lab2-vscode)单独维护。扩展运行源码共 5 个 TypeScript 文件，包含入口、两个提供者、解析器和元素模型。解析测试 9 项通过，扩展开发宿主验证了文件标记、定位、未保存编辑及异常恢复。

在扩展工程执行 `npm ci`，用 VS Code 打开工程并按 F5，随后在开发宿主中打开 [examples](https://github.com/wanjiu09/advanced-software-technology-lab2-vscode/tree/main/examples)。开发前的[原生大纲观察](images/vscode/before.jpg)显示，按 XML 文本方式打开示例时，宿主已有大纲视图，但缺少这份 SVG 的符号。

### A.1　文件标记

[extension.activate](https://github.com/wanjiu09/advanced-software-technology-lab2-vscode/blob/main/src/extension.ts) 调用 `window.registerFileDecorationProvider` 和 `languages.registerDocumentSymbolProvider`，把释放句柄交给 `context.subscriptions`。宿主决定何时回调、绘制条目和刷新视图。文件提供者按 URI 后缀和 `workspace.fs.stat` 的文件类型过滤，仅给实际 SVG 文件返回徽标 `[]`。同后缀目录 `archive.svg` 和普通文本文件保持原样。自动化验证还比较了操作前后的文件名称与字节。

![资源管理器中 example.svg 显示方括号，archive.svg 目录保持原样](images/vscode/badge.jpg)

### A.2　大纲与异常恢复

`SvgDocumentSymbolProvider` 从当前缓冲区取文本，由 `SvgOutlineParser` 构造 `SvgElement` 树，再转换为原生 `DocumentSymbol[]`。`range` 覆盖整个元素，`selectionRange` 指向开始标签名。示例保留根、嵌套组及两个匿名 text。点击 `rect#start` 时，光标到达第 3 行第 6 列。

![八个大纲节点与矩形源码定位](images/vscode/outline.jpg)

把 `start` 改为 `ready` 后，[未保存的改名](images/vscode/edited.jpg)立即出现在大纲里。删除第 10 行的外层结束标签后，符号暂时清空。撤销删除后八个节点恢复，点击 `circle#end` 可到达第 7 行第 8 列。

| XML 尚未闭合 | 修复后继续定位 |
| --- | --- |
| ![缺结束标签时大纲清空](images/vscode/incomplete.jpg) | ![恢复八个节点并定位圆形](images/vscode/recovered.jpg) |

### A.3　模式与复用

经典 Decorator 与被包装对象实现同一接口，并在转发前后附加行为。这里的文件提供者只实现 `FileDecorationProvider`，宿主把它的返回值与已有文件条目组合。提供者将文件元数据转换为装饰信息，符合 Adapter 的职责划分。大纲提供者还把独立解析器的树转换为宿主要求的符号和范围，点击跳转由 VS Code 处理。

Phase 1 的 `SvgCodec.decode` 面向可编辑模型，会为匿名节点补 id，并拒绝编辑器尚未支持的 path。大纲要保留原始名称、任意元素和源码位置。旧 `ShapeView` 缺少源码范围，`TreeNode.descendants()` 提供平铺遍历。扩展沿用只读投影和按子节点顺序遍历的思路，单独保存源文本偏移与嵌套关系，便于编辑期间重新解析和定位。

## 8　AI 建议的检查与修正

| 检查对象 | 验证中观察到的问题 | 修正及回归证据 |
| --- | --- | --- |
| 沿用原有会话断言 | [原验收测试](../tests/AssignmentAcceptance.test.ts)会移除提示符并压缩空格，树行间距变化也可能通过 | 保留语义测试，增加整个标准输出与 SVG 文件的字节比较，使用 `final` 重新编译验证基线 |
| 只在登记时查重 | 注册对象可在返回后改名，异步激活也可能在同一名称上同时通过初检 | 固定登记名称，发布前复查已占用集合。[并发与改名用例](../tests/PluginRegistry.test.ts)核对保留名与冲突后的有效注册项 |
| 按模块错误类型统一归类 | 删除入口文件和删除入口内部依赖都会触发模块加载错误，最初代码装配把入口缺失也归为激活失败 | 两条路径共用入口文件检查。对缺失依赖保留插件名及加载原因，再装入有效命令验证启动可继续。[故障测试](../tests/Loader.test.ts) |
| 目录结果直接写工作目录日志 | `dir` 会列出日志本身，两次执行的目录内容随采集行为改变 | 父进程在内存里接收输出，两次运行前后检查目录内容，使用同一个固定临时目录做[装配对照](../tests/Assembly.test.ts) |

## 9　结论

从 `final` 的 146 项测试到 `p2` 的 205 项测试，原有编辑、文件和历史行为通过了回归验证。关闭扩展时，旧会话、帮助与保存文件保留原始字节。开启扩展后，两种装配可以使用同一组实现，单个插件失败仍可继续编辑。框架节点之后的十次接入中，既有内核、加载器和已接入插件的差异均为空。这是本次重构对开闭原则的直接验证。
