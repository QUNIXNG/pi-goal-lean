# pi-goal-lean

On-demand goal tools under /autogoal, separate from PiDeck /goal.

通过 /autogoal 启动、暂停或恢复任务。空闲时隐藏三个目标工具。桌面 /goal 活跃时优先使用桌面目标。

基于 [@narumitw/pi-goal 0.58.2](https://github.com/narumiruna/pi-extensions)，固定依赖版本。保留 PiDeck 内置 /goal，仅停用上游自动目标插件的原版入口。

## 安装与更新

验证环境：Windows、Pi 1.10.0、Node.js 26。先停用同功能的原版入口或本地 Lean 入口，避免重复注册。使用 Git 安装，依赖由 Pi 在仓库目录内安装。

```sh
pi install git:github.com/QUNIXNG/pi-goal-lean
# 以后更新这个仓库
pi update --extension git:github.com/QUNIXNG/pi-goal-lean
```

重新打开会话。要回退，运行 `pi remove git:github.com/QUNIXNG/pi-goal-lean` 并重新启用原入口。

## 本地核验

在克隆目录设置 `PI_HOST` 为已安装的 `@earendil-works/pi-coding-agent` 包根目录，执行：

```sh
npm ci --ignore-scripts --legacy-peer-deps
npm run check
```
