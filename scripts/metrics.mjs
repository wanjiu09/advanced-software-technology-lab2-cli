import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import ts from 'typescript';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
const layers = ['core', 'composition', 'plugins', 'total'];
const fields = ['files', 'lines', 'complexity'];

function layer(path) {
  if (/^src\/(bootstrap|host)\//u.test(path)) return 'composition';
  if (/^(src\/builtins|plugins)\//u.test(path)) return 'plugins';
  return 'core';
}

// The same naming rules describe both revisions. Numbers always come from the Git blobs.
const roles = {
  Editor: '定义内置编辑命令与只读显示接口', UndoableCommand: '定义可撤销的编辑操作',
  main: '连接标准输入输出并启动 CLI', CliApplication: '组装会话、存储和命令分发',
  compose: '按代码声明的顺序装入插件', PluginConfig: '解析并校验插件配置',
  PluginResolver: '解析模块路径和包清单', PluginLoader: '发现插件并处理加载失败',
  Plugin: '定义激活上下文、选项和清单', PluginRegistry: '校验清单并原子发布注册结果',
  Registration: '暂存当前插件的注册项并检查冲突', DuplicateRegistration: '标识注册名冲突',
  ShapeProvider: '定义图形创建与读回契约', AttributeHandler: '定义属性匹配和应用契约',
  TreeDecorator: '定义树行标签和文档保存点契约', Command: '定义可撤销的编辑操作',
  BuiltinCommands: '提供内置命令集合', BuiltinShapes: '提供默认图形集合',
  CommandRegistry: '按名称分发命令并汇总帮助', CliCommand: '定义内置命令及帮助格式',
  CommandTokenizer: '解析命令参数与引号', CommandInterpreter: '调用分发器并统一输出错误',
  Repl: '逐行读取输入并输出提示符和结果', ShapePresenter: '格式化结构树和图形详情',
  ShapeView: '定义只读图形投影', EditorSession: '管理活动文档和编辑会话',
  HistoryManager: '维护撤销、重做和文档屏障', EditCommand: '管理编辑前后快照及失败回滚',
  SvgStorage: '定义 SVG 存档读写接口', SvgFileStorage: '将 SVG 存档读写映射到文件系统',
  SvgCodec: '在 XML 与领域树之间转换', SvgTransform: '解析并应用坐标变换',
  SvgPresentation: '处理样式继承与缩放', DocumentMemento: '保存并恢复文档快照',
  Geometry: '校验和变换几何参数', GeometricShape: '复用叶子图形的几何操作',
  Group: '对分组子树执行组合操作', HierarchyEditor: '调整分组、父子归属和绘制次序',
  Shape: '封装图形身份与公共属性', ShapeDefinition: '将命令参数映射到图形属性',
  ShapeFactory: '按类型构造图形', SvgDocument: '管理画布和图形查找',
  TreeNode: '维护父子关系并约束子树标识',
  Circle: '定义圆心与半径', Ellipse: '定义椭圆中心和两个半径', Line: '定义线段两端坐标',
  Rect: '定义矩形位置与尺寸', Text: '定义文本位置和内容',
  DirectoryReader: '定义工作目录和直接子项的访问接口',
  NodeDirectoryReader: '从 Node 文件系统适配出目录项并过滤特殊文件',
  ShapeStatistics: '遍历子树，按类型累计叶子并统计容器',
};

function describe(source) {
  const path = source.fileName;
  const stem = basename(path, '.ts');
  const symbols = [];
  const operations = new Set();
  for (const stmt of source.statements) {
    if (ts.isExportDeclaration(stmt) && stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
      for (const item of stmt.exportClause.elements) symbols.push(item.getText(source));
    }
    if (!stmt.modifiers?.some(mod => mod.kind === ts.SyntaxKind.ExportKeyword)) continue;
    if (stmt.name) symbols.push(stmt.name.getText(source));
    if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) symbols.push(decl.name.getText(source));
    }
    for (const item of stmt.members ?? []) {
      if (ts.isMethodDeclaration(item) || ts.isMethodSignature(item) || ts.isGetAccessor(item)) {
        if (!item.modifiers?.some(mod => mod.kind === ts.SyntaxKind.PrivateKeyword)) {
          operations.add(item.name.getText(source));
        }
      }
    }
  }
  let responsibility = Object.hasOwn(roles, stem) ? roles[stem] : undefined;
  if (path === 'src/api/Command.ts') responsibility = '定义 CLI 命令和帮助目录契约';
  if (/^.+CliCommand$/u.test(stem) || stem === 'HelpCommand') {
    responsibility = `校验并执行 ${stem.replace(/(?:Cli)?Command$/u, '').toLowerCase()} 命令`;
  }
  if (/^src\/application\/commands\/.+Command\.ts$/u.test(path) && !['EditCommand', 'UndoableCommand'].includes(stem)) {
    responsibility = `实现可撤销的 ${stem.slice(0, -7).toLowerCase()} 操作`;
  }
  if (!responsibility && path.startsWith('plugins/')) {
    const plugin = path.split('/')[1];
    if (stem === 'index') responsibility = `导出 ${plugin} 的激活入口`;
    else if (operations.has('activate')) responsibility = `注册 ${plugin} 的扩展项`;
    else if (operations.has('labels')) responsibility = operations.has('checkpoint')
      ? `对照保存点计算 ${plugin} 的树行标签` : `计算 ${plugin} 的树行标签`;
    else if (operations.has('handles')) responsibility = `匹配并应用 ${plugin} 的属性修改`;
    else if (operations.has('validateStructure')) responsibility = `维护 ${plugin} 的复合结构约束`;
    else if (operations.has('create')) responsibility = `创建和读回 ${plugin} 的图形`;
    else if (operations.has('execute')) responsibility = `执行 ${plugin} 的命令并提供帮助`;
  }
  const provided = operations.size ? [...operations] : symbols;
  return { responsibility: responsibility ?? `实现 ${stem}，提供 ${provided.join('、') || '模块入口'}`, exports: symbols };
}

const K = ts.SyntaxKind;
const branches = new Set([K.IfStatement, K.ConditionalExpression, K.ForStatement, K.ForInStatement,
  K.ForOfStatement, K.DoStatement, K.WhileStatement, K.CaseClause, K.CatchClause]);
const shortCircuit = new Set([K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken,
  K.AmpersandAmpersandEqualsToken, K.BarBarEqualsToken, K.QuestionQuestionEqualsToken]);

function complexity(source) {
  let score = 0;
  const visit = node => {
    if (ts.isFunctionLike(node) && node.body) score++;
    if (branches.has(node.kind) || (ts.isBinaryExpression(node) && shortCircuit.has(node.operatorToken.kind))) score++;
    ts.forEachChild(node, visit);
  };
  visit(source);
  return score;
}

// Git reports byte lengths. Decode each blob only after slicing out its raw bytes.
function readBlobs(entries) {
  const data = execFileSync('git', ['cat-file', '--batch'], {
    input: entries.map(({ blob }) => blob + '\n').join(''), maxBuffer: 32 * 1024 * 1024,
  });
  let offset = 0;
  return entries.map(({ blob }) => {
    const start = data.indexOf(10, offset) + 1;
    const [id, type, size] = data.toString('ascii', offset, start - 1).split(' ');
    if (id !== blob || type !== 'blob') throw new Error(`Cannot read blob ${blob}`);
    offset = start + Number(size) + 1;
    return data.toString('utf8', start, offset - 1);
  });
}

function inventory(ref) {
  const tree = git('rev-parse', '--verify', '--end-of-options', `${ref}^{tree}`).trim();
  const entries = git('ls-tree', '-rz', tree, '--', 'src', 'plugins').split('\0');
  const selected = [];
  for (const record of entries) {
    const match = /^100[0-7]{3} blob ([a-f0-9]+)\t(.+\.ts)$/su.exec(record);
    if (!match) continue;
    const [, blob, path] = match;
    if (/\.(d|test|spec)\.ts$|\/(node_modules|dist|coverage|\.test-dist|tests?|__tests__)\//u.test(path)) continue;
    selected.push({ blob, path });
  }
  if (!selected.some(file => file.path.startsWith('src/'))) throw new Error(`Missing CLI source in ${ref}`);
  const texts = readBlobs(selected);
  return selected.map(({ blob, path }, index) => {
    const text = texts[index];
    const lines = text.split(/\r\n?|\n/u).length - Number(text === '' || /[\r\n]$/u.test(text));
    const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, false, ts.ScriptKind.TS);
    if (source.parseDiagnostics.length) throw new Error(`Cannot parse ${path} in ${ref}`);
    return { path, layer: layer(path), blob, ...describe(source), lines, complexity: complexity(source) };
  });
}

function totals(files) {
  const result = Object.fromEntries(layers.map(key => [key, { files: 0, lines: 0, complexity: 0 }]));
  for (const file of files) {
    for (const key of [file.layer, 'total']) {
      result[key].files++;
      result[key].lines += file.lines;
      result[key].complexity += file.complexity;
    }
  }
  return result;
}

const [base = 'final', target = 'p2'] = process.argv.slice(2);
const files = { before: inventory(base), after: inventory(target) };
const before = totals(files.before);
const after = totals(files.after);
const delta = structuredClone(after);
for (const key of layers) {
  for (const field of fields) delta[key][field] -= before[key][field];
}
const summary = { before, after, delta };
mkdirSync('docs/metrics', { recursive: true });
for (const [name, value] of Object.entries({ summary, files })) {
  writeFileSync(`docs/metrics/${name}.json`, JSON.stringify(value, null, 2) + '\n');
}
console.log(JSON.stringify(summary, null, 2));
