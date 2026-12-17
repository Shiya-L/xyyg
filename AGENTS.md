# 一高项目协作说明

修改校园三维场景时，先读项目技能 [.agents/skills/xinye-campus-threejs/SKILL.md](.agents/skills/xinye-campus-threejs/SKILL.md)。它决定何时查看内置的 Three.js 建模、材质、贴图、照明或性能资料。只取与当前任务相关的章节，不必全读。

- 校园位置、布局和外观先看用户提供的实拍与 [照片定位笔记](照片定位笔记.md)。未定位的楼或入口不要按同类照片猜位置。
- 保持现有 Three.js/WebGL 渲染与 `dist/` 拆包静态资源架构（含 Meshopt/WebP 模型压缩与预烘焙贴图）。更新场景后跑 `npm run build` 和 `npm test`，用本地服务验证改动。只改说明或技能时，不重建。
- 只改用户要求的项目范围；不要顺手打包、发布、修改服务器或安装全局依赖。
