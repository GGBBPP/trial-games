# GitHub Pages 试玩部署说明

把挤奶油、抽盲盒两个试玩小游戏部署到 GitHub Pages，替代 Netlify 试玩链接，省 Netlify 额度（剩 59 credits，周期到 2027-01-22；付费测试交付页仍在 Netlify，不要动）。

## 目录结构

```text
trial-site/
├── index.html        # 试玩首页（两个入口）
├── .nojekyll         # 让 GitHub Pages 原样发布文件，不走 Jekyll 处理
├── cream/            # 挤奶油试玩（index.html + assets/audio/fonts/scenes）
└── blindbox/         # 抽盲盒试玩（index.html + assets/audio/fonts/scenes）
```

两个游戏内部全部是相对路径，放在子目录下可直接运行，已核查无绝对路径引用。

## 部署步骤（用户有 GitHub 账号）

1. 在 GitHub 新建一个仓库，例如 `trial-games`（Public；免费账号的 GitHub Pages 需要公开仓库）。
2. 把 `trial-site/` 里面的**全部内容**上传到仓库根目录（注意：是里面的文件，不是 trial-site 文件夹本身）。网页上传：仓库页 `Add file → Upload files`，拖入全部文件和 cream、blindbox 两个文件夹，提交。
   - 网页拖拽上传单个文件上限 25MB，本站最大文件远小于此；文件总数约 70 个，一次可传完。
   - `.nojekyll` 是隐藏文件，拖拽时容易漏；漏了也能跑，但建议补上（可在仓库里 `Add file → Create new file`，文件名填 `.nojekyll`，内容留空提交）。
3. 打开仓库 `Settings → Pages`：Source 选 `Deploy from a branch`，Branch 选 `main`、目录选 `/ (root)`，保存。
4. 等 1–3 分钟，Pages 页会给出网址：`https://<GitHub用户名>.github.io/trial-games/`
   - 挤奶油：`https://<GitHub用户名>.github.io/trial-games/cream/`
   - 抽盲盒：`https://<GitHub用户名>.github.io/trial-games/blindbox/`
5. 手机关 VPN 打开试速度和手感。GitHub Pages 国内访问速度不稳定、偶有打不开；如果太慢，试玩仍可攒批用 Netlify（一天最多部署 1 次），正式版走抖音小站。

## 后续更新

- 改了哪个游戏，就重新上传覆盖对应子目录的文件（或整站覆盖），提交后等 1–3 分钟生效，链接不变。
- 更新不消耗 Netlify 额度；GitHub Pages 免费额度（每月 100GB 流量、仓库 1GB）对试玩绰绰有余。
- 注意：仓库是公开的，试玩代码和图片任何人可见；只放试玩版，付费测试交付页不要放这里。

## 本地验证（已做）

- 两个试玩包源自 `cream-game/trial/` 与 `blindbox-game/trial/`（打开直达玩法页的版本）。
- 已检查无绝对路径引用，子目录部署不会 404 资源。
- 本地静态服务器验证首页、cream/、blindbox/ 及主要资源返回 200（见交付报告）。
