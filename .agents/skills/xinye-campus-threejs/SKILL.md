---
name: xinye-campus-threejs
description: "Use when editing or reviewing the 一高 campus walkthrough: reference-photo reconstruction, buildings, classroom props, paths or fences, surface appearance, lighting, and WebGL performance. Skip for deployment, packaging, and UI-only changes."
---

# 一高 Three.js 建模

先明确要改的是「像不像实物」「能不能走过去」还是「跑得是否流畅」。从下表选一份主参考，只有另一类问题确实涉及才再读第二份；优先看相关章节，而不是逐份通读。

| 任务 | 按需读取 |
| --- | --- |
| 门洞、台阶、讲桌、扶手、围网、重复窗格 | [geometry](references/upstream/threejs-geometry.md)：形状、BufferGeometry、InstancedMesh。先定轮廓、位置、尺度、净宽，后加细节。 |
| 玻璃、砖墙、跑道或面材看起来不对 | [materials](references/upstream/threejs-materials.md)：用现有材质解决；若问题是贴图比例、锯齿、闪烁或色差，再看 [textures](references/upstream/threejs-textures.md) 的 CanvasTexture、色彩空间和过滤章节。 |
| 建筑发灰、阴影漂浮、室内太暗或转时段不自然 | [lighting](references/upstream/threejs-lighting.md)：先查 `src/light.js` 与现有烘焙/接触阴影，不为每扇窗加实时灯。 |
| 航拍掉帧、走路卡顿、内存压力 | [performance](references/upstream/threejs-performance.md)：先在同浏览器、分辨率和路线测帧时间与 `renderer.info.render` 的绘制调用、三角面；再选复用材质、实例化、分区或远处降细节。没测就不报提升百分比。 |

上游版本比项目 Three.js 更新。示例仅供参考：用前核对本地包版本与 API，保留 WebGL、现有离线入口和依赖。不要照搬 WebGPU、TSL、CDN 或陌生脚本；不用升级库来解决外观问题。

## 场景验收

1. 先读项目根目录的 `照片定位笔记.md` 和相关用户图。以同一视角核对轮廓、数量和相对位置。区分照片可见与尺寸推定；地图位置不确定就不放，不把原图本身打进网页。
2. 先处理用户能看出差别的局部。建筑见 `src/buildings.js`，道路和碰撞见 `src/campus.js`，操场见 `src/sports.js` 与 `src/field-access.js`，19 班见 `src/class19.js` 与 `src/classroom.js`。涉及入口、台阶、围网时一并核验可视模型、步行碰撞以及有影响的小地图/飞行高度；不能只把贴图改漂亮。
3. 改完运行 `npm test`、`npm run build`。用成品 HTML 验证用户的真实操作；外观用同视角对照，通行则实际走一次，有飞行影响再验飞行。
