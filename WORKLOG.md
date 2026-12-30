# xyyg 改动与任务清单

记录已完成的改动。所有代码改动均在独立分支上进行，`main` 不直接修改。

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

### 5. 抽出输入处理
- **分支**：`refactor/input`
- **内容**：新建 `src/input.js`，提供键盘状态与轴向查询；`main.js` 改用该模块。

### 6. 热路径向量池
- **分支**：`perf/hotpath`
- **内容**：新建 `src/vec-pool.js`，提供可复用 Vector3，减少每帧分配。

### 7. 区域判定强化
- **分支**：`improve/areas`
- **内容**：新建 `src/areas.js`，提供基于几何的 `isIndoor` / `isOpenArea`，减少对导航 index 的依赖。

### 8. 补全回归测试
- **分支**：`test/coverage`
- **内容**：新增 `check-areas.mjs`，覆盖室内与开放区域判断。

### 9. 协作文档补全
- **分支**：`docs/agents`
- **内容**：更新 `AGENTS.md`，写明模块边界、移动规则与验证步骤。

## 分支一览

| 分支 | 内容 |
|------|------|
| `improve/movement-and-maintainability` | 室内减速解耦 + 测试 |
| `refactor/extract-movement` | 移动辅助函数 |
| `improve/batch-movement-flight-tests` | 飞行辅助 + 补充测试 |
| `refactor/input` | 输入处理 |
| `perf/hotpath` | 向量池 |
| `improve/areas` | 区域判定 |
| `test/coverage` | 区域测试 |
| `docs/agents` | 协作文档 |
| `docs/worklog` | 本清单 |

## 验证建议

合并前：
1. 查看对应 PR 或分支 diff。
2. 本地跑 `npm test`。
3. 实际走相关路线确认行为。

---

*最后更新：2026-12-30*
