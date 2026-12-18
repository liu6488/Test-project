# 主题式自我测评应用（theme-assessment）

一个**纯前端、开源、链接驱动**的主题式自我测评 Web 应用。用户通过带 `theme` 参数的链接进入，应用按维度分层随机抽题、统一 5 点量表作答，前端规则计分并生成结构化报告。第一版内置 `career`（职业方向）与 `city`（城市适配）两个主题，不接 AI、不需要后端、可部署在 GitHub Pages。

> 结果仅用于自我探索与决策参考，不构成心理诊断、职业录用依据、医疗建议或人生决策结论。

---

## 快速开始

```bash
npm install
npm run dev
```

打开浏览器访问带主题参数的地址，例如：

- `http://localhost:5173/?theme=career`
- `http://localhost:5173/?theme=city`
- 指定种子以复现题目：`http://localhost:5173/?theme=career&seed=20261218`
- 调试模式（显示题库降级警告）：追加 `&debug=1`

访问不带 `theme` 的根地址会显示错误页，**不会**展示主题列表，也不会猜测用户想测哪个主题。

## 命令

| 命令 | 作用 |
|---|---|
| `npm run dev` | 本地开发服务器 |
| `npm run typecheck` | TypeScript 严格类型检查 |
| `npm test` | 运行 20 项稳定性测试（Vitest） |
| `npm run build` | 类型检查 + 生产构建，输出到 `dist/` |
| `npm run preview` | 本地预览构建产物 |

## 目录结构

```text
.
├── .github/workflows/deploy.yml      # GitHub Pages 自动部署
├── public/
│   ├── favicon.svg
│   └── data/themes/
│       ├── index.json                # 主题注册表
│       ├── career.json               # 职业主题配置
│       ├── career.questions.json     # 职业题库（60 题 / 6 维度）
│       ├── city.json                 # 城市主题配置
│       └── city.questions.json       # 城市题库（40 题 / 5 维度）
├── src/
│   ├── components/                   # IntroView / QuestionView / ReportView / ui
│   ├── services/                     # 纯函数服务层，可单测
│   │   ├── seededRandom.ts           # Mulberry32 + FNV-1a
│   │   ├── questionGenerator.ts      # 分层抽题 + 最大余数法 + 降级
│   │   ├── scoring.ts                # 反向计分 + 维度加权 + 方向匹配
│   │   ├── reportBuilder.ts          # 规则报告构建
│   │   ├── themeLoader.ts            # 静态 JSON 加载与校验
│   │   └── storage.ts                # localStorage 封装
│   ├── services/stability.test.ts    # PRD 6.8 七类稳定性测试
│   ├── utils/motion.ts               # Apple 弹簧参数 -> Motion 映射
│   ├── types.ts                      # 领域模型
│   ├── App.tsx                       # 状态机与页面编排
│   ├── main.tsx
│   └── styles.css
├── PRIVACY.md                        # 隐私说明
├── LICENSE                           # MIT
└── vite.config.ts                    # base: './' 兼容 Pages 子路径
```

## URL 参数

| 参数 | 示例 | 说明 |
|---|---|---|
| `theme` | `career` | 必填，主题 ID（kebab-case） |
| `seed` | `20261218` | 可选，非负整数；相同 theme+seed 题目与顺序完全一致 |
| `debug` | `1` | 可选，显示题库降级警告 |

## 评分规则（可复现）

- 反向题：`最终分 = 6 − 原始分`。
- 维度分：`Σ(题目最终分 × 题目权重) ÷ Σ(题目权重)`；百分制 `(平均分 − 1) ÷ 4 × 100`。
- 倾向等级：1.00–1.80 偏低 / 1.81–2.60 中等偏低 / 2.61–3.40 中等 / 3.41–4.20 中等偏高 / 4.21–5.00 偏高。
- 方向匹配：`Σ(维度百分制分 × 方向权重) ÷ Σ(方向权重)`，输出多个候选方向并按匹配度排序。
- 提交时只用题目快照计分，不重新抽题；报告记录主题/题库/评分规则版本。

## 稳定性测试（真实运行结果）

`npm test`：**20 / 20 通过**。覆盖 PRD 6.8 的七类场景：

| 场景 | 验证内容 |
|---|---|
| 同种子复现 | 相同 theme+seed 题目集合与顺序完全一致 |
| 不同种子 | 题目或顺序存在差异 |
| 维度覆盖 | 每主题每轮抽题覆盖全部维度且每维度 ≥4 题 |
| 同答案稳定性 | 4 组不同种子下核心分数与最高方向完全一致 |
| 边界答案 | 全 1 / 全 3 / 全 5 / 随机作答均不崩溃 |
| 反向题 | `6 − 原始分` 与极端作答方向正确 |
| 题库不足 | 维度不足自动调剂、总量不足降级并留下警告、脏数据过滤 |

## 交互与动效

弹簧参数遵循 Apple 官方发布值并经交叉核对：移动/重定位阻尼比 1.0 / 响应 0.4s；抽屉 sheet 阻尼比 0.8 / 响应 0.3s。换算为 Motion 弹簧：`ω = 2π / response`，`stiffness = ω²`，`damping = 2ζω`（质量 1）。同时实现按下即反馈、手势速度移交、橡皮筋越界、动量投射，以及 `prefers-reduced-motion` 下的交叉淡入降级。

## GitHub Pages 部署

1. 把仓库推到 GitHub 公开仓库（建议仓库名 `theme-assessment`）。
2. 进入 **Settings → Pages → Build and deployment**，Source 选择 **GitHub Actions**。
3. 推送 `main` 分支后，`.github/workflows/deploy.yml` 会自动执行 `npm ci → npm test → npm run build → 部署 dist`。
4. 访问 `https://<用户名>.github.io/<仓库名>/?theme=career`。

`vite.config.ts` 使用 `base: './'` 相对路径，因此在仓库子路径下 JS/CSS/JSON 均能正确加载，刷新页面 query 参数不会丢失。

## 隐私与免责声明

详见 [PRIVACY.md](./PRIVACY.md)。所有数据只保存在本机浏览器 localStorage，可随时在"历史记录"中删除；第一版不接入 AI，不向外部发送任何作答数据。
