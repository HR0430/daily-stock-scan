---
name: daily-stock-scan
description: >
  A股短线六路径扫描系统。当用户要求执行每日扫描、盘前汇总、尾盘候选、盘中异动、
  龙虎榜追踪、封板猎手扫描时触发。覆盖A龙虎榜/B沉默涨/C尾盘确认/D机构分歧/
  E大宗交易/F封板猎手六条路径，含易经市场体制检测+外盘事件驱动+仓位建议。
  用法：`node scan-daily.js [full|pre|tail|lhb|midday]`
agent_created: true
---

# Daily Stock Scan — A股六路径短线扫描

## 概述

本技能封装了 stock-monitor 项目的全量六路径短线扫描工作流。
每次扫描自动持久化到 `data/scans/YYYY-MM-DD.json`，支持周报聚合。

## 触发词

用户说以下任意关键词时加载本技能：
- "跑扫描" / "跑一遍扫描" / "全量扫描"
- "盘前汇总" / "早盘扫描" / "尾盘扫描" / "尾盘候选"
- "龙虎榜追踪" / "龙虎榜分析"
- "盘中异动" / "午间扫描"
- "封板猎手" / "首板候选"

## 工作流

### 前置条件

- 工作目录：`stock-monitor/`
- Node.js：`C:/Users/Administrator/.workbuddy/binaries/node/versions/22.12.0/node.exe`
- 依赖：`westock-data` skill 必须可用，`startup-detector.js` / `iching-market-regime.js` / `event-driven-detector.js` / `scan-persistence.js` 必须在项目目录下
- 服务器：无需 server.js 运行，`scan-daily.js` 是独立 CLI

### Step 1：确定扫描模式

询问或根据时间自动推断模式：

| 时间段 | 推荐模式 | 命令 | 耗时 |
|--------|---------|------|------|
| 09:15-09:25 | `pre` 盘前汇总 | `node scan-daily.js pre` | ~30s |
| 09:30-11:30 | `full` 全量扫描 | `node scan-daily.js full` | ~90s |
| 11:30-13:00 | `midday` 午间扫描 | `node scan-daily.js midday` | ~40s |
| 14:45-15:00 | `tail` 尾盘候选 | `node scan-daily.js tail` | ~25s |
| 15:00 后 | `lhb` 龙虎榜追踪 | `node scan-daily.js lhb` | ~30s |
| 其他时间 | `full` 全量扫描 | `node scan-daily.js full` | ~90s |

### Step 2：执行扫描

```bash
cd /c/Users/Administrator/WorkBuddy/2026-05-27-16-06-20/stock-monitor && \
"C:/Users/Administrator/.workbuddy/binaries/node/versions/22.12.0/node.exe" scan-daily.js [模式]
```

**关于 westock 子进程**：scan-daily.js 内部调用 `westock-data` skill 获取数据。
所有 westock 调用经过 `westock-broker.js` 串行队列，一次只能跑一个子进程。
扫描会逐步输出进度，等待完成即可。

### Step 3：解读输出

扫描输出分多个区块，从六条路径中提取短线候选：

#### F路径 - 封板猎手（权重最高 1.10，激轨）
- **F1 首板候选**：当日首次涨停或近板(≥9%)，含封单比/换手率/主力净流入/板块效应评分
- **F2 连板接力**：已封板2+天的票，含连板数/炸板次数/封单比
- **F3 炸板回封**：炸板后重新封回的票

#### A路径 - 龙虎榜（稳轨）
- 机构净买入候选，含净占比/上榜天数/游资席位识别
- 40+知名游资名单自动标注

#### C路径 - 尾盘确认（辅助，不独立推荐）
- 14:45 尾盘拉升确认，含成交量/主力资金/板块集中度警告
- 仅作为 F/A 路径的交叉验证加分

#### D路径 - 机构不一致（稳轨）
- D1 独门票：仅1家机构推荐
- D2 分歧票：多家机构评级方向不一致
- D3 冷门票：机构覆盖少但基本面好的票

#### B路径 - 沉默上涨（稳轨）
- 连续多日小幅上涨但未被市场关注的票

#### E路径 - 大宗交易溢价
- 大宗交易价格高于收盘价≥3%的信号

#### 仓位建议
- suggestPositions() 综合路径权重 × 易经体制偏移 × 事件驱动压缩
- 输出：仓位% + 金额 + 止损类型 + 目标价

### Step 4：查看持久化结果

扫描结果自动保存到 `data/scans/YYYY-MM-DD.json`。

查看今日扫描：
```bash
cat stock-monitor/data/scans/$(date +%Y-%m-%d).json | python3 -m json.tool | head -50
```

查看周报：
```bash
open http://localhost:3000/report.html  # 需要 server.js 运行
```

或直接调用 API：
```bash
curl http://localhost:3000/api/scan/weekly-report?days=7
```

### Step 5：将结果呈现给用户

按优先级（F > A > D > B > E > C）结构化展示：

1. **市场体制**（易经卦象 + 风险等级 + 仓位上限）
2. **事件驱动警告**（如有：英伟达驱动/外盘事件）
3. **F路径封板猎手** — 最高优先级，重点展示 F1 评分明细
4. **A路径龙虎榜** — 机构+游资
5. **D/B/E路径** — 辅助参考
6. **仓位建议** — 最终推荐列表（含金额/止损/目标）
7. **T+1风险** — 高开低走/放量下跌等风险标签

## 六路径速查

| 路径 | 名称 | 权重 | 类型 | 说明 |
|------|------|------|------|------|
| F | 封板猎手 | 1.10 | 激轨 | 首板/连板/回封，含板块聚类+LHB交叉验证 |
| A | 龙虎榜 | 1.00 | 稳轨 | 机构净买入+游资识别，40+知名游资名单 |
| C | 尾盘确认 | 加成 | 辅助 | 尾盘拉升确认，不独立推荐 |
| D | 机构分歧 | 0.75-0.90 | 稳轨 | 独门/分歧/冷门三种子路径 |
| B | 沉默上涨 | 0.70 | 稳轨 | 连续上涨却未被关注 |
| E | 大宗交易 | 0.88 | 稳轨 | 大宗溢价≥3%信号 |

## 注意事项

1. **盘前模式**：09:15 时实时行情不可用，F路径使用前日数据降级评分
2. **易经体制**：通过梅花易数判断市场阶段，自动调整各路径权重偏移
3. **事件驱动**：检测英伟达财报/科技事件，事件行情自动压缩仓位至50%
4. **交叉验证**：昨日尾盘→今日早盘自动对比，统计封板持续率
5. **westock 失败**：如遇 exit code 1，尝试 `MSYS_NO_PATHCONV=1` 前缀
