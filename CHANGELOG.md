## 深度版 v2

首屏改成选型仪表盘：4 张实时指标卡、多条折线的得分图、两套权重和两套排名都在一屏里。

方案 A 和方案 B 同时算排名，自动标出换位的供应商和换位主因；价格、交期、质量、服务都能单独设必达线，没过线的标红，总分第一也不建议直接选为首选。

排名和换位原因可以导出 Excel 和 CSV；方案存成 JSON 后断网也能原样还原；评估单打印成一页白底 A4。原来的单套评分页保留在 `classic.html`。

## Deep version v2

The first screen is now a selection dashboard: four live figures, a multi-line score chart, two weight plans and two rankings on one screen.

Plan A and Plan B are ranked at the same time, with every supplier that changed place and the main cause. Price, delivery, quality and service can each have a floor; a supplier below one is marked red and is not advised as first choice, even with the top total.

Rankings and causes export to Excel and CSV, a plan saved as JSON restores exactly without a network, and the evaluation sheet prints on one white A4 page. The single-plan page is kept as `classic.html`.

# 1.1.0

## 简体中文

改走明净白瓷界面：左侧磨砂导航、白色轻阴影卡片、皇家蓝主交互，3D 熊猫自然融入顶部指标卡。

计算层新增 supplierAnalysis 和 normalizeWeights：单项低于及格线（默认 60）标记预警，单项不高于红警线（默认 50）标红，绝不被高总分掩盖；新增第一名领先第二名的分差和并列提示。

新增权重合计实时徽标、一键自动配平到 100%，以及质量优先、成本优先、交期优先三套权重策略。

评分表补齐价格、质量、交期、服务四列；编辑不再清空结果，改为实时重算；演示数据标记在编辑后自动隐藏；新增 3 套行业预设、一步撤销、一键复制评估结论和 A4 白底打印。

## English

Rebuilt as a clean porcelain interface: frosted left navigation, white soft-shadow cards, royal blue primary actions, and the 3D panda sitting naturally on the top KPI card.

The maths adds supplierAnalysis and normalizeWeights. Any dimension below the floor (60 by default) raises a warning and any dimension at or below the critical line (50 by default) is marked red, never hidden by a high total. The lead margin over the runner-up and a tie warning are added.

A live weight-total badge, one-click auto-normalize to 100% and three weight strategies (quality first, cost first, delivery first) are added.

The score table now shows all four dimensions. Editing no longer wipes the results; it recalculates live. The demo badge hides as soon as you edit. Three industry presets, a one-step undo, a one-click selection memo and A4 white-paper printing are added.

Project: Supplier score comparison.

# 1.0.5

Version 1.0.5 fixes year-end date handling.

Starting with version 1.0.5, the tool is free for personal and non-commercial use. Commercial use requires a separate written license. Contact [tianchaodaxing@gmail.com](mailto:tianchaodaxing@gmail.com).

Version 1.0.4 and earlier releases retain their original MIT license.
