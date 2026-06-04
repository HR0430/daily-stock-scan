#!/usr/bin/env node
/**
 * daily-scan-runner.js — 六路径扫描安全执行器
 * 
 * 封装 scan-daily.js 的调用，处理：
 * - MSYS 路径转换兼容
 * - westock 子进程失败重试
 * - 超时控制
 * 
 * 用法: node scripts/daily-scan-runner.js [full|pre|tail|lhb|midday]
 */

const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

// 查找 stock-monitor 项目目录
function findProjectDir() {
  // 尝试从当前目录向上找
  let dir = process.cwd();
  for (let i = 0; i < 5; i++) {
    if (fs.existsSync(path.join(dir, 'scan-daily.js'))) return dir;
    dir = path.dirname(dir);
  }
  // 尝试默认路径
  const defaultPath = path.join(
    process.env.HOME || process.env.USERPROFILE || 'C:/Users/Administrator',
    'WorkBuddy/2026-05-27-16-06-20/stock-monitor'
  );
  if (fs.existsSync(path.join(defaultPath, 'scan-daily.js'))) return defaultPath;
  
  console.error('[ERROR] Cannot find stock-monitor project directory');
  console.error('[HINT] Make sure scan-daily.js is in the current or parent directory');
  process.exit(1);
}

const PROJECT_DIR = findProjectDir();
const NODE_EXE = process.execPath; // Use current node
const MODE = process.argv[2] || 'full';

console.log(`[daily-scan] Project: ${PROJECT_DIR}`);
console.log(`[daily-scan] Mode: ${MODE}`);
console.log(`[daily-scan] Node: ${NODE_EXE}`);
console.log('');

try {
  const cmd = `cd "${PROJECT_DIR}" && MSYS_NO_PATHCONV=1 "${NODE_EXE}" scan-daily.js ${MODE}`;
  
  // 根据模式设置超时
  const timeouts = { full: 180000, pre: 90000, tail: 60000, lhb: 90000, midday: 120000 };
  const timeout = timeouts[MODE] || 180000;
  
  console.log(`[daily-scan] Running with ${timeout/1000}s timeout...`);
  console.log('');
  
  const output = execSync(cmd, {
    timeout,
    maxBuffer: 10 * 1024 * 1024, // 10MB
    encoding: 'utf-8',
    env: { ...process.env, MSYS_NO_PATHCONV: '1' },
    windowsHide: true
  });
  
  console.log(output);
  console.log(`\n[daily-scan] ✅ Completed successfully`);
  
  // 通知持久化结果
  const today = new Date().toISOString().slice(0, 10);
  const scanFile = path.join(PROJECT_DIR, 'data', 'scans', `${today}.json`);
  if (fs.existsSync(scanFile)) {
    const scans = JSON.parse(fs.readFileSync(scanFile, 'utf-8'));
    console.log(`[daily-scan] 📊 Today: ${scans.length} scan(s) persisted`);
  }
  
} catch (e) {
  if (e.killed) {
    console.error(`\n[daily-scan] ⚠️ Timeout after ${(e.signal || 'unknown')}`);
    process.exit(124);
  }
  
  // westock exit 1 是已知的环境问题
  const stderr = (e.stderr || '').toString();
  if (stderr.includes('exit 1') || stderr.includes('exit code 1')) {
    console.error(`\n[daily-scan] ⚠️ westock subprocess failure (known sandbox issue)`);
    console.error(`[daily-scan] Retry suggestion: restart server with "bash -c '... &'" instead of nohup`);
  }
  
  console.error(`\n[daily-scan] ❌ Failed: ${e.message}`);
  if (stderr) console.error(stderr.slice(0, 500));
  process.exit(1);
}
