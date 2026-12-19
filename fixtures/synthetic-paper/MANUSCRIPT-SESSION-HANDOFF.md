# Manuscript Session Handoff (Synthetic Demo)

- 目标期刊：Journal of Synthetic Porous Media (Synthetic Benchmark)
- 现行主稿：`01_主稿/manuscript_v3.md` / `01_主稿/manuscript_v3_zh.md`

## Open decisions

1. **Fig. 2 稳态标注样式**：请确认 140 min 后的平台稳态区是保留虚线竖标，还是改为顶部淡灰括号说明。
2. **Table 1 有效数字位**：`Breakthrough Pressure (kPa)` 目前保留 1 位小数，是否需要统一为 2 位有效数字以对齐期刊样刊？
3. **补充材料范围**：是否把 4-体素连通性敏感性测试（3-voxel vs 4-voxel vs 5-voxel）放入 Supplementary Note 1？

## Current author state

- 样本命名体系：统一使用合成代号 `SynCore-A1`、`SynCore-B2`、`SynCore-C3`，不引入真实岩心编号。
- 孔隙度增量口径：摘要与正文统一报告净增量区间 2.4%–5.1%（±0.3%），并与 `Fig02_PorosityTrend.png` 终点一致。
- 光学分辨率边界：明确标注 2.0 µm/pixel 成像精度与 4-voxel 连通阈值，避免超越观测极限的推论。

## Regression guards

- permanently trapped pores / completely isolated throats -> 统一改为 non-percolating throats below the 4-voxel connectivity threshold
- low-permeability chip -> 改为定量引用实测渗透率 46 ± 4 mD 与突破压力 39.2 ± 1.4 kPa
- Fig. 1 三步流程旧图 -> 必须保持四阶段含 4-voxel 连通性质控的新流程图
