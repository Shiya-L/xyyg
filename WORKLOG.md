# xyyg 改动与任务清单

记录已完成和待做的改动。所有代码改动均在独立分支上进行，`main` 不直接修改。

## 已完成

### 1. 修复 1/2 号楼之间疾跑失效
- **问题**：导航 `index === 10 || index === 11` 被错误用于减速。
- **处理**：改为只在室内教室减速。
- **状态**：已合入 `main`。

### 2. 室内减速与导航 index 解耦
- **分支**：`improve/movement-and-maintainability`
- **PR**：[#3](https://github.com/Shiya-L/xyyg/pull/3)
- **内容**：用 `seatRoomAt` 判断室内；新增回归测试；更新说明。

### 3. 抽出移动辅助函数
- **分支**：`refactor/extract-movement`
- **PR**：[#4](https://github.com/Shiya-L/xyyg/pull/4)
- **内容**：新建 `src/movement.js`，导出 `stepWalker` / `groundPace`。

### 4. 飞行辅助与补充测试
- **分支**：`improve/batch-movement-flight-tests`
- **内容**：新建 `src/flight.js`；新增 `check-movement.mjs`；更新测试脚本和说明。

## 大型任务（本轮执行）

| # | 任务 | 目标 | 分支 | 状态 |
|---|------|------|------|------|
| A | 抽出输入处理 | 把键盘/触屏/滚轮逻辑从 `main.js` 独立 | `refactor/input` | 进行中 |
| B | 强化飞行模块 | 完善 `flight.js`，减少 `main.js` 对飞行细节的耦合 | `refactor/flight` | 待做 |
| C | 热路径减分配 | 减少每帧 `new Vector3` / 临时对象 | `perf/hotpath` | 待做 |
| D | 区域判定强化 | 减少对 `nearestPlace` index 的硬编码依赖 | `improve/areas` | 待做 |
| E | 补全回归测试 | 覆盖飞行、跳跃、坐下等关键路径 | `test/coverage` | 待做 |
| F | 协作文档补全 | 把验证步骤和模块边界写进 `AGENTS.md` | `docs/agents` | 待做 |

## 验证建议

每个分支合并前：
1. 查看 PR diff。
2. 本地跑 `npm test`。
3. 实际走相关路线确认行为。

---

*最后更新：2026-12-30*
