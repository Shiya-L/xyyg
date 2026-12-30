# 一高项目协作说明

修改校园三维场景时，先读项目技能 [.agents/skills/xinye-campus-threejs/SKILL.md](.agents/skills/xinye-campus-threejs/SKILL.md)。它决定何时查看内置的 Three.js 建模、材质、贴图、照明或性能资料。只取与当前任务相关的章节，不必全读。

- 校园位置、布局和外观先看用户提供的实拍与 [照片定位笔记](照片定位笔记.md)。未定位的楼或入口不要按同类照片猜位置。
- 保持现有 Three.js/WebGL 和可离线打开的单文件成品。更新场景后跑 `npm test` 和 `npm run build`，用现有成品入口验证改动。只改说明或技能时，不重建，不动成品。
- 只改用户要求的项目范围；不要顺手打包、发布、修改服务器或安装全局依赖。

## 模块边界

- `src/movement.js`：地面步进与速度（`stepWalker`、`groundPace`）。
- `src/flight.js`：飞行高度与起飞条件（`flightFloor`）。
- `src/input.js`：键盘状态与轴向查询。
- `src/areas.js`：基于几何的区域判断（`isIndoor`、`isOpenArea`），优先于导航 index。
- `src/vec-pool.js`：热路径临时向量复用。

## 移动与飞行规则

- 室内教室减速由 `groundPace` / `seatRoomAt` 判定，不依赖导航 `index`。
- 走廊、楼间通道、广场保持全速（含疾跑）。
- 飞行高度计算见 `src/flight.js`。

## 修改后验证

1. `npm test`
2. 涉及场景时 `npm run build`，用成品 HTML 实际走相关路线。
3. 速度或区域相关改动额外跑：
   - `node check-indoor-speed.mjs`
   - `node check-movement.mjs`
   - `node check-areas.mjs`
