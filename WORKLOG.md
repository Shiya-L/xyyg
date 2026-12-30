# xyyg 已完成改动清单

记录已在分支上完成、等待合并的改动。`main` 未直接修改。

## 已完成

### 1. 修复 1/2 号楼之间疾跑失效
- **问题**：导航 `index === 10 || index === 11` 被错误地用于减速，导致楼间通道也被降速。
- **处理**：改为只在室内教室减速，通道恢复全速。
- **位置**：`src/main.js` 速度计算处。
- **状态**：已合入 `main`（早期修复）。

### 2. 室内减速与导航 index 解耦
- **分支**：`improve/movement-and-maintainability`
- **PR**：[#3](https://github.com/Shiya-L/xyyg/pull/3)
- **内容**：
  - 用 `seatRoomAt` 判断是否在教室内部，不再硬编码导航区域编号。
  - 新增 `check-indoor-speed.mjs` 回归测试。
  - 更新 `AGENTS.md` 说明移动规则。
- **效果**：1/2 号楼之间通道疾跑正常；室内教室仍减速。

### 3. 抽出移动辅助函数
- **分支**：`refactor/extract-movement`
- **PR**：[#4](https://github.com/Shiya-L/xyyg/pull/4)
- **内容**：
  - 新建 `src/movement.js`，导出 `stepWalker` 和 `groundPace`。
  - `main.js` 改用 `groundPace` 计算室内/室外速度。
- **效果**：速度逻辑集中，后续改动不容易再和 UI/相机混在一起。

### 4. 飞行辅助与补充测试（进行中，已停止）
- **分支**：`improve/batch-movement-flight-tests`
- **内容**（已推送，未开 PR）：
  - 新建 `src/flight.js`，抽出 `flightFloor` 计算。
  - 新增 `check-movement.mjs` 测试室内/走廊速度。
  - 更新 `package.json` 和 `AGENTS.md`。
- **状态**：用户确认前已停止继续推进。

## 待确认后再做

| 任务 | 目标 | 建议分支 |
|------|------|----------|
| 强化区域判定 | 减少对 `nearestPlace` index 的依赖 | `improve/areas` |
| 热路径小优化 | 减少每帧临时对象分配 | `perf/hotpath` |
| 更多回归测试 | 覆盖飞行高度、跳跃、坐下 | `test/coverage` |
| 文档补全 | 把验证步骤写进协作说明 | `docs/agents` |

## 验证建议

合并前建议：
1. 查看对应 PR 的 diff。
2. 本地跑 `npm test`。
3. 实际走一遍相关路线（楼间通道疾跑、室内减速、飞行）。

---

*最后更新：2026-12-30*
