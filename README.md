# TabGrid · 会话速切

在 DeepSeek Harness 中，用 Ctrl+Tab 在最近查看的会话间切换。快按一次回到上一个会话；按住 Ctrl 不放，就能看到所有候选会话的标题。

![TabGrid 会话网格示意图](docs/grid.svg)

## 快捷键

| 操作 | 效果 |
| --- | --- |
| Ctrl+Tab | 首次选中 1 号卡片，继续按 Tab 向后移动 |
| Ctrl+Shift+Tab | 反向移动 |
| 网格打开时保持 Ctrl，按 0–9 | 选中对应卡片；0 是当前会话，1 是上次查看的会话 |
| 松开 Ctrl | 打开选中的会话 |
| Esc | 取消切换 |

例如，依次访问 A、B、C 后，前三张卡片是 **0 C、1 B、2 A**。快按 Ctrl+Tab 回到 B，再快按一次会回到 C。

## 设置与排序

在 **设置 → 通用 → 交互 → TabGrid 显示数量** 选择 2–10 张卡片，含当前会话。默认 8 张，下次打开网格时生效。

最近查看过的会话优先。记录不足时，按更新时间补齐。网格打开期间顺序固定，候选列表跳过已归档、空白、子代理和侧边会话。

## 状态标签

**设置 → 通用 → 交互 → TabGrid 状态标签** 默认开启。卡片可同时显示「草稿」和一种任务状态。旋转圆环表示任务运行中，系统开启减弱动态效果时圆环静止。等待用户操作时显示「待处理」而非圆环，完成后可显示「未读」或「异常」。空闲时不显示任务标签。

切换时检查候选会话在本机已保存的文字草稿。最近访问过但尚未发送第一条消息的会话，若有文字草稿也会列入网格。空白文字、仅附件或尚未保存的输入不会标记。不保存或上传草稿内容，关闭标签后不读取草稿。

## 安装与兼容性

1. 在 GitHub 选择 **Code → Download ZIP** 并解压，或克隆本仓库。无需编译。
2. 在 DSH 的「插件 → 添加插件」中选择含 `package.json` 的项目根目录。安装后保留该目录。
3. 打开两个会话，按 Ctrl+Tab 测试往返切换。若浏览器或其他插件占用 Ctrl+Tab，可改用 Ctrl 加反引号键。数字键只在切换期间生效。

作者：[Loyage](https://github.com/Loyage) · 仓库：[dsh-tabgrid](https://github.com/Loyage/dsh-tabgrid) · [反馈问题](https://github.com/Loyage/dsh-tabgrid/issues)

从 1.2 或更早版本升级时，先在 DSH 中移除旧插件 `@local/session-glance`，再安装 `dsh-tabgrid`，避免重复响应快捷键。在同一客户端中会继续读取旧版访问顺序、显示数量和标签偏好。

适配 DSH 0.3.0-rc.2。草稿识别依赖此版本的本地存储格式。运行 `node --test controls.test.mjs` 可检查切换逻辑与状态识别（开发环境为 Node.js 24）。

本项目公开展示源码，未授予开源许可（`UNLICENSED`）。

## 数据与停用

插件从 DSH 的会话列表读取标题、目录、运行状态等信息，不读取历史聊天正文，不发起外部请求或模型调用。浏览器本地存储保留最近 40 个会话 ID、显示数量和状态标签偏好。停用后快捷键和设置项移除，已保存的本地偏好保留。插件不修改会话内容，也不停止后台任务。

## English

Upgrading from 1.2 or earlier? Remove `@local/session-glance` in DSH before installing `dsh-tabgrid`. The new version reads the previous visit order and preferences in the same client.

Download and extract the repository ZIP or clone this repository. In DeepSeek Harness, choose **Plugins → Add plugin** and select the folder containing `package.json`. Keep the folder in place. No build step is required. Tested against DSH 0.3.0-rc.2. The source is public but not open-source licensed.

Tap **Ctrl+Tab** to return to the previous chat. Hold Ctrl to see numbered cards, move with Tab or Shift+Tab, or select with 0–9. Release Ctrl to open, or press Esc to cancel. Card 0 is the current chat; card 1 is the last visited chat. Ctrl+backtick is an alternative.

Choose 2–10 cards under **Settings → General → Interaction → TabGrid card count**. The default is 8. **TabGrid status labels** shows task status and checks locally saved text drafts when switching. Turning it off also disables draft checks. The plugin stores up to 40 session IDs and preferences locally, not draft or chat content. Disabling it leaves these preferences intact.
