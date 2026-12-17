# 参与和反馈

谢谢你来捏「捏捏乐 · 软乎乎解压屋」。

## 提 Issue

- 遇到问题：写清使用的浏览器和设备、从哪一步开始、看到了什么、期望看到什么；能重现就更好。
- 想提建议：说说它会让捏捏的体验哪里更好。
- 不要在 issue 里贴账号密码或你不想公开的本机信息。

## 提 PR

1. 从 `main` 新建一个分支。
2. 只改和这件事相关的内容，并保持与现有代码和中文文案一致的风格。
3. 提交前运行：

   ```sh
   npm test
   npm run check
   ```

   改了界面或手感相关代码时，建议再运行 `npm run test:browser`（需要本机 Chrome）。
4. 在 PR 里写清：改了什么、为什么改、怎么验证；有界面变化时请附截图。

主要入口在 `src/app.js`、`src/core.js`、`src/squish-physics.js` 和 `src/squishies.js`，测试在 `tests/`。更多说明见 [README](README.md)。
