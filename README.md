# Motion Desk

```sh
npm ci
npm run dev
```

```sh
docker compose up --build
```

容器默认地址 http://127.0.0.1:8052，可通过环境变量 MOTION_DESK_PORT 修改。

## 尾链二级运动制作台

顶部「尾链二级运动」工作台为带尾饰角色求解二级运动：

- 可配置尾链段长、段质量、铰节活动范围、角阻尼、线性阻尼、重力与回弹系数，以及舞台固定挡板（半平面 + 法线）。
- 已有表演只驱动尾根，关键帧之间线性插值；身体朝向轨迹决定首铰参考方向。
- 求解器以 PBD 联立刚性段长与铰限，扫掠连续碰撞检测（CCD）定位首次接触，再施加质量加权法向冲量实现回弹；贴墙静接触只清零法向速度，不凭空制造反弹。
- 两档细分精度（标准 8× / 精细 40×）对照首次接触时刻与尾梢路径，结论未稳定的帧区间可在时间线点击跳查。
- 支持「从头播放 / 接触处倒拖再播放 / 直接进入同一帧」三路径一致性核对。
- 导出 `motion-desk/tail/1` JSON，保留舞台约束、求解起始状态与两档实际接触证据；读回后用两档精度重算并核对同一次撞板。

数值与一致性冒烟测试：

```sh
npx esbuild scripts/tail-smoke.mts --bundle --platform=node --format=esm --outfile=/tmp/tail-smoke.mjs
node /tmp/tail-smoke.mjs
```
