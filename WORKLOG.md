# xyyg 改动与任务清单

记录已完成的改动。所有代码改动均在独立分支上进行，`main` 不直接修改。

## 已完成

### 基础修复与重构
- 修复 1/2 号楼之间疾跑失效（已合入 main）
- 室内减速与导航 index 解耦（`improve/movement-and-maintainability` / PR #3）
- 抽出移动辅助函数（`refactor/extract-movement` / PR #4）
- 飞行辅助与补充测试（`improve/batch-movement-flight-tests`）
- 抽出输入处理（`refactor/input` / PR #5）
- 热路径向量池（`perf/hotpath` / PR #6）
- 区域判定强化（`improve/areas` / PR #7）
- 补全回归测试（`test/coverage` / PR #8）
- 协作文档补全（`docs/agents` / PR #9）

### 拓展功能
- 书签位置（`feat/bookmarks` / PR #10）
  - `src/bookmarks.js`：localStorage 保存/读取收藏位置
- 俯视小地图（`feat/minimap` / PR #11）
  - `src/minimap.js`：右下角显示当前位置与朝向
- 截图分享（`feat/screenshot` / PR #12）
  - `src/screenshot.js`：截取 canvas 并下载或分享

## 分支一览

| 分支 | 内容 | PR |
|------|------|-----|
| `improve/movement-and-maintainability` | 室内减速解耦 | #3 |
| `refactor/extract-movement` | 移动辅助 | #4 |
| `refactor/input` | 输入处理 | #5 |
| `perf/hotpath` | 向量池 | #6 |
| `improve/areas` | 区域判定 | #7 |
| `test/coverage` | 区域测试 | #8 |
| `docs/agents` | 协作文档 | #9 |
| `feat/bookmarks` | 书签位置 | #10 |
| `feat/minimap` | 小地图 | #11 |
| `feat/screenshot` | 截图分享 | #12 |
| `docs/worklog` | 本清单 | — |

## 验证建议

合并前：
1. 查看对应 PR diff。
2. 本地跑 `npm test`。
3. 实际走相关路线确认行为。

---

*最后更新：2026-12-30*
