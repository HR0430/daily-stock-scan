# 易经市场体制 & 事件驱动

## 易经市场体制 (iching-market-regime.js)

### 原理
用梅花易数将当日市场状态编码为六十四卦，每卦对应特定的市场阶段和风险偏好。

### 核心函数
```javascript
const regime = await getMarketRegime();
// regime.hexagram     — "☶☳ 雷山小过"
// regime.regime       — "养精蓄锐"
// regime.riskLevel    — "strict" | "moderate" | "relaxed"
// regime.maxPositionPct — 单票最大仓位百分比
// regime.weightOffsets — 各路径权重偏移 { F_limitup: +0.10, A_lhb: -0.05 }
// regime.interpretation — 卦象解读
```

### 主要卦象速查

| 卦象 | 市场阶段 | 仓位上限 | 风控 | F路径偏移 |
|------|---------|---------|------|----------|
| ☰☰ 乾为天 | 强势突破 | 100% | relaxed | +0.10 |
| ☷☷ 坤为地 | 筑底蓄力 | 100% | relaxed | -0.05 |
| ☵☲ 水火既济 | 趋势延续 | 100% | moderate | +0.05 |
| ☲☵ 火水未济 | 震荡分化 | 70% | strict | -0.05 |
| ☶☳ 雷山小过 | 养精蓄锐 | 70% | strict | -0.05 |
| ☳☶ 山雷颐 | 等待时机 | 50% | strict | -0.10 |

### 权重偏移机制
易经体制检测结果直接调整六路径权重：
- 强势市场 → F/A 路径加分，D 路径减分
- 震荡市场 → B/D 路径加分，F 路径减分
- 弱势市场 → 全面收缩，仓位上限降至50%

---

## 外盘事件驱动 (event-driven-detector.js)

### 检测逻辑
1. 查询英伟达(NVDA)隔夜涨跌幅
2. 计算F路径涨停票中科技/AI概念占比
3. 如果占比超过阈值 → 判定为事件驱动行情

### 事件日历
预设事件：英伟达GTC/财报、苹果发布会、特斯拉AI Day等

### 仓位压缩
- 事件行情：`positionCapMul = 0.50`（单票仓位减半）
- 事件 + 易经弱势叠加：`positionCapMul = 0.35`

### 输出字段
```javascript
eventDetection = {
  isEventDriven: true/false,
  eventName: "英伟达GTC" | null,
  eventRatio: 0.65,       // 事件票占比
  sectorConcentration: {}, // 板块集中度
  positionCapMul: 0.50,    // 仓位乘数
  warning: "事件行情·仓位压缩至50%"
}
```

---

## 持仓建议 (suggestPositions)

### 计算逻辑
1. 取 mergeToPool 排序后的候选池
2. 按优先级分配仓位（top1=30%, top2=20%, top3=15%）
3. 乘以 maxPositionPct（易经体制上限）
4. 乘以 positionCapMul（事件驱动压缩）
5. 输出：仓位% + 金额(10万本金) + 止损 + 目标

### 止损类型
- **strict**：当日未封板立即止损，亏损上限2%
- **moderate**：次日开盘低于买入价1%止损
- **relaxed**：允许3%回撤，以5日线为止损线
